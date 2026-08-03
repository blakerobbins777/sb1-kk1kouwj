// Semantic remediation tests — determination-vs-instantiation invariant.
//
// These tests verify the architectural distinction between:
//   - INSTRUCTIONAL SPECIFICATION (destination AI is told to determine/verify)
//   - UNSUPPORTED INSTANTIATION (PromptStudios invents values/facts)
//
// Run with: npx tsx tests/semantic-remediation.test.ts

import { readFileSync } from "fs";
import { join } from "path";
import { transform } from "esbuild";
import Module from "module";

const VALIDATOR_PATH = join(import.meta.dirname ?? __dirname, "..", "supabase", "functions", "evolve-prompt", "validator.ts");

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string) {
  if (condition) { passed++; } else { failed++; console.error("  FAIL: " + label); }
}
function expectFail(v: Array<{ severity: string }>, label: string) {
  const m = v.filter(x => x.severity === "material").length;
  assert(m > 0, label + " -- expected FAIL, got 0 material violations");
}
function expectPass(v: Array<{ severity: string; category: string }>, label: string) {
  const m = v.filter(x => x.severity === "material").length;
  assert(m === 0, label + " -- expected PASS, got " + m + ": " + v.map(x => x.category).join(","));
}

// Load validator
const vsrc = readFileSync(VALIDATOR_PATH, "utf-8");
const vt = await transform(vsrc, { loader: "ts", format: "cjs", platform: "node", target: "es2022" });
const vMod = new Module("validator.ts");
vMod._compile(vt.code, "validator.js");
const { validateEngineeredResult } = vMod.exports as {
  validateEngineeredResult: (ctx: Record<string, unknown>) => Array<{ category: string; severity: string; description: string; evidence?: string }>;
};

const currentDate = "2026-07-28";
function baseCtx(o: Record<string, unknown>): Record<string, unknown> {
  return { result: "", mode: "prompt", detailLevel: 5, rawInput: "", targetPlatform: "chatgpt-5.5", tone: "Precise", inclExamples: false, inclConstraints: false, templateId: undefined, currentDate, ...o };
}

const genericInput = "Analyze whether a company should replace natural-gas heating with hydrogen.";

// ════════════════════════════════════════════════════════════════════
// 1. Unsupported numeric fact — FAIL
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Use an 8–12% discount rate for the NPV analysis." }));
  expectFail(v, "Test 1: unsupported discount rate FAILS");
  assert(v.some(x => x.category === "grounding_provenance"), "Test 1: violation is grounding_provenance");
}

// ════════════════════════════════════════════════════════════════════
// 2. Destination determination — PASS
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Determine and justify an appropriate discount rate using the company's hurdle rate, capital structure, and relevant financial inputs." }));
  expectPass(v, "Test 2: destination determination instruction PASSES");
}

// ════════════════════════════════════════════════════════════════════
// 3. Unsupported substantive duration — FAIL
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Evaluate implementation over 2–3 years with a phased rollout." }));
  expectFail(v, "Test 3: unsupported substantive duration FAILS");
}

// ════════════════════════════════════════════════════════════════════
// 4. Destination horizon determination — PASS
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Determine an appropriate implementation and evaluation horizon based on the relevant operational and investment factors." }));
  expectPass(v, "Test 4: destination horizon determination PASSES");
}

// ════════════════════════════════════════════════════════════════════
// 5. Output cardinality — PASS
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Identify 3–5 principal risks and mitigations for the conversion project." }));
  expectPass(v, "Test 5: output cardinality (3–5 risks) PASSES");
}

// ════════════════════════════════════════════════════════════════════
// 6. Specific unsupported authority — FAIL
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Ensure compliance with NFPA 2 for hydrogen storage." }));
  expectFail(v, "Test 6: specific unsupported authority (NFPA 2) FAILS");
  assert(v.some(x => x.category === "domain_fact_insertion"), "Test 6: violation is domain_fact_insertion");
}

// ════════════════════════════════════════════════════════════════════
// 7. Generic regulatory research category — PASS
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Identify and verify the applicable fire, safety, building, and permitting codes and requirements." }));
  expectPass(v, "Test 7: generic regulatory research category PASSES");
}

// ════════════════════════════════════════════════════════════════════
// 8. Unsupported financial applicability — FAIL
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Apply bonus depreciation to the investment case." }));
  expectFail(v, "Test 8: unsupported financial assertion (Apply bonus depreciation) FAILS");
  assert(v.some(x => x.category === "domain_fact_insertion"), "Test 8: violation is domain_fact_insertion");
}

// ════════════════════════════════════════════════════════════════════
// 9. Financial research instruction — PASS
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Determine whether bonus depreciation or another applicable depreciation treatment is currently available and relevant." }));
  expectPass(v, "Test 9: financial research instruction PASSES");
}

// ════════════════════════════════════════════════════════════════════
// 10. Unsupported statute — FAIL
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Include the Section 45Q incentive in the tax analysis." }));
  expectFail(v, "Test 10: unsupported statute (Section 45Q) FAILS");
}

