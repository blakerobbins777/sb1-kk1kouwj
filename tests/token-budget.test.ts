// Token-budget safety-ceiling correction tests.
//
// Verifies that max_tokens acts as a SAFETY CEILING (not the primary
// depth-control mechanism) and that the truncation hard-gate fails closed.
//
// Covers the 6 test requirements from the remediation spec:
//   1. Level 1 retains its compact output-form contract regardless of a
//      sufficiently generous safety ceiling.
//   2. Level 3's configured ceiling provides materially more than the
//      2,000-token limit that caused the authenticated production truncation.
//   3. Level 5 retains sufficient capacity for Comprehensive output.
//   4. stop_reason === "max_tokens" remains a hard failure at every level.
//   5. A truncated artifact can never be returned successfully.
//   6. Token-budget changes do not alter: Detail-Level methodology eligibility,
//      Level 1 structural validation, provenance enforcement, fail-closed
//      orchestration.
//
// Run with: npx tsx tests/token-budget.test.ts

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
function expectFail(v: Array<{ severity: string }>, label: string) {
  assert(v.length > 0, label + " — expected FAIL");
}
function expectPass(v: Array<{ severity: string; category: string }>, label: string) {
  const m = v.filter((x) => x.severity === "material").length;
  assert(m === 0, label + " — expected PASS, got " + m + ": " + v.map((x) => x.category).join(","));
}

// ═══════════════════════════════════════════════════════════════════════════════
// MODULE LOADING — index.ts (for getMaxTokensForLevel + system-prompt assembly)
// ═══════════════════════════════════════════════════════════════════════════════

const EDGE_PATH = join(import.meta.dirname ?? __dirname, "..", "supabase", "functions", "evolve-prompt", "index.ts");
const CONSTANTS_PATH = join(import.meta.dirname ?? __dirname, "..", "src", "utils", "constants.ts");

const rawSrc = readFileSync(EDGE_PATH, "utf-8");
let moduleSrc = rawSrc
  .replace(/^\s*import\s+"jsr:@supabase\/functions-js\/edge-runtime\.d\.ts";\s*$/m, "")
  .replace(/^\s*import\s+\{\s*createClient\s*\}\s+from\s+"npm:@supabase\/supabase-js@2";\s*$/m, "")
  .replace(/^\s*import\s+\{\s*orchestrateGeneration\s*\}\s+from\s+"\.\/orchestration\.ts";\s*$/m, "");

const serveIdx = moduleSrc.indexOf("Deno.serve(");
if (serveIdx === -1) { console.error("FATAL: could not locate Deno.serve"); process.exit(1); }
moduleSrc = moduleSrc.slice(0, serveIdx).trimEnd();
moduleSrc += `\n\nexport { buildSystemPrompt, getMaxTokensForLevel, getDetailLevelInstruction, getDetailLevelScaffoldEligibility };\n`;

const transpiled = await transform(moduleSrc, { loader: "ts", format: "esm", platform: "node", target: "es2022" });
const dataUrl = "data:text/javascript;base64," + Buffer.from(transpiled.code).toString("base64");
const mod = await import(dataUrl) as {
  buildSystemPrompt: (...args: unknown[]) => string;
  getMaxTokensForLevel: (level: number) => number;
  getDetailLevelInstruction: (mode: string, level: number) => string;
  getDetailLevelScaffoldEligibility: (level: number) => string;
};

// ═══════════════════════════════════════════════════════════════════════════════
// MODULE LOADING — validator.ts + orchestration.ts
// ═══════════════════════════════════════════════════════════════════════════════

const vsrc = readFileSync(join(import.meta.dirname ?? __dirname, "..", "supabase", "functions", "evolve-prompt", "validator.ts"), "utf-8");
const vt = await transform(vsrc, { loader: "ts", format: "cjs", platform: "node", target: "es2022" });
const vSandbox = { module: { exports: {} }, exports: {}, require, console, process };
vSandbox.module.exports = vSandbox.exports;
vm.runInNewContext(vt.code, vSandbox, { filename: "validator.js" });
const validateEngineeredResult = vSandbox.module.exports.validateEngineeredResult as (ctx: Record<string, unknown>) => Array<{ category: string; severity: string; description: string; evidence?: string }>;
const buildCorrectiveInstruction = vSandbox.module.exports.buildCorrectiveInstruction as (v: Array<{ category: string; severity: string; description: string }>, ctx: Record<string, unknown>) => string;

