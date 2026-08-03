// Hard-gate orchestration test for the fail-closed validation loop.
//
// Tests the orchestration helper deterministically without a live Anthropic call.
// Verifies: NO SUCCESSFUL RETURN WITH MATERIAL VALIDATOR VIOLATIONS.
//
// Run with: npx tsx tests/hard-gate-orchestration.test.ts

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

// Load validator via vm.runInNewContext
const vsrc = readFileSync(join(import.meta.dirname ?? __dirname, "..", "supabase", "functions", "evolve-prompt", "validator.ts"), "utf-8");
const vt = await transform(vsrc, { loader: "ts", format: "cjs", platform: "node", target: "es2022" });
const vSandbox = { module: { exports: {} }, exports: {}, require, console, process };
vSandbox.module.exports = vSandbox.exports;
vm.runInNewContext(vt.code, vSandbox, { filename: "validator.js" });
const validateEngineeredResult = vSandbox.module.exports.validateEngineeredResult as (ctx: Record<string, unknown>) => Array<{ category: string; severity: string; description: string; evidence?: string }>;
const buildCorrectiveInstruction = vSandbox.module.exports.buildCorrectiveInstruction as (v: Array<{ category: string; severity: string; description: string }>, ctx: Record<string, unknown>) => string;

// Load orchestration via vm — inject validator exports directly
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
    correctionAttempted: boolean;
    correctionCallOk: boolean;
    gen2Passed: boolean;
    gen2ViolationCategories: string[];
    failClosed: boolean;
    returnedGeneration: string;
  };
}>;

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

// VALID Level 1 result (passes validation)
const VALID_L1 = "Analyze whether the company should replace part of its natural-gas industrial heating with hydrogen. Compare these essential dimensions: economics (capital cost, operating cost, payback), operational requirements, infrastructure needs, key risks, and potential advantages. Provide a clear recommendation: proceed now, conduct a pilot, or wait. Ensure all claims are accurate and sourced. Do not fabricate specific figures.";

// INVALID Level 1 result (over-scaffolded)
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

// Adversarial: no canonical phrases but still over-scaffolded (10 headings)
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

// Verify fixtures
const validViolations = validateEngineeredResult({ ...baseCtx, result: VALID_L1 });
const validMaterial = validViolations.filter((v) => v.severity === "material");
assert(validMaterial.length === 0, "Fixture VALID_L1 has 0 material violations");

const invalidViolations = validateEngineeredResult({ ...baseCtx, result: INVALID_L1 });
const invalidMaterial = invalidViolations.filter((v) => v.severity === "material");
assert(invalidMaterial.length > 0, "Fixture INVALID_L1 has material violations");

const adversarialViolations = validateEngineeredResult({ ...baseCtx, result: ADVERSARIAL_INVALID_L1 });
const adversarialMaterial = adversarialViolations.filter((v) => v.severity === "material");
assert(adversarialMaterial.length > 0, "Adversarial INVALID_L1 detected as over-scaffolded");

// CASE 1: Gen1 passes → return Gen1
{
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: true, text: VALID_L1 }),
    correct: async () => ({ ok: true, text: "should not be called" }),
  });
  assert(r.success === true, "CASE 1: success is true");
  assert(r.text === VALID_L1, "CASE 1: returned Gen1 text");
  assert(r.diagnostics.returnedGeneration === "gen1", "CASE 1: returnedGeneration is gen1");
  assert(r.diagnostics.gen1Passed === true, "CASE 1: gen1Passed is true");
  assert(r.diagnostics.correctionAttempted === false, "CASE 1: no correction attempted");
}

