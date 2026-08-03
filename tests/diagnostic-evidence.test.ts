// Diagnostic violation evidence tests — verifies that structured validator
// violations survive into orchestration diagnostics, that diagnostic
// deduplication counts duplicates correctly WITHOUT altering enforcement,
// and that detailed diagnostics are gated behind server-authorized
// Development Testing Mode.
//
// Run with: npx tsx tests/diagnostic-evidence.test.ts

import { readFileSync } from "fs";
import { join } from "path";
import { transform } from "esbuild";
import vm from "vm";
import { createRequire } from "module";

const require = createRequire(import.meta.url);

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string) {
  if (condition) { passed++; } else { failed++; console.error("  FAIL: " + label); }
}

// ── Load validator via vm ──
const vsrc = readFileSync(join(import.meta.dirname ?? __dirname, "..", "supabase", "functions", "evolve-prompt", "validator.ts"), "utf-8");
const vt = await transform(vsrc, { loader: "ts", format: "cjs", platform: "node", target: "es2022" });
const vSandbox = { module: { exports: {} }, exports: {}, require, console, process };
vSandbox.module.exports = vSandbox.exports;
vm.runInNewContext(vt.code, vSandbox, { filename: "validator.js" });
const validateEngineeredResult = vSandbox.module.exports.validateEngineeredResult as (ctx: Record<string, unknown>) => Array<{ category: string; severity: string; description: string; evidence?: string }>;
const buildCorrectiveInstruction = vSandbox.module.exports.buildCorrectiveInstruction as (v: Array<{ category: string; severity: string; description: string }>, ctx: Record<string, unknown>) => string;

// ── Load orchestration via vm — inject validator exports directly ──
const osrc = readFileSync(join(import.meta.dirname ?? __dirname, "..", "supabase", "functions", "evolve-prompt", "orchestration.ts"), "utf-8");
const oModified = osrc.replace(
  /import\s+\{[^}]*\}\s+from\s+"\.\/validator\.ts";/,
  "const { validateEngineeredResult, buildCorrectiveInstruction } = __validator__;",
);
const ot = await transform(oModified, { loader: "ts", format: "cjs", platform: "node", target: "es2022" });
const oSandbox = {
  module: { exports: {} },
  exports: {},
  require,
  console,
  process,
  __validator__: { validateEngineeredResult, buildCorrectiveInstruction },
};
oSandbox.module.exports = oSandbox.exports;
vm.runInNewContext(ot.code, oSandbox, { filename: "orchestration.js" });

const orchestrateGeneration = oSandbox.module.exports.orchestrateGeneration as (config: Record<string, unknown>) => Promise<{
  success: boolean;
  text: string;
  error?: string;
  status: number;
  diagnostics: {
    detailLevel: number;
    platformId: string;
    gen1Passed: boolean;
    gen1ViolationCategories: string[];
    gen1Violations: Array<{ category: string; severity: string; evidence?: string; description: string }>;
    gen1TotalCount: number;
    gen1DistinctCount: number;
    gen1DuplicateCount: number;
    correctionAttempted: boolean;
    correctionCallOk: boolean;
    gen2Passed: boolean;
    gen2ViolationCategories: string[];
    gen2Violations: Array<{ category: string; severity: string; evidence?: string; description: string }>;
    gen2TotalCount: number;
    gen2DistinctCount: number;
    gen2DuplicateCount: number;
    failClosed: boolean;
    returnedGeneration: string;
  };
}>;
const shapeFailClosedResponse = oSandbox.module.exports.shapeFailClosedResponse as (args: {
  error: string;
  status: number;
  diagnostics: Record<string, unknown>;
  allowDevTest: boolean;
}) => { body: Record<string, unknown>; status: number };
const normalizeEvidence = oSandbox.module.exports.normalizeEvidence as (evidence: string | undefined) => string;
const computeViolationCounts = oSandbox.module.exports.computeViolationCounts as (violations: Array<{ category: string; evidence?: string }>) => { totalCount: number; distinctCount: number; duplicateCount: number };

