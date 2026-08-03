// Corrective generation compliance regression tests.
//
// Verifies the P3 corrective-generation remediation:
//   - Evidence-explicit violation serialization (CATEGORY / SEVERITY /
//     EVIDENCE / REQUIRED CORRECTION)
//   - Global elimination rule (no retain/repeat/reintroduce)
//   - Value-substitution prohibition
//   - Mandatory correction checklist framing
//   - Gen1 artifact labeled INVALID and subordinated to checklist
//   - Original rawInput still supplied
//   - Existing domain-assertion and qualitative-rating guidance intact
//
// Run with: npx tsx tests/correction-compliance.test.ts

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
const { validateEngineeredResult, buildCorrectiveInstruction } = vMod.exports as {
  validateEngineeredResult: (ctx: Record<string, unknown>) => Array<{ category: string; severity: string; description: string; evidence?: string }>;
  buildCorrectiveInstruction: (v: Array<{ category: string; severity: string; description: string; evidence?: string }>, ctx: Record<string, unknown>) => string;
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
  __validator__: { validateEngineeredResult, buildCorrectiveInstruction },
};
oSandbox.module.exports = oSandbox.exports;
vm.runInNewContext(ot.code, oSandbox, { filename: "orchestration.js" });
const orchestrateGeneration = oSandbox.module.exports.orchestrateGeneration as (config: Record<string, unknown>) => Promise<{
  success: boolean;
  text: string;
  error?: string;
  status: number;
  diagnostics: Record<string, unknown>;
}>;

const currentDate = "2026-07-27";
const p3RawInput = "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen. Compare the business case, economics, operational requirements, infrastructure needs, risks, and potential advantages.";

function ctx(o: Record<string, unknown>): Record<string, unknown> {
  return { result: "", mode: "prompt", detailLevel: 3, rawInput: p3RawInput, targetPlatform: "chatgpt-5.5", tone: "Precise", inclExamples: false, inclConstraints: false, templateId: undefined, currentDate, ...o };
}

// P3 artifact containing the two residual evidence items plus other violations
const p3Artifact = [
  "# Destination", "Produce a hydrogen conversion analysis enabling a proceed/pilot/wait decision.",
  "", "# Analytical Scope", "Compare across economic, operational, infrastructure, regulatory, and risk dimensions.",
  "",
  "Conduct a 1-2 year pilot before full conversion.",
  "Assume 1-2% annual escalation in hydrogen prices.",
  "Evaluate the investment over a 3 year horizon.",
  "Green hydrogen is higher cost.",
  "Regulatory Risk: Moderate to high",
].join("\n");

const violations = validateEngineeredResult(ctx({ result: p3Artifact }));
const materialViolations = violations.filter(v => v.severity === "material");
const correctiveInstruction = buildCorrectiveInstruction(violations, ctx({ result: p3Artifact }));

console.log("\n── Correction compliance assertions ──");

// A. Every material violation's evidence is explicitly serialized
for (const v of materialViolations) {
  if (v.evidence) {
    assert(correctiveInstruction.includes(`Evidence: "${v.evidence}"`), `A: evidence "${v.evidence}" explicitly serialized`);
  }
}

// B. "1-2" appears explicitly in the corrective violation checklist
const has12 = materialViolations.some(v => /1[-\u2013]?\s?2/.test(v.evidence ?? ""));
assert(has12, "B: a '1-2' violation exists in the fixture");
if (has12) {
  assert(correctiveInstruction.includes("1-2") || correctiveInstruction.includes("1\u20132") || /1[-\u2013]2/.test(correctiveInstruction), "B: '1-2' appears explicitly in corrective checklist");
}

// C. "3 years" appears explicitly in the corrective violation checklist
const has3years = materialViolations.some(v => /3\s*years?/i.test(v.evidence ?? ""));
assert(has3years, "C: a '3 years' violation exists in the fixture");
if (has3years) {
  assert(/3\s*years?/i.test(correctiveInstruction), "C: '3 years' appears explicitly in corrective checklist");
}

// D. Correction instructions explicitly prohibit retention/repetition of flagged values
assert(/Do not retain, repeat, preserve, paraphrase into an equivalent unsupported assertion, or reintroduce/i.test(correctiveInstruction), "D: global elimination rule present");

// E. Correction instructions prohibit substitution with another invented value
assert(/Do not replace one invented value with another/i.test(correctiveInstruction), "E: value-substitution prohibition present");
assert(/3 years.*5 years|5 years.*3 years/i.test(correctiveInstruction.replace(/\s+/g, " ")), "E: substitution example references 3 years -> 5 years");

// F. Previous Gen1 artifact, when retained, is explicitly labeled invalid/non-authoritative
// (verified via orchestration harness below)
let capturedCorrectiveUserMsg = "";
const r = await orchestrateGeneration({
  systemPrompt: "test-system-prompt",
  userMessage: p3RawInput,
  validationContext: { ...ctx({ result: "" }) },
  generate: async () => ({ ok: true, text: p3Artifact }),
  correct: async (_sp: string, msg: string) => {
    capturedCorrectiveUserMsg = msg;
    // Return a valid L3 result that passes validation
    return { ok: true, text: "Produce a hydrogen conversion analysis. Determine an appropriate evaluation horizon from company-specific data. Conduct a pilot of appropriate scale. Verify current hydrogen cost relative to natural gas. Assess regulatory risk and assign a justified rating." };
  },
});
assert(r.success === true, "F/G/H: orchestration succeeds with valid Gen2");
assert(/INVALID/i.test(capturedCorrectiveUserMsg), "F: Gen1 artifact labeled INVALID in corrective user message");
assert(/REFERENCE ONLY/i.test(capturedCorrectiveUserMsg), "F: Gen1 artifact marked REFERENCE ONLY");
assert(/must NOT be treated as authoritative/i.test(capturedCorrectiveUserMsg), "F: Gen1 declared non-authoritative");

// G. Violation checklist is explicitly authoritative over conflicting Gen1 content
assert(/correction checklist.*takes precedence|checklist.*over the previous artifact/i.test(capturedCorrectiveUserMsg), "G: checklist precedence stated");
// The corrective system prompt also carries the authoritative checklist framing
assert(/MANDATORY CORRECTION CHECKLIST — AUTHORITATIVE/i.test(correctiveInstruction), "G: checklist framed as authoritative in system instruction");

// H. Original user request remains available to corrective generation
assert(capturedCorrectiveUserMsg.includes(p3RawInput), "H: original rawInput supplied to corrective generation");

// I. Existing domain-assertion corrective guidance remains intact
assert(/domain-assertion/i.test(correctiveInstruction), "I: domain-assertion guidance present");
assert(/Determine and verify the current relative cost of green hydrogen/i.test(correctiveInstruction), "I: domain-assertion BAD/CORRECTED example present");

// J. Existing qualitative-rating corrective guidance remains intact
assert(/qualitative-rating/i.test(correctiveInstruction), "J: qualitative-rating guidance present");
assert(/justified likelihood\/impact rating/i.test(correctiveInstruction), "J: qualitative-rating BAD/CORRECTED example present");

console.log("\nCorrection compliance tests: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
