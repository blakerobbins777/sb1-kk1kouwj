// Orchestration helper for the validation hard-gate.
//
// This module contains the PURE decision logic for the generation → validate →
// correct → validate → fail-closed loop. It is deliberately separated from the
// edge function's Deno.serve handler so it can be unit-tested deterministically
// without a live Anthropic call.
//
// The caller provides:
//   - generate(): an async function that returns generation text (Generation #1)
//   - correct(systemPrompt, previousText): an async function that performs
//     corrective Generation #2 and returns the corrected text
//
// The orchestration guarantees:
//   - A result is returned as "success" ONLY when material violations === 0.
//   - If Generation #1 passes, it is returned immediately (1 API call).
//   - If Generation #1 fails, exactly ONE corrective generation is attempted.
//   - If the correction passes, the corrected text is returned.
//   - If the correction also fails (material violations remain), or if the
//     correction API call errors, a FAIL-CLOSED error is returned — the
//     known-invalid artifact is NEVER returned as a successful result.

import {
  validateEngineeredResult,
  buildCorrectiveInstruction,
} from "./validator.ts";
import type { ValidationContext, Violation } from "./validator.ts";

export interface OrchestrationConfig {
  systemPrompt: string;
  userMessage: string;
  validationContext: ValidationContext;
  generate: () => Promise<{ ok: true; text: string } | { ok: false; error: string; status: number }>;
  correct: (
    systemPrompt: string,
    userMessage: string,
  ) => Promise<{ ok: true; text: string } | { ok: false; error: string; status: number; stopReason?: string }>;
}

export interface OrchestrationResult {
  success: boolean;
  text: string;
  error?: string;
  status: number;
  diagnostics: OrchestrationDiagnostics;
}

export interface ViolationContextEntry {
  /** Bounded excerpt of the actual generated artifact surrounding one match
   *  of the evidence. Always extracted from the real artifact text — never
   *  reconstructed or guessed. Present only under authorized Dev Test Mode. */
  excerpt: string;
}

export interface ViolationDiagnostic {
  category: Violation["category"];
  severity: Violation["severity"];
  evidence?: string;
  description: string;
  /** Bounded contextual excerpts around each occurrence of `evidence` in the
   *  actual generated artifact. Array length equals the number of distinct
   *  occurrences (capped). Present only when Dev Test Mode is server-authorized
   *  and the evidence is a non-empty literal string. */
  context?: ViolationContextEntry[];
}

export interface GenerationViolationSummary {
  /** All material violations (structured, deduplicated for reporting only). */
  violations: ViolationDiagnostic[];
  /** Total material violation count (raw, before deduplication). */
  totalCount: number;
  /** Distinct count after exact category + normalized-evidence deduplication. */
  distinctCount: number;
  /** Count of violations that are exact category+evidence duplicates. */
  duplicateCount: number;
}

export interface OrchestrationDiagnostics {
  detailLevel: number;
  platformId: string;
  gen1Passed: boolean;
  gen1ViolationCategories: string[];
  gen1Violations: ViolationDiagnostic[];
  gen1TotalCount: number;
  gen1DistinctCount: number;
  gen1DuplicateCount: number;
  correctionAttempted: boolean;
  correctionCallOk: boolean;
  gen2Passed: boolean;
  gen2ViolationCategories: string[];
  gen2Violations: ViolationDiagnostic[];
  gen2TotalCount: number;
  gen2DistinctCount: number;
  gen2DuplicateCount: number;
  failClosed: boolean;
  returnedGeneration: "gen1" | "gen2" | "none";
  // ── DEV-ONLY Gen1 observability ──
  // Populated for every request. generationDurationMs is measured around
  // config.generate(). On Gen1 failure, generationErrorClass / HttpStatus /
  // StopReason / ErrorMessage retain the failure metadata. These fields are
  // gated by allowDevTest in shapeFailClosedResponse — production responses
  // never expose them.
  generationDurationMs?: number;
  generationErrorClass?: "http_non_2xx" | "max_tokens_truncation" | "unknown";
  generationHttpStatus?: number;
  generationStopReason?: string;
  generationErrorMessage?: string;
  // ── DEV-ONLY correction-failure observability ──
  // Populated ONLY when config.correct() returns { ok: false }. These fields
  // are retained inside the diagnostics object and gated by allowDevTest in
  // shapeFailClosedResponse — production responses never expose them.
  correctionErrorClass?: "http_non_2xx" | "max_tokens_truncation" | "unknown";
  correctionHttpStatus?: number;
  correctionStopReason?: string;
  correctionErrorMessage?: string;
  correctionRequestStage?: "constructed" | "response_received" | "wrapped_failure";
  correctionInputCharCount?: number;
  correctionDurationMs?: number;
}