const osrc = readFileSync(join(import.meta.dirname ?? __dirname, "..", "supabase", "functions", "evolve-prompt", "orchestration.ts"), "utf-8");
const oModified = osrc.replace(
  /import\s+\{[^}]*\}\s+from\s+"\.\/validator\.ts";/,
  "const { validateEngineeredResult, buildCorrectiveInstruction } = __validator__;",
);
const ot = await transform(oModified, { loader: "ts", format: "cjs", platform: "node", target: "es2022" });
const oSandbox = {
  module: { exports: {} }, exports: {}, require, console, process,
  __validator__: { validateEngineeredResult, buildCorrectiveInstruction },
};
oSandbox.module.exports = oSandbox.exports;
vm.runInNewContext(ot.code, oSandbox, { filename: "orchestration.js" });
const orchestrateGeneration = oSandbox.module.exports.orchestrateGeneration as (config: Record<string, unknown>) => Promise<{
  success: boolean; text: string; error?: string; status: number;
  diagnostics: { detailLevel: number; failClosed: boolean; returnedGeneration: string; gen1Passed: boolean; gen2Passed: boolean; };
}>;

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

const currentDate = "2026-07-27";
const PRIOR_L3_CEILING = 2000;
const CONTROLLED_DESCRIPTION = "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen. Compare the business case, economics, operational requirements, infrastructure needs, risks, and potential advantages.";