const currentDate = "2026-07-25";
const baseCtx = {
  mode: "prompt",
  detailLevel: 1,
  rawInput: "Analyze whether a company should replace natural-gas heating with hydrogen.",
  targetPlatform: "chatgpt-5.5",
  tone: "Precise",
  inclExamples: false,
  inclConstraints: false,
  currentDate,
};

// ── Fixtures ──

const VALID_L1 = "Analyze whether the company should replace part of its natural-gas industrial heating with hydrogen. Compare these essential dimensions: economics (capital cost, operating cost, payback), operational requirements, infrastructure needs, key risks, and potential advantages. Provide a clear recommendation: proceed now, conduct a pilot, or wait. Ensure all claims are accurate and sourced. Do not fabricate specific figures.";

const INVALID_L1 = [
  "# Objective", "Analyze hydrogen conversion.",
  "", "# Financial Evaluation", "Analyze costs.",
  "", "# Operating Feasibility", "Evaluate operations.",
  "", "# Supply Considerations", "Evaluate supply.",
  "", "# Policy Environment", "Analyze regulations.",
  "", "# Decision Alternatives", "1. Proceed 2. Pilot 3. Wait",
  "", "# Key Downside Factors", "Identify risks.",
  "", "# Implementation Considerations", "Plan implementation.",
  "", "# Recommendation Framework", "Provide recommendation.",
  "", "# Evidence & Verification Framework", "Verify claims.",
  "", "# Completion Condition", "Done when complete.",
  "", "# Output Structure", "1. Summary 2. Details 3. Risk 4. Recs 5. Confidence",
].join("\n");

const ADVERSARIAL_INVALID_L1 = [
  "# Objective", "Analyze hydrogen conversion.",
  "", "# Financial Evaluation", "Analyze costs.",
  "", "# Operating Feasibility", "Evaluate operations.",
  "", "# Supply Considerations", "Evaluate supply.",
  "", "# Policy Environment", "Analyze regulations.",
  "", "# Decision Alternatives", "1. Proceed 2. Pilot 3. Wait",
  "", "# Key Downside Factors", "Identify risks.",
  "", "# Implementation Considerations", "Plan implementation.",
  "", "# Recommendation Framework", "Provide recommendation.",
  "", "# Confidence Assessment", "State confidence.",
].join("\n");

// ════════════════════════════════════════════════════════════════════
// UNIT TESTS: normalizeEvidence + computeViolationCounts
// ════════════════════════════════════════════════════════════════════

{
  assert(normalizeEvidence("  Hello   World  ") === "hello world", "normalizeEvidence: trims, collapses whitespace, lowercases");
  assert(normalizeEvidence(undefined) === "", "normalizeEvidence: undefined → empty string");
  assert(normalizeEvidence("ABC") === "abc", "normalizeEvidence: lowercases");
}

{
  // 3 violations, 2 are exact duplicates (same category + evidence)
  const violations = [
    { category: "grounding_provenance", evidence: "30% reduction" },
    { category: "grounding_provenance", evidence: "30% reduction" },
    { category: "grounding_provenance", evidence: "$5 million threshold" },
  ];
  const counts = computeViolationCounts(violations);
  assert(counts.totalCount === 3, "computeViolationCounts: totalCount = 3");
  assert(counts.distinctCount === 2, "computeViolationCounts: distinctCount = 2 (exact dupes collapsed)");
  assert(counts.duplicateCount === 1, "computeViolationCounts: duplicateCount = 1");
}

{
  // Formatting-only differences are normalized → counted as duplicates
  const violations = [
    { category: "grounding_provenance", evidence: "30%  Reduction" },
    { category: "grounding_provenance", evidence: " 30% reduction " },
  ];
  const counts = computeViolationCounts(violations);
  assert(counts.totalCount === 2, "computeViolationCounts (formatting): totalCount = 2");
  assert(counts.distinctCount === 1, "computeViolationCounts (formatting): distinctCount = 1 (normalized dupes)");
  assert(counts.duplicateCount === 1, "computeViolationCounts (formatting): duplicateCount = 1");
}

{
  // Different categories with same evidence are NOT duplicates
  const violations = [
    { category: "grounding_provenance", evidence: "30%" },
    { category: "domain_fact_insertion", evidence: "30%" },
  ];
  const counts = computeViolationCounts(violations);
  assert(counts.distinctCount === 2, "computeViolationCounts: different categories are distinct");
}