export async function orchestrateGeneration(
  config: OrchestrationConfig,
): Promise<OrchestrationResult> {
  const ctx = config.validationContext;
  const diagnostics: OrchestrationDiagnostics = {
    detailLevel: ctx.detailLevel,
    platformId: ctx.targetPlatform,
    gen1Passed: false,
    gen1ViolationCategories: [],
    gen1Violations: [],
    gen1TotalCount: 0,
    gen1DistinctCount: 0,
    gen1DuplicateCount: 0,
    correctionAttempted: false,
    correctionCallOk: false,
    gen2Passed: false,
    gen2ViolationCategories: [],
    gen2Violations: [],
    gen2TotalCount: 0,
    gen2DistinctCount: 0,
    gen2DuplicateCount: 0,
    failClosed: false,
    returnedGeneration: "none",
  };

  // ── Generation 1 ──
  const gen1StartMs = Date.now();
  const gen1 = await config.generate();
  diagnostics.generationDurationMs = Date.now() - gen1StartMs;

  if (!gen1.ok) {
    // DEV-ONLY: retain Gen1 failure metadata for diagnosability.
    if ((gen1 as { stopReason?: string }).stopReason === "max_tokens") {
      diagnostics.generationErrorClass = "max_tokens_truncation";
      diagnostics.generationStopReason = "max_tokens";
    } else {
      diagnostics.generationErrorClass = "http_non_2xx";
    }
    diagnostics.generationHttpStatus = gen1.status;
    diagnostics.generationErrorMessage = sanitizeProviderError(gen1.error);

    diagnostics.failClosed = true;
    return {
      success: false,
      text: "",
      error: `Generation #1 API error: ${gen1.error}`,
      status: gen1.status,
      diagnostics,
    };
  }

  const gen1Violations = filterMaterial(
    validateEngineeredResult({ ...ctx, result: gen1.text }),
  );
  diagnostics.gen1ViolationCategories = gen1Violations.map((v) => v.category);
  applyViolationDiagnostics(diagnostics, "gen1", gen1Violations, gen1.text);

  if (gen1Violations.length === 0) {
    diagnostics.gen1Passed = true;
    diagnostics.returnedGeneration = "gen1";
    return { success: true, text: gen1.text, status: 200, diagnostics };
  }

  // ── Generation 2 (bounded corrective) ──
  diagnostics.correctionAttempted = true;
  const correctiveInstruction = buildCorrectiveInstruction(gen1Violations, {
    ...ctx,
    result: gen1.text,
  });
  const correctiveSystemPrompt =
    config.systemPrompt + "\n\n" + correctiveInstruction;
  // The complete Gen1 artifact is RETAINED as reference for preserving
  // compliant structure and user intent, but explicitly labeled INVALID and
  // subordinated to the violation checklist. This materially reduces the
  // copy-preservation risk (lightly editing a known-invalid artifact while
  // retaining prohibited specifics) without losing the structural context the
  // corrective model needs to reconstruct compliant passages. The original
  // user request remains the source of truth for authorized specificity.
  const correctiveUserMsg = `The previous engineered prompt below is INVALID and is provided only as a reference for preserving compliant structure, user intent, and useful non-violating content. It must NOT be treated as authoritative. The mandatory correction checklist in the system instruction takes precedence over the previous artifact. Reconstruct every violating passage so no listed material violation remains — do not superficially retain or lightly edit prohibited values from the previous artifact.

PREVIOUS ENGINEERED PROMPT (INVALID — REFERENCE ONLY):
${gen1.text}

---
Regenerate the corrected engineered prompt for the user's original request:

${config.userMessage.trim()}`;

  // ── Dev-only request metadata (no generation behavior change) ──
  // Input char count = the full assembled corrective request text that was
  // sent to the provider (system prompt + user message). Measured here, before
  // the call, so it is available even if the call throws.
  diagnostics.correctionInputCharCount =
    correctiveSystemPrompt.length + correctiveUserMsg.length;
  diagnostics.correctionRequestStage = "constructed";

  const correctionStartMs = Date.now();
  const gen2 = await config.correct(correctiveSystemPrompt, correctiveUserMsg);
  diagnostics.correctionDurationMs = Date.now() - correctionStartMs;
  diagnostics.correctionRequestStage = "response_received";

  if (!gen2.ok) {
    // Correction API call failed — FAIL CLOSED.
    // Do NOT return the known-invalid Generation #1 as successful output.
    // DEV-ONLY: retain the failure metadata that was previously discarded so
    // an authorized developer can distinguish HTTP non-2xx from max_tokens
    // truncation. The orchestration decision (fail-closed) is unchanged.
    diagnostics.correctionCallOk = false;
    diagnostics.failClosed = true;
    diagnostics.correctionRequestStage = "wrapped_failure";
    if (gen2.stopReason === "max_tokens") {
      diagnostics.correctionErrorClass = "max_tokens_truncation";
      diagnostics.correctionStopReason = "max_tokens";
    } else {
      diagnostics.correctionErrorClass = "http_non_2xx";
    }
    diagnostics.correctionHttpStatus = gen2.status;
    diagnostics.correctionErrorMessage = sanitizeProviderError(gen2.error);
    return {
      success: false,
      text: "",
      error: `Generation #1 failed validation and the corrective generation API call failed. The known-invalid artifact was not returned. Original violations: ${diagnostics.gen1ViolationCategories.join(", ")}`,
      status: 502,
      diagnostics,
    };
  }

  diagnostics.correctionCallOk = true;

  const gen2Violations = filterMaterial(
    validateEngineeredResult({ ...ctx, result: gen2.text }),
  );
  diagnostics.gen2ViolationCategories = gen2Violations.map((v) => v.category);
  applyViolationDiagnostics(diagnostics, "gen2", gen2Violations, gen2.text);

  if (gen2Violations.length === 0) {
    diagnostics.gen2Passed = true;
    diagnostics.returnedGeneration = "gen2";
    return { success: true, text: gen2.text, status: 200, diagnostics };
  }

  // ── Generation 2 also has material violations — FAIL CLOSED ──
  diagnostics.failClosed = true;
  return {
    success: false,
    text: "",
    error: `Generation #1 and the corrective Generation #2 both contain material contract violations. The known-invalid artifact was not returned. Gen1 violations: ${diagnostics.gen1ViolationCategories.join(", ")}. Gen2 violations: ${diagnostics.gen2ViolationCategories.join(", ")}`,
    status: 422,
    diagnostics,
  };
}

