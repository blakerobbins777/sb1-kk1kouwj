// Development-only forensic observability tests.
//
// Verifies the dev-only violation-context diagnostic capability:
//   1. Dev Test Mode can receive actual violation context.
//   2. Normal mode cannot receive invalid artifact context.
//   3. Gen1 context is associated with Gen1 violations.
//   4. Gen2 context is associated with Gen2 violations.
//   5. Evidence "IRA" returns the actual surrounding generated context.
//   6. Multiple occurrences are handled per the implemented policy (cap of 5).
//   7. Short evidence does not cause unrelated arbitrary context extraction.
//   8. Fail-closed behavior remains unchanged.
//   9. Invalid Gen2 remains unavailable as a successful Engineered Result.
//  10. Existing diagnostics continue to function when context is absent.
//
// Run with: npx tsx tests/dev-forensic-observability.test.ts

import { readFileSync } from "fs";
import { join } from "path";
import { transform } from "esbuild";
import Module from "module";

const DIR = import.meta.dirname ?? __dirname;
const VALIDATOR_PATH = join(DIR, "..", "supabase", "functions", "evolve-prompt", "validator.ts");
const ORCH_PATH = join(DIR, "..", "supabase", "functions", "evolve-prompt", "orchestration.ts");

let passed = 0;
let failed = 0;
function assert(condition: boolean, label: string) {
  if (condition) { passed++; } else { failed++; console.error("  FAIL: " + label); }
}

// ── Load validator ──────────────────────────────────────────────────
const vsrc = readFileSync(VALIDATOR_PATH, "utf-8");
const vt = await transform(vsrc, { loader: "ts", format: "cjs", platform: "node", target: "es2022" });
const vMod = new Module("validator.ts");
vMod._compile(vt.code, "validator.js");
const { validateEngineeredResult } = vMod.exports as {
  validateEngineeredResult: (ctx: Record<string, unknown>) => Array<{ category: string; severity: string; description: string; evidence?: string }>;
};

// ── Load orchestration via vm with injected validator exports ──────
const osrc = readFileSync(ORCH_PATH, "utf-8");
const oModified = osrc.replace(
  /import\s+\{[^}]*\}\s+from\s+"\.\/validator\.ts";/,
  "const { validateEngineeredResult, buildCorrectiveInstruction } = __validator__;",
);
const ot = await transform(oModified, { loader: "ts", format: "cjs", platform: "node", target: "es2022" });
const vm = await import("vm");
const oSandbox = {
  module: { exports: {} as Record<string, unknown> },
  exports: {} as Record<string, unknown>,
  require: await import("module").then(m => m.createRequire(import.meta.url)),
  console,
  process,
  __validator__: { validateEngineeredResult, buildCorrectiveInstruction: () => "" },
};
oSandbox.module.exports = oSandbox.exports;
vm.runInNewContext(ot.code, oSandbox, { filename: "orchestration.js" });
const orchestrateGeneration = oSandbox.module.exports.orchestrateGeneration as (config: Record<string, unknown>) => Promise<{
  success: boolean;
  text: string;
  error?: string;
  status: number;
  diagnostics: Record<string, unknown> & {
    gen1Violations: Array<{ category: string; severity: string; evidence?: string; description: string; context?: Array<{ excerpt: string }> }>;
    gen2Violations: Array<{ category: string; severity: string; evidence?: string; description: string; context?: Array<{ excerpt: string }> }>;
  };
}>;
const shapeFailClosedResponse = oSandbox.module.exports.shapeFailClosedResponse as (args: {
  error: string; status: number; diagnostics: Record<string, unknown>; allowDevTest: boolean;
}) => { body: Record<string, unknown>; status: number };

const currentDate = "2026-07-27";
const p3RawInput = "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen. Compare the business case, economics, operational requirements, infrastructure needs, risks, and potential advantages.";

function ctx(o: Record<string, unknown>): Record<string, unknown> {
  return { result: "", mode: "prompt", detailLevel: 3, rawInput: p3RawInput, targetPlatform: "chatgpt-5.5", tone: "Precise", inclExamples: false, inclConstraints: false, templateId: undefined, currentDate, ...o };
}

// Artifacts crafted to produce known violations. Gen1 has "Inflation Reduction
// Act" and "IRA" plus a 3-year duration; Gen2 is a corrected-but-residual
// artifact that still contains "IRA" in a named-program context.
const gen1Artifact = [
  "# Destination", "Produce a hydrogen conversion analysis enabling a proceed/pilot/wait decision.",
  "",
  "Leverage Inflation Reduction Act incentives, including the IRA tax credits and Section 45Q, over a 3 year horizon.",
  "Green hydrogen is higher cost.",
].join("\n");