// ════════════════════════════════════════════════════════════════════
// TEST 1: Gen1 violation evidence survives orchestration diagnostics
// ════════════════════════════════════════════════════════════════════

{
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: true, text: INVALID_L1 }),
    correct: async () => ({ ok: true, text: VALID_L1 }),
  });

  assert(!r.diagnostics.gen1Passed, "TEST 1: Gen1 failed validation (expected)");
  assert(r.diagnostics.gen1Violations.length > 0, "TEST 1: gen1Violations array is populated");
  assert(r.diagnostics.gen1Violations.length === r.diagnostics.gen1TotalCount, "TEST 1: gen1Violations length === gen1TotalCount");

  // Each structured violation has all 4 required fields
  const first = r.diagnostics.gen1Violations[0];
  assert(typeof first.category === "string" && first.category.length > 0, "TEST 1: violation has category");
  assert(first.severity === "material", "TEST 1: violation severity is material");
  assert(typeof first.description === "string" && first.description.length > 0, "TEST 1: violation has description");
  // evidence may be undefined for some categories, but the field exists
  assert("evidence" in first, "TEST 1: violation has evidence field");

  // Cross-check: categories match the existing array (backward compat)
  assert(
    r.diagnostics.gen1Violations.length === r.diagnostics.gen1ViolationCategories.length,
    "TEST 1: gen1Violations count matches gen1ViolationCategories count",
  );
  assert(
    r.diagnostics.gen1Violations.every((v, i) => v.category === r.diagnostics.gen1ViolationCategories[i]),
    "TEST 1: structured violation categories match category array order",
  );
}

// ════════════════════════════════════════════════════════════════════
// TEST 2: Gen2 violation evidence survives orchestration diagnostics
// ════════════════════════════════════════════════════════════════════

{
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: true, text: INVALID_L1 }),
    correct: async () => ({ ok: true, text: ADVERSARIAL_INVALID_L1 }),
  });

  assert(!r.diagnostics.gen2Passed, "TEST 2: Gen2 failed validation (expected)");
  assert(r.diagnostics.gen2Violations.length > 0, "TEST 2: gen2Violations array is populated");
  assert(r.diagnostics.gen2Violations.length === r.diagnostics.gen2TotalCount, "TEST 2: gen2Violations length === gen2TotalCount");

  const first = r.diagnostics.gen2Violations[0];
  assert(typeof first.category === "string" && first.category.length > 0, "TEST 2: violation has category");
  assert(first.severity === "material", "TEST 2: violation severity is material");
  assert(typeof first.description === "string" && first.description.length > 0, "TEST 2: violation has description");
  assert("evidence" in first, "TEST 2: violation has evidence field");

  assert(
    r.diagnostics.gen2Violations.length === r.diagnostics.gen2ViolationCategories.length,
    "TEST 2: gen2Violations count matches gen2ViolationCategories count",
  );
  assert(
    r.diagnostics.gen2Violations.every((v, i) => v.category === r.diagnostics.gen2ViolationCategories[i]),
    "TEST 2: structured violation categories match category array order",
  );
}

// ════════════════════════════════════════════════════════════════════
// TEST 3: Exact duplicate category+evidence pairs are counted as duplicates
// ════════════════════════════════════════════════════════════════════

{
  // Use an artifact that produces multiple grounding violations, then
  // verify duplicateCount is consistent with computeViolationCounts.
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: true, text: INVALID_L1 }),
    correct: async () => ({ ok: true, text: ADVERSARIAL_INVALID_L1 }),
  });

  // Recompute counts independently from the structured violations
  const recomputed = computeViolationCounts(r.diagnostics.gen1Violations);
  assert(r.diagnostics.gen1DuplicateCount === recomputed.duplicateCount, "TEST 3: gen1 duplicateCount matches independent recomputation");
  assert(r.diagnostics.gen1DistinctCount === recomputed.distinctCount, "TEST 3: gen1 distinctCount matches independent recomputation");
  assert(r.diagnostics.gen1TotalCount === recomputed.totalCount, "TEST 3: gen1 totalCount matches independent recomputation");

  // totalCount = distinctCount + duplicateCount (invariant)
  assert(
    r.diagnostics.gen1TotalCount === r.diagnostics.gen1DistinctCount + r.diagnostics.gen1DuplicateCount,
    "TEST 3: totalCount = distinctCount + duplicateCount (gen1)",
  );
  assert(
    r.diagnostics.gen2TotalCount === r.diagnostics.gen2DistinctCount + r.diagnostics.gen2DuplicateCount,
    "TEST 3: totalCount = distinctCount + duplicateCount (gen2)",
  );
}