// CASE 2: Gen1 fails → Gen2 passes → return Gen2
{
  let correctCallCount = 0;
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: true, text: INVALID_L1 }),
    correct: async () => { correctCallCount++; return { ok: true, text: VALID_L1 }; },
  });
  assert(r.success === true, "CASE 2: success is true");
  assert(r.text === VALID_L1, "CASE 2: returned Gen2 text");
  assert(r.diagnostics.returnedGeneration === "gen2", "CASE 2: returnedGeneration is gen2");
  assert(r.diagnostics.gen1Passed === false, "CASE 2: gen1Passed is false");
  assert(r.diagnostics.correctionAttempted === true, "CASE 2: correction attempted");
  assert(r.diagnostics.correctionCallOk === true, "CASE 2: correctionCallOk is true");
  assert(r.diagnostics.gen2Passed === true, "CASE 2: gen2Passed is true");
  assert(correctCallCount === 1, "CASE 2: exactly 1 correction call (bounded)");
}

// CASE 3: Gen1 fails → Gen2 also fails → FAIL CLOSED
{
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: true, text: INVALID_L1 }),
    correct: async () => ({ ok: true, text: ADVERSARIAL_INVALID_L1 }),
  });
  assert(r.success === false, "CASE 3: success is false (fail-closed)");
  assert(r.text === "", "CASE 3: no text returned (invalid artifact NOT returned)");
  assert(r.diagnostics.failClosed === true, "CASE 3: failClosed is true");
  assert(r.diagnostics.returnedGeneration === "none", "CASE 3: returnedGeneration is none");
  assert(r.diagnostics.gen2Passed === false, "CASE 3: gen2Passed is false");
  assert(r.status === 422, "CASE 3: HTTP 422 status");
}

// CASE 4: Gen1 fails → correction API errors → FAIL CLOSED
{
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: true, text: INVALID_L1 }),
    correct: async () => ({ ok: false, error: "Anthropic API timeout", status: 504 }),
  });
  assert(r.success === false, "CASE 4: success is false (fail-closed)");
  assert(r.text === "", "CASE 4: no text returned (invalid Gen1 NOT returned)");
  assert(r.diagnostics.failClosed === true, "CASE 4: failClosed is true");
  assert(r.diagnostics.correctionCallOk === false, "CASE 4: correctionCallOk is false");
  assert(r.diagnostics.returnedGeneration === "none", "CASE 4: returnedGeneration is none");
  assert(r.status === 502, "CASE 4: HTTP 502 status");
}

// CASE 5: Gen1 API error → FAIL CLOSED immediately
{
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: baseCtx.rawInput,
    validationContext: { ...baseCtx, result: "" },
    generate: async () => ({ ok: false, error: "Anthropic API error", status: 500 }),
    correct: async () => ({ ok: true, text: "should not be called" }),
  });
  assert(r.success === false, "CASE 5: success is false");
  assert(r.text === "", "CASE 5: no text returned");
  assert(r.status === 500, "CASE 5: HTTP 500 status");
  assert(r.diagnostics.failClosed === true, "CASE 5: failClosed is true");
  assert(r.diagnostics.returnedGeneration === "none", "CASE 5: returnedGeneration is none");
}

// INVARIANT: No successful return with material violations
{
  const testCases = [VALID_L1, INVALID_L1, ADVERSARIAL_INVALID_L1, VALID_L1];
  for (const gen1Text of testCases) {
    for (const gen2Text of testCases) {
      const r = await orchestrateGeneration({
        systemPrompt: "test",
        userMessage: baseCtx.rawInput,
        validationContext: { ...baseCtx, result: "" },
        generate: async () => ({ ok: true, text: gen1Text }),
        correct: async () => ({ ok: true, text: gen2Text }),
      });
      if (r.success) {
        const postViolations = validateEngineeredResult({ ...baseCtx, result: r.text });
        const postMaterial = postViolations.filter((v) => v.severity === "material");
        assert(postMaterial.length === 0, `INVARIANT: successful return has 0 material violations (gen1=${gen1Text.slice(0, 30)}..., gen2=${gen2Text.slice(0, 30)}...)`);
      }
    }
  }
}

console.log("\nHard-gate orchestration tests: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