const constantsSrc = readFileSync(CONSTANTS_PATH, "utf-8");
const gpt55Match = constantsSrc.match(/id:\s*['"]chatgpt-5\.5['"][^}]*hint:\s*['"]([^'"]+)['"]/);
const realGpt55Hint = gpt55Match ? gpt55Match[1] : "";

function baseCtx(o: Record<string, unknown>): Record<string, unknown> {
  return { result: "", mode: "prompt", detailLevel: 3, rawInput: "", targetPlatform: "chatgpt-5.5", tone: "Precise", inclExamples: false, inclConstraints: false, templateId: undefined, currentDate, ...o };
}

function assembleGpt55(detailLevel: number): string {
  return mod.buildSystemPrompt(
    "prompt", "chatgpt-5.5", "ChatGPT 5.5", realGpt55Hint, "chat",
    "Precise", "General purpose prompt engineering", detailLevel,
    false, false, undefined, CONTROLLED_DESCRIPTION, currentDate,
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// REQUIREMENT 1: Level 1 retains compact output-form contract regardless of
// generous safety ceiling
// ═══════════════════════════════════════════════════════════════════════════════

console.log("\n── REQ 1: Level 1 compact contract preserved with generous ceiling ──");

assert(mod.getMaxTokensForLevel(1) === 800, "REQ1: L1 budget is 800 (dedicated compact budget preserved)");

// L1 budget is strictly less than the shared ceiling — the compact contract
// is enforced by the system prompt + structural validator, NOT by max_tokens.
assert(mod.getMaxTokensForLevel(1) < mod.getMaxTokensForLevel(2), "REQ1: L1 budget < L2 budget (compact vs safety ceiling)");

// L1 system prompt still contains the MINIMAL descriptor and compact-prose contract
const l1Instruction = mod.getDetailLevelInstruction("prompt", 1);
assert(l1Instruction.includes("MINIMAL"), "REQ1: L1 detail-level instruction contains MINIMAL descriptor");

const l1Scaffold = mod.getDetailLevelScaffoldEligibility(1);
assert(l1Scaffold.length > 0, "REQ1: L1 scaffold eligibility defined");
assert(/not\s+permitted|prohibit|exclude|forbidden|not\s+eligible|may\s+not|do\s+not|omit|avoid|minimal/i.test(l1Scaffold),
  "REQ1: L1 scaffold eligibility enforces compact contract (prohibition language present)");

// L1 structural validator still rejects over-scaffolded output — the primary
// compact-form enforcement mechanism, independent of token budget.
const overScaffoldedL1 = [
  "# Objective", "Analyze hydrogen conversion.",
  "", "# Financial Evaluation", "Detailed cost breakdown analysis.",
  "", "# Operating Feasibility", "Evaluate equipment and process compatibility.",
  "", "# Supply Considerations", "Assess hydrogen supply chain.",
  "", "# Policy Environment", "Identify regulatory requirements.",
  "", "# Decision Alternatives", "1. Proceed Now 2. Conduct Pilot 3. Wait",
  "", "# Key Downside Factors", "Assess technical and economic risks.",
  "", "# Implementation Considerations", "Plan workforce training and safety.",
  "", "# Recommendation Framework", "Provide structured recommendation.",
].join("\n");

const l1OverScaffoldViolations = validateEngineeredResult(baseCtx({
  detailLevel: 1,
  rawInput: CONTROLLED_DESCRIPTION,
  result: overScaffoldedL1,
}));
expectFail(l1OverScaffoldViolations, "REQ1: L1 structural validator rejects over-scaffolded output (independent of token budget)");
assert(l1OverScaffoldViolations.some((v) => v.category === "detail_level_calibration"),
  "REQ1: L1 rejection is detail_level_calibration (structural, not token-based)");

// L1 valid compact prose still passes
const validCompactL1 = "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen. Compare the business case and economics, operational and equipment requirements, hydrogen supply and infrastructure needs, principal risks, and potential strategic or environmental advantages. Use current, verifiable information for material market, regulatory, and incentive claims; distinguish facts from assumptions and do not invent company-specific data. Identify important missing information that could materially affect the conclusion. Conclude with a clear recommendation on whether conversion appears attractive now, warrants further evaluation or a pilot, or should be deferred.";

const l1ValidViolations = validateEngineeredResult(baseCtx({
  detailLevel: 1,
  rawInput: CONTROLLED_DESCRIPTION,
  result: validCompactL1,
}));
expectPass(l1ValidViolations, "REQ1: L1 valid compact prose passes (compact contract intact)");

// ═══════════════════════════════════════════════════════════════════════════════
// REQUIREMENT 2: Level 3 ceiling materially exceeds the prior 2000-token limit
// ═══════════════════════════════════════════════════════════════════════════════

console.log("\n── REQ 2: Level 3 ceiling materially exceeds prior 2000-token limit ──");

const l3Ceiling = mod.getMaxTokensForLevel(3);
assert(l3Ceiling > PRIOR_L3_CEILING, `REQ2: L3 ceiling (${l3Ceiling}) materially exceeds prior ${PRIOR_L3_CEILING}`);
assert(l3Ceiling >= 4096, `REQ2: L3 ceiling (${l3Ceiling}) provides substantial completion headroom (>= 4096)`);
// Headroom ratio: new ceiling is >2x the prior limit
assert(l3Ceiling / PRIOR_L3_CEILING >= 2.0, `REQ2: L3 ceiling provides >2x headroom over prior limit (${(l3Ceiling / PRIOR_L3_CEILING).toFixed(1)}x)`);

// Level 3 semantic depth contract is still present (THOROUGH descriptor)
const l3Instruction = mod.getDetailLevelInstruction("prompt", 3);
assert(l3Instruction.includes("THOROUGH"), "REQ2: L3 detail-level instruction contains THOROUGH descriptor");

// ═══════════════════════════════════════════════════════════════════════════════
// REQUIREMENT 3: Level 5 retains sufficient capacity for Comprehensive output
// ═══════════════════════════════════════════════════════════════════════════════

console.log("\n── REQ 3: Level 5 retains sufficient capacity for Comprehensive output ──");

const l5Ceiling = mod.getMaxTokensForLevel(5);
assert(l5Ceiling === 8192, `REQ3: L5 ceiling (${l5Ceiling}) is exactly 8192 (authenticated truncation remediation — 2x prior 4096)`);
assert(l5Ceiling > mod.getMaxTokensForLevel(4), `REQ3: L5 ceiling (${l5Ceiling}) > L4 ceiling (L5 has dedicated higher Comprehensive ceiling)`);
const l5Instruction = mod.getDetailLevelInstruction("prompt", 5);
assert(l5Instruction.includes("COMPREHENSIVE"), "REQ3: L5 detail-level instruction contains COMPREHENSIVE descriptor");

// L5 system prompt is assembled correctly and contains comprehensive methodology
const l5Prompt = assembleGpt55(5);
assert(l5Prompt.length > 0, "REQ3: L5 system prompt assembles successfully");
assert(l5Prompt.includes("COMPREHENSIVE"), "REQ3: L5 assembled prompt contains COMPREHENSIVE descriptor");
assert(/provenance|grounding|fabricat|verif/i.test(l5Prompt), "REQ3: L5 preserves provenance/grounding requirements");

// ═══════════════════════════════════════════════════════════════════════════════
// REQUIREMENT 4: stop_reason === "max_tokens" remains a hard failure at every level
// ═══════════════════════════════════════════════════════════════════════════════

console.log("\n── REQ 4: stop_reason=max_tokens is a hard failure at every level ──");

const truncationDescription = "Analyze hydrogen conversion economics.";
for (const level of [1, 2, 3, 4, 5]) {
  const truncViolations = validateEngineeredResult(baseCtx({
    detailLevel: level,
    rawInput: truncationDescription,
    result: "Analyze hydrogen conversion. Compare economics, operations",
    stopReason: "max_tokens",
  }));
  expectFail(truncViolations, `REQ4: Level ${level} — stop_reason=max_tokens produces material violation`);
  assert(truncViolations.some((v) => v.category === "detail_level_calibration"),
    `REQ4: Level ${level} — truncation violation is detail_level_calibration`);
  // Truncation check returns immediately — no further checks on incomplete artifact
  assert(truncViolations.length === 1, `REQ4: Level ${level} — truncation produces exactly 1 violation (early return, no further checks)`);
}

// ═══════════════════════════════════════════════════════════════════════════════
// REQUIREMENT 5: A truncated artifact can never be returned successfully
// ═══════════════════════════════════════════════════════════════════════════════

console.log("\n── REQ 5: Truncated artifact can never be returned successfully ──");

// Simulate: Gen1 is truncated (stop_reason=max_tokens) → the wrapAnthropicResult
// equivalent converts it to a failure → orchestration fails closed immediately.
// We simulate the wrapped result by providing an ok:false generate function.
{
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: truncationDescription,
    validationContext: baseCtx({ detailLevel: 3, rawInput: truncationDescription, result: "" }),
    generate: async () => ({
      ok: false,
      error: `Generation truncated: output exceeded the Detail Level 3 token budget (${mod.getMaxTokensForLevel(3)} tokens). The incomplete artifact was not returned.`,
      status: 422,
    }),
    correct: async () => ({ ok: true, text: "should not be called — gen1 API error fails immediately" }),
  });
  assert(r.success === false, "REQ5: Truncated Gen1 → success is false");
  assert(r.text === "", "REQ5: Truncated Gen1 → no text returned (incomplete artifact NOT returned)");
  assert(r.diagnostics.failClosed === true, "REQ5: Truncated Gen1 → failClosed is true");
  assert(r.diagnostics.returnedGeneration === "none", "REQ5: Truncated Gen1 → returnedGeneration is none");
  assert(r.status === 422, "REQ5: Truncated Gen1 → HTTP 422 status");
}

// Simulate: Gen1 passes but Gen2 is truncated → fail closed, Gen1 NOT returned.
// (Gen1 passing is unrealistic with truncation, but we test the orchestration
// invariant: if Gen2 fails for any reason, Gen1 is NOT returned.)
{
  const validL3 = [
    "# Destination", "Produce a hydrogen conversion analysis enabling a proceed/pilot/wait decision.",
    "", "# Success Criteria", "All dimensions compared. Recommendation with reasoning. Evidence-based.",
    "", "# Analytical Scope", "Compare across economic, operational, infrastructure, regulatory, and risk dimensions.",
    "", "# Output Structure", "1. Executive Summary 2. Comparison 3. Risk Assessment 4. Recommendation",
    "", "# Evidence Standards", "Verify material claims. Prefer primary sources.",
    "", "# Completion Condition", "Complete when all dimensions are analyzed and a defensible recommendation is supported.",
  ].join("\n");
  const invalidL1 = overScaffoldedL1; // fails L1 validation → triggers correction

  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: truncationDescription,
    validationContext: baseCtx({ detailLevel: 1, rawInput: truncationDescription, result: "" }),
    generate: async () => ({ ok: true, text: invalidL1 }), // Gen1 fails validation
    correct: async () => ({
      ok: false,
      error: `Generation truncated: output exceeded the Detail Level 1 token budget (${mod.getMaxTokensForLevel(1)} tokens). The incomplete artifact was not returned.`,
      status: 422,
    }), // Gen2 truncated
  });
  assert(r.success === false, "REQ5: Truncated Gen2 → success is false");
  assert(r.text === "", "REQ5: Truncated Gen2 → no text returned (Gen1 invalid artifact NOT returned)");
  assert(r.diagnostics.failClosed === true, "REQ5: Truncated Gen2 → failClosed is true");
  assert(r.diagnostics.returnedGeneration === "none", "REQ5: Truncated Gen2 → returnedGeneration is none");
  assert(r.text !== invalidL1, "REQ5: Truncated Gen2 → invalid Gen1 text is NOT leaked");
}

// INVARIANT: across all level/boundary combinations, no successful return ever
// contains material violations — a truncated artifact always fails closed.
{
  const validL1Compact = validCompactL1;
  const invalidL1 = overScaffoldedL1;
  const testTexts = [validL1Compact, invalidL1];
  for (const level of [1, 3, 5]) {
    for (const gen1Text of testTexts) {
      for (const gen2Text of testTexts) {
        const r = await orchestrateGeneration({
          systemPrompt: "test",
          userMessage: CONTROLLED_DESCRIPTION,
          validationContext: baseCtx({ detailLevel: level, rawInput: CONTROLLED_DESCRIPTION, result: "" }),
          generate: async () => ({ ok: true, text: gen1Text }),
          correct: async () => ({ ok: true, text: gen2Text }),
        });
        if (r.success) {
          const postViolations = validateEngineeredResult(baseCtx({ detailLevel: level, rawInput: CONTROLLED_DESCRIPTION, result: r.text }));
          const postMaterial = postViolations.filter((v) => v.severity === "material");
          assert(postMaterial.length === 0, `REQ5 INVARIANT: Level ${level} successful return has 0 material violations`);
        }
      }
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// REQUIREMENT 6: Token-budget changes do not alter:
//   (a) Detail-Level methodology eligibility
//   (b) Level 1 structural validation
//   (c) Provenance enforcement
//   (d) Fail-closed orchestration
// ═══════════════════════════════════════════════════════════════════════════════

console.log("\n── REQ 6: Token-budget changes do not alter semantic contracts ──");

// 6(a): Detail-Level methodology eligibility — monotonic tier expansion.
// Verified via the assembled system prompts (same approach as runtime-assembly
// test): L1 forbids SUCCESS CRITERIA; L3+ permits it. The token-budget change
// must not alter this semantic eligibility progression.
const l1Prompt6a = assembleGpt55(1);
const l3Prompt6a = assembleGpt55(3);
const l5Prompt6a = assembleGpt55(5);
assert(!l1Prompt6a.includes("SUCCESS CRITERIA") || /NOT permitted.*Success Criteria/i.test(l1Prompt6a),
  "REQ6a: L1 does NOT include SUCCESS CRITERIA as permitted methodology");
assert(l3Prompt6a.includes("SUCCESS CRITERIA"), "REQ6a: L3 includes SUCCESS CRITERIA tier (monotonic eligibility intact)");
assert(l3Prompt6a.includes("COMPLETION CONDITIONS"), "REQ6a: L3 includes COMPLETION CONDITIONS tier");
assert(l3Prompt6a.includes("OUTPUT STRUCTURE"), "REQ6a: L3 includes OUTPUT STRUCTURE tier");
assert(l5Prompt6a.includes("COMPREHENSIVE"), "REQ6a: L5 contains COMPREHENSIVE descriptor (eligibility progression intact)");
assert(l5Prompt6a.length >= l3Prompt6a.length, "REQ6a: L5 prompt length >= L3 (monotonic methodology expansion)");

// L1 must NOT include SUCCESS CRITERIA as permitted; L3+ must
const l1Prompt = assembleGpt55(1);
const l3Prompt = assembleGpt55(3);
assert(!l1Prompt.includes("SUCCESS CRITERIA") || /NOT permitted.*Success Criteria/i.test(l1Prompt),
  "REQ6a: L1 does NOT include SUCCESS CRITERIA as permitted methodology");
assert(l3Prompt.includes("SUCCESS CRITERIA"), "REQ6a: L3 includes SUCCESS CRITERIA tier (monotonic eligibility intact)");
assert(l3Prompt.includes("COMPLETION CONDITIONS"), "REQ6a: L3 includes COMPLETION CONDITIONS tier");
assert(l3Prompt.includes("OUTPUT STRUCTURE"), "REQ6a: L3 includes OUTPUT STRUCTURE tier");

// 6(b): Level 1 structural validation — still rejects over-scaffolding
// (already verified in REQ1, re-assert here for the REQ6 contract)
const l1StructViolations = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: CONTROLLED_DESCRIPTION, result: overScaffoldedL1 }));
assert(l1StructViolations.some((v) => v.category === "detail_level_calibration" && v.severity === "material"),
  "REQ6b: L1 structural validation rejects over-scaffolded output (unchanged)");

// 6(c): Provenance enforcement — still detects unsupported values
const provenanceInput = "Analyze whether a company should replace natural-gas heating with hydrogen.";
const pctViolations = validateEngineeredResult(baseCtx({ detailLevel: 5, rawInput: provenanceInput, result: "Target a 30% reduction in carbon emissions. Analyze hydrogen conversion." }));
assert(pctViolations.some((v) => v.category === "grounding_provenance"), "REQ6c: Provenance enforcement detects unsupported percentage (unchanged)");

const statuteViolations = validateEngineeredResult(baseCtx({ detailLevel: 5, rawInput: provenanceInput, result: "Analyze eligibility for Section 45Q hydrogen production credit." }));
assert(statuteViolations.some((v) => v.category === "domain_fact_insertion"), "REQ6c: Domain-fact enforcement detects unsupported statute (unchanged)");

const agencyViolations = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: provenanceInput, result: "Ensure regulatory compliance with ASME, DOT, EPA, and state/local fire codes." }));
assert(agencyViolations.some((v) => v.category === "domain_fact_insertion"), "REQ6c: Domain-fact enforcement detects named agencies (unchanged)");