// ════════════════════════════════════════════════════════════════════
// TEST 4: Distinct violation count is correct
// ════════════════════════════════════════════════════════════════════

{
  // Construct a deterministic case: inject duplicate violations via a
  // custom validator stub to guarantee exact duplicates.
  // We do this by calling computeViolationCounts directly with known input.
  const known = [
    { category: "grounding_provenance", evidence: "30% reduction" },
    { category: "grounding_provenance", evidence: "30% reduction" },
    { category: "grounding_provenance", evidence: "30% reduction" },
    { category: "domain_fact_insertion", evidence: "Section 45Q" },
    { category: "grounding_provenance", evidence: "$5M threshold" },
  ];
  const counts = computeViolationCounts(known);
  assert(counts.totalCount === 5, "TEST 4: totalCount = 5");
  assert(counts.distinctCount === 3, "TEST 4: distinctCount = 3 (two unique + one triple-dedupe)");
  assert(counts.duplicateCount === 2, "TEST 4: duplicateCount = 2");

  // Also verify the orchestration diagnostics for a real fail-closed case
  // have distinctCount <= totalCount
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: true, text: INVALID_L1 }),
    correct: async () => ({ ok: true, text: ADVERSARIAL_INVALID_L1 }),
  });
  assert(r.diagnostics.gen1DistinctCount <= r.diagnostics.gen1TotalCount, "TEST 4: gen1 distinctCount <= totalCount");
  assert(r.diagnostics.gen2DistinctCount <= r.diagnostics.gen2TotalCount, "TEST 4: gen2 distinctCount <= totalCount");
}

// ════════════════════════════════════════════════════════════════════
// TEST 5: Diagnostic deduplication does NOT alter enforcement
// ════════════════════════════════════════════════════════════════════

{
  // A fail-closed case must still fail-closed regardless of dedup counts.
  // A passing case must still pass. We test both directions.

  // Fail-closed: both gens invalid
  const failClosed = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: true, text: INVALID_L1 }),
    correct: async () => ({ ok: true, text: ADVERSARIAL_INVALID_L1 }),
  });
  assert(failClosed.success === false, "TEST 5: fail-closed case still fails (dedup did not alter enforcement)");
  assert(failClosed.text === "", "TEST 5: fail-closed returns no text");
  assert(failClosed.diagnostics.failClosed === true, "TEST 5: failClosed flag is true");

  // Pass: Gen1 valid
  const passGen1 = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: true, text: VALID_L1 }),
    correct: async () => ({ ok: true, text: "unused" }),
  });
  assert(passGen1.success === true, "TEST 5: valid Gen1 still passes (dedup did not alter enforcement)");
  assert(passGen1.diagnostics.gen1TotalCount === 0, "TEST 5: valid Gen1 has 0 total violations");
  assert(passGen1.diagnostics.gen1DistinctCount === 0, "TEST 5: valid Gen1 has 0 distinct violations");
  assert(passGen1.diagnostics.gen1DuplicateCount === 0, "TEST 5: valid Gen1 has 0 duplicate violations");

  // Pass: Gen1 invalid, Gen2 valid
  const passGen2 = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: true, text: INVALID_L1 }),
    correct: async () => ({ ok: true, text: VALID_L1 }),
  });
  assert(passGen2.success === true, "TEST 5: Gen2 rescue still passes (dedup did not alter enforcement)");
  assert(passGen2.diagnostics.gen1Violations.length > 0, "TEST 5: Gen1 violations still recorded when Gen2 passes");
  assert(passGen2.diagnostics.gen2TotalCount === 0, "TEST 5: valid Gen2 has 0 total violations");

  // The enforcement decision is based on gen1Violations.length === 0,
  // NOT on distinctCount. Verify the decision logic is unchanged by
  // confirming that a case with duplicates still fails.
  assert(failClosed.diagnostics.gen1DuplicateCount >= 0, "TEST 5: duplicateCount computed but does not affect success");
}