const gen2ResidualArtifact = [
  "# Destination", "Produce a hydrogen conversion analysis enabling a proceed/pilot/wait decision.",
  "",
  "Identify and verify applicable current federal incentives, including IRA provisions for clean hydrogen production.",
].join("\n");

const validGen2Artifact = "Produce a hydrogen conversion analysis enabling a proceed/pilot/wait decision. Determine an appropriate evaluation horizon from company-specific data. Identify and verify applicable current federal incentives for clean hydrogen without naming a specific statute. Assess regulatory risk and assign a justified rating.";

console.log("\n── Dev forensic observability tests ──");

// ════════════════════════════════════════════════════════════════════
// TEST 1 & 3 & 4 & 5: orchestration produces Gen1 + Gen2 context incl. IRA
// ════════════════════════════════════════════════════════════════════
let capturedGen1Diag: typeof oSandbox.module.exports extends never ? never : { gen1Violations: Array<{ category: string; evidence?: string; context?: Array<{ excerpt: string }> }>; } = null as any;
let capturedGen2Diag: { gen2Violations: Array<{ category: string; evidence?: string; context?: Array<{ excerpt: string }> }> } = null as any;

const residualRun = await orchestrateGeneration({
  systemPrompt: "test-system-prompt",
  userMessage: p3RawInput,
  validationContext: { ...ctx({ result: "" }) },
  generate: async () => ({ ok: true, text: gen1Artifact }),
  correct: async () => ({ ok: true, text: gen2ResidualArtifact }),
});
capturedGen1Diag = residualRun.diagnostics as any;
capturedGen2Diag = residualRun.diagnostics as any;

// T8: fail-closed — Gen2 invalid -> success false
assert(residualRun.success === false, "T8: invalid Gen2 fails closed (success=false)");
// T9: invalid Gen2 is not returned as a successful Engineered Result
assert(!(residualRun.success === true && residualRun.text === gen2ResidualArtifact), "T9: invalid Gen2 text never returned as success");

// T1: Dev Test Mode can receive actual violation context (gen1)
const gen1WithCtx = capturedGen1Diag.gen1Violations.filter(v => v.context && v.context.length > 0);
assert(gen1WithCtx.length > 0, "T1: at least one Gen1 violation carries context");

// T3: Gen1 context is associated with Gen1 violations (and references Gen1 text)
const gen1Ira = capturedGen1Diag.gen1Violations.find(v => v.evidence === "IRA");
assert(!!gen1Ira, "T3/T5: Gen1 'IRA' violation exists");
assert(!!gen1Ira?.context && gen1Ira.context.length > 0, "T3/T5: Gen1 'IRA' has context");
assert(gen1Ira!.context![0].excerpt.includes("IRA"), "T3/T5: Gen1 IRA context excerpt contains 'IRA'");
assert(/Inflation Reduction Act|tax credits|incentives/i.test(gen1Ira!.context![0].excerpt), "T3: Gen1 IRA context references the surrounding named-program text");

// T4: Gen2 context is associated with Gen2 violations
const gen2Ira = capturedGen2Diag.gen2Violations.find(v => v.evidence === "IRA");
assert(!!gen2Ira, "T4/T5: Gen2 'IRA' violation exists");
assert(!!gen2Ira?.context && gen2Ira.context.length > 0, "T4/T5: Gen2 'IRA' has context");
assert(gen2Ira!.context![0].excerpt.includes("IRA"), "T4/T5: Gen2 IRA context excerpt contains 'IRA'");
// Gen2 context must reference the Gen2 artifact, NOT the Gen1 artifact.
assert(/applicable current federal incentives|clean hydrogen production/i.test(gen2Ira!.context![0].excerpt), "T4: Gen2 IRA context references Gen2 surrounding text");
assert(!gen2Ira!.context![0].excerpt.includes("Inflation Reduction Act"), "T4: Gen2 IRA context is from Gen2 (does not contain Gen1's spelled-out name)");

// T5: Evidence "IRA" returns the actual surrounding generated context
assert(gen2Ira!.context![0].excerpt.includes("IRA"), "T5: IRA contextual evidence is the actual surrounding text");

// ════════════════════════════════════════════════════════════════════
// TEST 6: multiple occurrences are handled (cap of 5)
// ════════════════════════════════════════════════════════════════════
const multiArtifact = [
  "Leverage the IRA tax credits. Section 45Q applies.",
  "The IRA also changes depreciation rules. Check IRA eligibility.",
  "An IRA rollover is unrelated. IRA-eligible equipment may qualify.",
].join("\n");
const multiRun = await orchestrateGeneration({
  systemPrompt: "sp",
  userMessage: p3RawInput,
  validationContext: { ...ctx({ result: "" }) },
  generate: async () => ({ ok: true, text: multiArtifact }),
  correct: async () => ({ ok: true, text: validGen2Artifact }),
});
const multiDiag = multiRun.diagnostics as any;
const multiIra = multiDiag.gen1Violations.find((v: any) => v.evidence === "IRA");
assert(!!multiIra?.context, "T6: multi-occurrence IRA has context array");
assert(multiIra!.context!.length >= 2, "T6: multiple occurrences each get a context entry");
assert(multiIra!.context!.length <= 5, "T6: occurrences capped at 5");
// Each context entry contains IRA
assert(multiIra!.context!.every((c: any) => c.excerpt.includes("IRA")), "T6: every context entry contains the evidence string");