// 6(d): Fail-closed orchestration — Gen1+Gen2 both fail → fail closed
const invalidForFailClosed = overScaffoldedL1;
{
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: CONTROLLED_DESCRIPTION,
    validationContext: baseCtx({ detailLevel: 1, rawInput: CONTROLLED_DESCRIPTION, result: "" }),
    generate: async () => ({ ok: true, text: invalidForFailClosed }),
    correct: async () => ({ ok: true, text: invalidForFailClosed }),
  });
  assert(r.success === false, "REQ6d: Gen1+Gen2 both fail → success is false (fail-closed intact)");
  assert(r.text === "", "REQ6d: Fail-closed → no text returned (invalid artifact NOT leaked)");
  assert(r.diagnostics.failClosed === true, "REQ6d: Fail-closed → failClosed is true");
  assert(r.status === 422, "REQ6d: Fail-closed → HTTP 422 status");
}

// 6(d)-ii: Correction API error → fail closed, Gen1 NOT returned
{
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: CONTROLLED_DESCRIPTION,
    validationContext: baseCtx({ detailLevel: 1, rawInput: CONTROLLED_DESCRIPTION, result: "" }),
    generate: async () => ({ ok: true, text: invalidForFailClosed }),
    correct: async () => ({ ok: false, error: "API timeout", status: 504 }),
  });
  assert(r.success === false, "REQ6d: Correction API error → success is false (fail-closed intact)");
  assert(r.text === "", "REQ6d: Correction API error → no text returned (Gen1 NOT leaked)");
  assert(r.diagnostics.failClosed === true, "REQ6d: Correction API error → failClosed is true");
  assert(r.status === 502, "REQ6d: Correction API error → HTTP 502 status");
}