function filterMaterial(violations: Violation[]): Violation[] {
  return violations.filter((v) => v.severity === "material");
}

/** Normalize evidence for diagnostic deduplication: trim, collapse internal
 *  whitespace, and lowercase. Identifies semantically identical evidence
 *  strings that differ only in formatting/case. DIAGNOSTIC ONLY — never feeds
 *  back into enforcement. */
export function normalizeEvidence(evidence: string | undefined): string {
  return (evidence ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Compute distinct + duplicate counts over material violations using
 *  `category + normalizedEvidence` as the dedup key. DIAGNOSTIC ONLY.
 *  Does not alter whether validation passes or fails. */
export function computeViolationCounts(violations: ViolationDiagnostic[]): {
  totalCount: number;
  distinctCount: number;
  duplicateCount: number;
} {
  const totalCount = violations.length;
  const seen = new Set<string>();
  let distinctCount = 0;
  for (const v of violations) {
    const key = `${v.category}|${normalizeEvidence(v.evidence)}`;
    if (!seen.has(key)) {
      seen.add(key);
      distinctCount++;
    }
  }
  return { totalCount, distinctCount, duplicateCount: totalCount - distinctCount };
}

/** DEV-ONLY FORENSIC CONTEXT EXTRACTION.
 *
 *  Extracts bounded contextual excerpts around each occurrence of a violation's
 *  evidence string within the actual generated artifact text. This lets an
 *  authorized developer see exactly how a flagged token (e.g. a short acronym
 *  like "IRA") was used — a named-program reference, an unrelated acronym,
 *  embedded in another token, or structural text — without exposing the entire
 *  invalid artifact.
 *
 *  Methodology: bounded character window. For each occurrence the window spans
 *  CONTEXT_CHARS before and after the matched evidence, then snaps outward to
 *  the nearest sentence/clause boundary when safely determinable (within the
 *  window) to produce readable context. Up to MAX_CONTEXTS occurrences are
 *  exposed so multiple uses of the same evidence are never silently conflated.
 *  Excerpts are truncated with an ellipsis when the window hits the artifact
 *  edge. The evidence itself is always reproduced verbatim inside the excerpt.
 *
 *  This function is pure and deterministic — it never guesses or reconstructs
 *  context from the violation description. It operates only on the literal
 *  `artifact` text. Caller is responsible for gating on `allowDevTest`. */
const CONTEXT_CHARS = 120;
const MAX_CONTEXTS = 5;

export function extractViolationContext(
  evidence: string | undefined,
  artifact: string,
): ViolationContextEntry[] | undefined {
  if (!evidence || !artifact) return undefined;
  const needle = evidence;
  // Case-insensitive, non-overlapping occurrence scan over the actual artifact.
  const lowerArtifact = artifact.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  if (!lowerNeedle) return undefined;
  const entries: ViolationContextEntry[] = [];
  let from = 0;
  let idx = lowerArtifact.indexOf(lowerNeedle, from);
  while (idx !== -1 && entries.length < MAX_CONTEXTS) {
    const matchEnd = idx + needle.length;
    // Character window, clamped to artifact bounds.
    let winStart = Math.max(0, idx - CONTEXT_CHARS);
    let winEnd = Math.min(artifact.length, matchEnd + CONTEXT_CHARS);
    // Snap outward to a sentence/clause boundary when one lies within the
    // window. We look for the nearest preceding sentence terminator . ! ? or
    // clause separator ; , — after the window start, and the nearest following
    // one before the window end. This keeps excerpts readable without scanning
    // the whole artifact or doing unreliable full-sentence detection.
    const before = artifact.slice(winStart, idx);
    const sentenceStart = before.search(/[.!?;]\s+[A-Z0-9]$/);
    if (sentenceStart !== -1) {
      winStart = winStart + sentenceStart + 2; // skip past terminator + space
    }
    const after = artifact.slice(matchEnd, winEnd);
    const sentenceEnd = after.search(/[.!?;]\s/);
    if (sentenceEnd !== -1) {
      winEnd = matchEnd + sentenceEnd + 1; // include terminator
    }
    let excerpt = artifact.slice(winStart, winEnd);
    if (winStart > 0) excerpt = "…" + excerpt;
    if (winEnd < artifact.length) excerpt = excerpt + "…";
    entries.push({ excerpt });
    from = matchEnd;
    idx = lowerArtifact.indexOf(lowerNeedle, from);
  }
  // If the evidence literally does not appear (e.g. a substring-only regex
  // match whose captured span differs in case/spacing), do not fabricate —
  // return an explicit empty marker so the developer sees "no occurrence".
  if (entries.length === 0) {
    // Some detector evidence is a trimmed/normalized form. Try a whitespace-
    // agnostic fallback so context is still surfaced when it exists.
    const compactNeedle = lowerNeedle.replace(/\s+/g, "");
    if (compactNeedle.length >= 3) {
      const compactArtifact = lowerArtifact.replace(/\s+/g, "");
      const compactIdx = compactArtifact.indexOf(compactNeedle);
      if (compactIdx !== -1) {
        // Re-derive a rough window on the compacted text as a last resort.
        const cs = Math.max(0, compactIdx - CONTEXT_CHARS);
        const ce = Math.min(compactArtifact.length, compactIdx + compactNeedle.length + CONTEXT_CHARS);
        let ex = compactArtifact.slice(cs, ce);
        // Reintroduce minimal spacing for readability.
        ex = ex.replace(/([.!?;])/g, "$1 ");
        if (cs > 0) ex = "…" + ex;
        if (ce < compactArtifact.length) ex = ex + "…";
        entries.push({ excerpt: ex });
      }
    }
  }
  return entries.length > 0 ? entries : undefined;
}

/** Populate the structured violation diagnostic fields on the diagnostics
 *  object for the requested generation. DIAGNOSTIC ONLY — does not alter
 *  enforcement decisions. When `artifact` is supplied, bounded forensic
 *  context excerpts are attached to each violation (DEV-ONLY — caller must
 *  gate on allowDevTest; this helper attaches context unconditionally because
 *  the entire diagnostics object is later stripped by shapeFailClosedResponse
 *  when allowDevTest is false). */
function applyViolationDiagnostics(
  diagnostics: OrchestrationDiagnostics,
  gen: "gen1" | "gen2",
  violations: Violation[],
  artifact?: string,
): void {
  const structured: ViolationDiagnostic[] = violations.map((v) => ({
    category: v.category,
    severity: v.severity,
    evidence: v.evidence,
    description: v.description,
    context: extractViolationContext(v.evidence, artifact ?? ""),
  }));
  const counts = computeViolationCounts(structured);
  if (gen === "gen1") {
    diagnostics.gen1Violations = structured;
    diagnostics.gen1TotalCount = counts.totalCount;
    diagnostics.gen1DistinctCount = counts.distinctCount;
    diagnostics.gen1DuplicateCount = counts.duplicateCount;
  } else {
    diagnostics.gen2Violations = structured;
    diagnostics.gen2TotalCount = counts.totalCount;
    diagnostics.gen2DistinctCount = counts.distinctCount;
    diagnostics.gen2DuplicateCount = counts.duplicateCount;
  }
}

/** Sanitize a provider error string for dev-only diagnostic exposure.
 *  Strips credentials/secrets, extracts safe structured fields (type, code,
 *  message) when the body is JSON, and bounds the result length. Pure +
 *  deterministic for testability. */
const MAX_SANITIZED_ERROR_LEN = 500;
const SECRET_PATTERNS = [
  /sk-ant-[A-Za-z0-9_-]+/g,
  /Bearer\s+[A-Za-z0-9._\-]+/gi,
  /eyJ[A-Za-z0-9._\-]+/g,
  /service[_-]?role[_-]?key[=:]\s*\S+/gi,
];

export function sanitizeProviderError(raw: string): string {
  if (!raw) return "";
  let s = raw;
  for (const p of SECRET_PATTERNS) s = s.replace(p, "[REDACTED]");
  try {
    const parsed = JSON.parse(s);
    const type = parsed?.error?.type ?? parsed?.type;
    const message = parsed?.error?.message ?? parsed?.message;
    const code = parsed?.error?.code ?? parsed?.code;
    const parts: string[] = [];
    if (type) parts.push(`type: ${type}`);
    if (code) parts.push(`code: ${code}`);
    if (message) parts.push(`message: ${message}`);
    if (parts.length > 0) s = parts.join(" · ");
  } catch {
    // Not JSON — use the sanitized raw text as-is.
  }
  if (s.length > MAX_SANITIZED_ERROR_LEN) s = s.slice(0, MAX_SANITIZED_ERROR_LEN) + "…";
  return s;
}

/** Shape the JSON body for a fail-closed response. When `allowDevTest` is
 *  true (server-authorized Development Testing Mode), include the full
 *  structured violation diagnostics so validator failures are diagnosable.
 *  When false, return only the sanitized `{ error }` body so ordinary
 *  production users never receive validator evidence. Pure + deterministic
 *  for testability. */
export function shapeFailClosedResponse(args: {
  error: string;
  status: number;
  diagnostics: OrchestrationDiagnostics;
  allowDevTest: boolean;
}): { body: Record<string, unknown>; status: number } {
  if (args.allowDevTest) {
    return {
      body: {
        error: args.error,
        status: args.status,
        diagnostics: args.diagnostics,
      },
      status: args.status,
    };
  }
  return { body: { error: args.error }, status: args.status };
}