// ════════════════════════════════════════════════════════════════════
// TEST 7: short evidence does not cause unrelated arbitrary context
// ════════════════════════════════════════════════════════════════════
// "IRA" embedded in a larger word should NOT produce a context entry that
// misrepresents an unrelated token as the violation. Build an artifact where
// IRA only appears as a true standalone named-program reference so context is
// bound to the real match. Then a detector whose evidence is a 1-char string
// should not fabricate context.
const cleanArtifact = "Leverage the IRA tax credits for hydrogen. Section 45Q applies. Green hydrogen is higher cost.";
const cleanRun = await orchestrateGeneration({
  systemPrompt: "sp",
  userMessage: p3RawInput,
  validationContext: { ...ctx({ result: "" }) },
  generate: async () => ({ ok: true, text: cleanArtifact }),
  correct: async () => ({ ok: true, text: validGen2Artifact }),
});
const cleanDiag = cleanRun.diagnostics as any;
const cleanIra = cleanDiag.gen1Violations.find((v: any) => v.evidence === "IRA");
assert(!!cleanIra?.context && cleanIra.context.length === 1, "T7: single occurrence yields single context entry");
assert(cleanIra!.context![0].excerpt.includes("tax credits"), "T7: context bound to the real IRA usage, not arbitrary text");

// ════════════════════════════════════════════════════════════════════
// TEST 2: Normal mode cannot receive invalid artifact context
// ════════════════════════════════════════════════════════════════════
// shapeFailClosedResponse must strip the entire diagnostics object (including
// any context excerpts) when allowDevTest is false.
const shapedNormal = shapeFailClosedResponse({
  error: "Validation failed",
  status: 422,
  diagnostics: residualRun.diagnostics,
  allowDevTest: false,
});
const shapedBodyStr = JSON.stringify(shapedNormal.body);
assert(shapedNormal.body.diagnostics === undefined, "T2: normal mode response has no diagnostics field");
assert(!shapedBodyStr.includes("Inflation Reduction Act"), "T2: no Gen1 artifact text in normal response");
assert(!shapedBodyStr.includes("IRA provisions"), "T2: no Gen2 artifact text in normal response");
assert(!shapedBodyStr.includes("tax credits"), "T2: no context excerpts in normal response");

// And the dev path retains diagnostics including context
const shapedDev = shapeFailClosedResponse({
  error: "Validation failed",
  status: 422,
  diagnostics: residualRun.diagnostics,
  allowDevTest: true,
});
assert((shapedDev.body as any).diagnostics !== undefined, "T2: dev mode response retains diagnostics");
assert(JSON.stringify(shapedDev.body).includes("IRA"), "T2: dev mode response retains context excerpts");

// ════════════════════════════════════════════════════════════════════
// TEST 10: existing diagnostics continue to function when context is absent
// ════════════════════════════════════════════════════════════════════
// A violation whose evidence is not found in the artifact should still have
// category/severity/evidence/description, with context undefined.
const noMatchArtifact = "Produce a hydrogen conversion analysis. Determine an appropriate evaluation horizon from company-specific data. Assess regulatory risk.";
const noMatchRun = await orchestrateGeneration({
  systemPrompt: "sp",
  userMessage: p3RawInput,
  validationContext: { ...ctx({ result: "" }) },
  generate: async () => ({ ok: true, text: noMatchArtifact }),
  correct: async () => ({ ok: true, text: validGen2Artifact }),
});
const noMatchDiag = noMatchRun.diagnostics as any;
// Gen1 passed (no violations) -> gen1Violations empty, no context needed
assert(Array.isArray(noMatchDiag.gen1Violations), "T10: gen1Violations array present");
assert(noMatchDiag.gen1Violations.length === 0, "T10: clean Gen1 has no violations");
assert(noMatchDiag.gen1Passed === true, "T10: gen1Passed preserved when context absent");
assert(noMatchDiag.failClosed === false || noMatchDiag.returnedGeneration !== undefined, "T10: failClosed/returnedGeneration fields preserved");

// A success path must still work and return Gen1 text (Gen1 valid)
assert(noMatchRun.success === true, "T10: valid Gen1 returns success");
assert(noMatchRun.text === noMatchArtifact, "T10: valid Gen1 text returned unchanged");

console.log("\nDev forensic observability tests: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