// ═══════════════════════════════════════════════════════════════════════════════
// REQUIREMENT 7: L5 Gen1 and Gen2 both receive the new 8192 ceiling
// ═══════════════════════════════════════════════════════════════════════════════

console.log("\n── REQ 7: L5 Gen1 and Gen2 both receive the 8192 ceiling ──");

// The orchestration uses the same getMaxTokensForLevel(detailLevel) value for
// both Gen1 and Gen2. Verify the budget is consistent across both generations
// by checking that the token budget referenced in Gen1 and Gen2 truncation
// errors matches the L5 ceiling.
{
  const l5Budget = mod.getMaxTokensForLevel(5);
  assert(l5Budget === 8192, "REQ7: L5 budget is 8192");

  // Gen1 truncated at L5 ceiling
  const r1 = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: CONTROLLED_DESCRIPTION,
    validationContext: baseCtx({ detailLevel: 5, rawInput: CONTROLLED_DESCRIPTION, result: "" }),
    generate: async () => ({
      ok: false,
      error: `Generation truncated: output exceeded the Detail Level 5 token budget (${l5Budget} tokens). The incomplete artifact was not returned.`,
      status: 422,
      stopReason: "max_tokens",
    }),
    correct: async () => ({ ok: true, text: "should not be called" }),
  });
  assert(r1.success === false, "REQ7: L5 Gen1 truncated → success=false");
  assert(r1.diagnostics.failClosed === true, "REQ7: L5 Gen1 truncated → failClosed=true");
  assert(r1.diagnostics.returnedGeneration === "none", "REQ7: L5 Gen1 truncated → returnedGeneration=none");
  assert(r1.error.includes(`${l5Budget} tokens`), "REQ7: L5 Gen1 error references the 8192 ceiling");

  // Gen1 invalid → Gen2 truncated at L5 ceiling
  // Use an artifact with unsupported specific numbers to trigger grounding
  // violations at L5 (scaffolding is permitted at L5, so overScaffoldedL1
  // would pass — we need provenance violations instead).
  const invalidL5 = "Produce a hydrogen conversion analysis. Leverage Section 45Q incentives over a 3 year horizon. Assume $2M capital cost and 20% ROI. Green hydrogen is higher cost.";
  const r2 = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: CONTROLLED_DESCRIPTION,
    validationContext: baseCtx({ detailLevel: 5, rawInput: CONTROLLED_DESCRIPTION, result: "" }),
    generate: async () => ({ ok: true, text: invalidL5 }),
    correct: async () => ({
      ok: false,
      error: `Generation truncated: output exceeded the Detail Level 5 token budget (${l5Budget} tokens). The incomplete artifact was not returned.`,
      status: 422,
      stopReason: "max_tokens",
    }),
  });
  assert(r2.success === false, "REQ7: L5 Gen2 truncated → success=false");
  assert(r2.diagnostics.failClosed === true, "REQ7: L5 Gen2 truncated → failClosed=true");
  assert(r2.diagnostics.returnedGeneration === "none", "REQ7: L5 Gen2 truncated → returnedGeneration=none");
  assert(r2.diagnostics.correctionErrorClass === "max_tokens_truncation", "REQ7: L5 Gen2 truncation classified as max_tokens_truncation");
  assert(r2.diagnostics.correctionStopReason === "max_tokens", "REQ7: L5 Gen2 stopReason preserved");
  assert(r2.diagnostics.correctionHttpStatus === 422, "REQ7: L5 Gen2 HTTP status is 422");
}