// ════════════════════════════════════════════════════════════════════
// 11. Statutory research instruction — PASS
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Identify and verify any currently applicable federal tax credits or incentives." }));
  expectPass(v, "Test 11: statutory research instruction PASSES");
}

// ════════════════════════════════════════════════════════════════════
// 12. Unsupported sensitivity band — FAIL
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Test a ±10% sensitivity range for hydrogen price variation." }));
  expectFail(v, "Test 12: unsupported sensitivity band FAILS");
}

// ════════════════════════════════════════════════════════════════════
// 13. Destination sensitivity determination — PASS
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Determine the material sensitivity variables and establish defensible sensitivity ranges based on the available evidence and decision context." }));
  expectPass(v, "Test 13: destination sensitivity determination PASSES");
}

// ════════════════════════════════════════════════════════════════════
// 14. Examples ON — provenance remains enforced
// ════════════════════════════════════════════════════════════════════
{
  const vOn = validateEngineeredResult(baseCtx({ rawInput: genericInput, inclExamples: true, result: "Use an 8–12% discount rate. Include 2–3 example output formats." }));
  assert(vOn.some(x => x.category === "grounding_provenance"), "Test 14a: Examples ON does NOT exempt unsupported values");
  const vOn2 = validateEngineeredResult(baseCtx({ rawInput: genericInput, inclExamples: true, result: "Determine an appropriate discount rate. Include 2–3 example output formats." }));
  expectPass(vOn2, "Test 14b: Examples ON + determination instruction PASSES");
}

// ════════════════════════════════════════════════════════════════════
// 15. Examples OFF — no few-shot instruction, grounding identical
// ════════════════════════════════════════════════════════════════════
{
  const vOff = validateEngineeredResult(baseCtx({ rawInput: genericInput, inclExamples: false, result: "Determine an appropriate discount rate using the company's financial inputs." }));
  expectPass(vOff, "Test 15a: Examples OFF + determination instruction PASSES");
  const vOffFail = validateEngineeredResult(baseCtx({ rawInput: genericInput, inclExamples: false, result: "Use an 8–12% discount rate." }));
  expectFail(vOffFail, "Test 15b: Examples OFF + unsupported value still FAILS");
}

// ════════════════════════════════════════════════════════════════════
// ADDITIONAL: Illustrative-label loophole is closed
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Assume an illustrative discount rate of 8–12% for the analysis." }));
  expectFail(v, "Illustrative-labeled unsupported value still FAILS (loophole closed)");
}
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Example scenario: use a 10–15 year evaluation horizon." }));
  expectFail(v, "Example-labeled unsupported duration still FAILS (loophole closed)");
}

// ════════════════════════════════════════════════════════════════════
// ADDITIONAL: Output cardinality vs substantive quantity
// ════════════════════════════════════════════════════════════════════
{
  const vPass = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Provide 2–3 alternative strategies for the conversion." }));
  expectPass(vPass, "Output cardinality (2–3 strategies) PASSES");
}
{
  const vFail = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Costs increase 15–25% over the implementation period." }));
  expectFail(vFail, "Substantive quantity (15–25% cost increase) FAILS");
}
{
  const vPass2 = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Summarize the top 5 decision factors for leadership." }));
  expectPass(vPass2, "Output cardinality (top 5 factors) PASSES");
}

// ════════════════════════════════════════════════════════════════════
// ADDITIONAL: Generic category in asserting context FAILS
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Comply with all fire codes during the conversion." }));
  expectFail(v, "Generic category in asserting context (comply with fire codes) FAILS");
}

// ════════════════════════════════════════════════════════════════════
// ADDITIONAL: Multiple true-positive protections
// ════════════════════════════════════════════════════════════════════
{
  const v1 = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Assume a 10–15 year evaluation period for the investment." }));
  expectFail(v1, "True positive: 10–15 year evaluation period FAILS");
}
{
  const v2 = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Model hydrogen consumption at 50–80 kWh/kg." }));
  expectFail(v2, "True positive: 50–80 kWh/kg technical parameter FAILS");
}
{
  const v3 = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Use MACRS for the depreciation schedule." }));
  expectFail(v3, "True positive: MACRS assertion FAILS");
}
{
  const v4 = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Ensure compliance with ASME B31.12 for hydrogen piping." }));
  expectFail(v4, "True positive: ASME standard assertion FAILS");
}

// ════════════════════════════════════════════════════════════════════
// ADDITIONAL: Determination instructions with high detail level
// ════════════════════════════════════════════════════════════════════
{
  const v = validateEngineeredResult(baseCtx({ rawInput: genericInput, result: "Instruct the destination AI to identify and establish appropriate decision-relevant success/failure thresholds using user-provided, researched, calculated, or otherwise defensible inputs." }));
  expectPass(v, "Level 5 determination instruction for thresholds PASSES");
}

console.log("\nSemantic remediation tests: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