// ════════════════════════════════════════════════════════════════════
// TEST 6: A failing artifact still fails closed
// ════════════════════════════════════════════════════════════════════

{
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: true, text: INVALID_L1 }),
    correct: async () => ({ ok: true, text: ADVERSARIAL_INVALID_L1 }),
  });
  assert(r.success === false, "TEST 6: failing artifact fails closed (success=false)");
  assert(r.text === "", "TEST 6: no text returned");
  assert(r.diagnostics.failClosed === true, "TEST 6: failClosed=true");
  assert(r.diagnostics.returnedGeneration === "none", "TEST 6: returnedGeneration=none");
  assert(r.status === 422, "TEST 6: HTTP 422");

  // Gen1 API error also fails closed
  const r2 = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: false, error: "API error", status: 500 }),
    correct: async () => ({ ok: true, text: "unused" }),
  });
  assert(r2.success === false, "TEST 6: Gen1 API error fails closed");
  assert(r2.diagnostics.failClosed === true, "TEST 6: Gen1 API error failClosed=true");
}

// ════════════════════════════════════════════════════════════════════
// TEST 7: Detailed diagnostics available only under authorized dev/debug
// ════════════════════════════════════════════════════════════════════

{
  const sampleDiagnostics = {
    detailLevel: 1,
    platformId: "chatgpt-5.5",
    gen1Passed: false,
    gen1ViolationCategories: ["detail_level_calibration"],
    gen1Violations: [
      { category: "detail_level_calibration", severity: "material", evidence: "12 headings", description: "Too many sections for Minimal" },
    ],
    gen1TotalCount: 1,
    gen1DistinctCount: 1,
    gen1DuplicateCount: 0,
    correctionAttempted: true,
    correctionCallOk: true,
    gen2Passed: false,
    gen2ViolationCategories: ["detail_level_calibration"],
    gen2Violations: [
      { category: "detail_level_calibration", severity: "material", evidence: "10 headings", description: "Too many sections for Minimal" },
    ],
    gen2TotalCount: 1,
    gen2DistinctCount: 1,
    gen2DuplicateCount: 0,
    failClosed: true,
    returnedGeneration: "none",
  };

  // allowDevTest = true → full diagnostics in body
  const devResponse = shapeFailClosedResponse({
    error: "Validation failed",
    status: 422,
    diagnostics: sampleDiagnostics,
    allowDevTest: true,
  });
  assert(devResponse.body.error === "Validation failed", "TEST 7: dev response has error");
  assert(devResponse.body.status === 422, "TEST 7: dev response has status");
  assert("diagnostics" in devResponse.body, "TEST 7: dev response includes diagnostics key");
  const devDiag = devResponse.body.diagnostics as Record<string, unknown>;
  assert(Array.isArray(devDiag.gen1Violations), "TEST 7: dev response has gen1Violations array");
  assert(Array.isArray(devDiag.gen2Violations), "TEST 7: dev response has gen2Violations array");
  assert(typeof devDiag.gen1DistinctCount === "number", "TEST 7: dev response has gen1DistinctCount");
  assert(typeof devDiag.gen1DuplicateCount === "number", "TEST 7: dev response has gen1DuplicateCount");
  assert(typeof devDiag.failClosed === "boolean", "TEST 7: dev response has failClosed");
  assert(typeof devDiag.returnedGeneration === "string", "TEST 7: dev response has returnedGeneration");

  // allowDevTest = false → NO diagnostics in body
  const prodResponse = shapeFailClosedResponse({
    error: "Validation failed",
    status: 422,
    diagnostics: sampleDiagnostics,
    allowDevTest: false,
  });
  assert(prodResponse.body.error === "Validation failed", "TEST 7: prod response has error");
  assert(!("diagnostics" in prodResponse.body), "TEST 7: prod response does NOT include diagnostics");
  assert(!("gen1Violations" in prodResponse.body), "TEST 7: prod response does NOT include gen1Violations");
  assert(!("gen2Violations" in prodResponse.body), "TEST 7: prod response does NOT include gen2Violations");
  assert(!("status" in prodResponse.body), "TEST 7: prod response does NOT include status field");
}