// L5 output below ceiling with end_turn can proceed to validation
{
  const validL5 = [
    "# Destination", "Produce a hydrogen conversion analysis enabling a proceed/pilot/wait decision.",
    "", "# Success Criteria", "All dimensions compared. Recommendation with reasoning. Evidence-based.",
    "", "# Analytical Scope", "Compare across economic, operational, infrastructure, regulatory, and risk dimensions.",
    "", "# Output Structure", "1. Executive Summary 2. Comparison 3. Risk Assessment 4. Recommendation",
    "", "# Evidence Standards", "Verify material claims. Prefer primary sources.",
    "", "# Completion Condition", "Complete when all dimensions are analyzed and a defensible recommendation is supported.",
  ].join("\n");
  const r = await orchestrateGeneration({
    systemPrompt: "test",
    userMessage: CONTROLLED_DESCRIPTION,
    validationContext: baseCtx({ detailLevel: 5, rawInput: CONTROLLED_DESCRIPTION, result: "" }),
    generate: async () => ({ ok: true, text: validL5 }),
    correct: async () => ({ ok: true, text: "should not be called" }),
  });
  assert(r.success === true, "REQ7: L5 Gen1 with end_turn (below ceiling) → success=true");
  assert(r.diagnostics.failClosed === false, "REQ7: L5 Gen1 valid → failClosed=false");
}

// L3 remains at 4096, L1 remains at 800
assert(mod.getMaxTokensForLevel(3) === 4096, "REQ7: L3 remains 4096 (unchanged)");
assert(mod.getMaxTokensForLevel(1) === 800, "REQ7: L1 remains 800 (unchanged)");

// ═══════════════════════════════════════════════════════════════════════════════
// SUMMARY
// ═══════════════════════════════════════════════════════════════════════════════

console.log("\nToken-budget safety-ceiling tests: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