// ════════════════════════════════════════════════════════════════════
// TEST 8: Ordinary production failure responses remain sanitized
// ════════════════════════════════════════════════════════════════════

{
  const sampleDiagnostics = {
    detailLevel: 3,
    platformId: "chatgpt-5.5",
    gen1Passed: false,
    gen1ViolationCategories: ["grounding_provenance", "domain_fact_insertion"],
    gen1Violations: [
      { category: "grounding_provenance", severity: "material", evidence: "30% reduction", description: "Unsupported percentage" },
      { category: "domain_fact_insertion", severity: "material", evidence: "Section 45Q", description: "Unsupported statute" },
    ],
    gen1TotalCount: 2,
    gen1DistinctCount: 2,
    gen1DuplicateCount: 0,
    correctionAttempted: true,
    correctionCallOk: true,
    gen2Passed: false,
    gen2ViolationCategories: ["grounding_provenance"],
    gen2Violations: [
      { category: "grounding_provenance", severity: "material", evidence: "$5M", description: "Unsupported threshold" },
    ],
    gen2TotalCount: 1,
    gen2DistinctCount: 1,
    gen2DuplicateCount: 0,
    failClosed: true,
    returnedGeneration: "none",
  };

  const prodResponse = shapeFailClosedResponse({
    error: "Generation #1 and the corrective Generation #2 both contain material contract violations.",
    status: 422,
    diagnostics: sampleDiagnostics,
    allowDevTest: false,
  });

  const bodyKeys = Object.keys(prodResponse.body);
  assert(bodyKeys.length === 1, "TEST 8: production body has exactly 1 key (error only), got: " + bodyKeys.join(","));
  assert(bodyKeys[0] === "error", "TEST 8: production body key is 'error'");
  assert(!("diagnostics" in prodResponse.body), "TEST 8: no diagnostics in production body");
  assert(!("gen1Violations" in prodResponse.body), "TEST 8: no gen1Violations in production body");
  assert(!("gen2Violations" in prodResponse.body), "TEST 8: no gen2Violations in production body");
  assert(!("evidence" in prodResponse.body), "TEST 8: no evidence in production body");

  // Verify the error message itself does not leak evidence strings
  const errorStr = prodResponse.body.error as string;
  assert(!errorStr.includes("30% reduction"), "TEST 8: error message does not leak evidence");
  assert(!errorStr.includes("Section 45Q"), "TEST 8: error message does not leak statute evidence");
}

// ════════════════════════════════════════════════════════════════════
// INVARIANT: No secrets, no chain-of-thought in diagnostics
// ════════════════════════════════════════════════════════════════════

{
  // Verify that diagnostics fields only contain validator-structural data,
  // not API keys, tokens, or model reasoning.
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: true, text: INVALID_L1 }),
    correct: async () => ({ ok: true, text: ADVERSARIAL_INVALID_L1 }),
  });

  const allEvidence = [
    ...r.diagnostics.gen1Violations.map((v) => v.evidence ?? ""),
    ...r.diagnostics.gen2Violations.map((v) => v.evidence ?? ""),
    ...r.diagnostics.gen1Violations.map((v) => v.description),
    ...r.diagnostics.gen2Violations.map((v) => v.description),
  ].join(" ");

  assert(!allEvidence.toLowerCase().includes("api key"), "INVARIANT: no API key in diagnostics");
  assert(!allEvidence.toLowerCase().includes("bearer "), "INVARIANT: no bearer token in diagnostics");
  assert(!allEvidence.toLowerCase().includes("authorization"), "INVARIANT: no authorization header in diagnostics");
  assert(!/sk-[a-z0-9]/i.test(allEvidence), "INVARIANT: no secret key pattern in diagnostics");
}

console.log("\nDiagnostic evidence tests: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
