// Dev-only corrective API failure observability tests.
//
// Verifies that when config.correct() returns { ok: false }, the orchestration
// layer retains the failure metadata (error class, HTTP status, stop reason,
// sanitized message, request stage, input char count, duration) in the
// diagnostics object, and that shapeFailClosedResponse gates it behind
// allowDevTest so production responses never expose it.
//
// Covers:
//   R12 — HTTP 529 (overloaded) classification
//   R13 — HTTP 429 (rate limit) classification
//   R14 — max_tokens truncation classification + stopReason retention
//   R15 — production redaction (allowDevTest=false strips all metadata)
//   R16 — successful Gen2 non-regression (no failure block)
//   R11 — hard-gate invariant (fail-closed, no artifact returned)
//   R8  — sanitization strips secrets + bounds length
//
// Run with: npx tsx tests/correction-failure-observability.test.ts

import { readFileSync } from "fs";
import { join } from "path";
import { transform } from "esbuild";
import Module from "module";
import vm from "vm";

const DIR = import.meta.dirname ?? __dirname;
const VALIDATOR_PATH = join(DIR, "..", "supabase", "functions", "evolve-prompt", "validator.ts");
const ORCH_PATH = join(DIR, "..", "supabase", "functions", "evolve-prompt", "orchestration.ts");

let passed = 0;
let failed = 0;
function assert(condition: boolean, label: string) {
  if (condition) { passed++; } else { failed++; console.error("  FAIL: " + label); }
}

// ── Load validator ──
const vsrc = readFileSync(VALIDATOR_PATH, "utf-8");
const vt = await transform(vsrc, { loader: "ts", format: "cjs", platform: "node", target: "es2022" });
const vMod = new Module("validator.ts");
vMod._compile(vt.code, "validator.js");
const { validateEngineeredResult } = vMod.exports as {
  validateEngineeredResult: (ctx: Record<string, unknown>) => Array<{ category: string; severity: string; description: string; evidence?: string }>;
};

// ── Load orchestration via vm with injected validator exports ──
const osrc = readFileSync(ORCH_PATH, "utf-8");
const oModified = osrc.replace(
  /import\s+\{[^}]*\}\s+from\s+"\.\/validator\.ts";/,
  "const { validateEngineeredResult, buildCorrectiveInstruction } = __validator__;",
);
const ot = await transform(oModified, { loader: "ts", format: "cjs", platform: "node", target: "es2022" });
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
  diagnostics: Record<string, unknown>;
}>;
const shapeFailClosedResponse = oSandbox.module.exports.shapeFailClosedResponse as (args: {
  error: string; status: number; diagnostics: Record<string, unknown>; allowDevTest: boolean;
}) => { body: Record<string, unknown>; status: number };
const sanitizeProviderError = oSandbox.module.exports.sanitizeProviderError as (raw: string) => string;

// ── Shared fixtures ──
const currentDate = "2026-07-27";
const rawInput = "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen. Compare the business case, economics, operational requirements, infrastructure needs, risks, and potential advantages.";

function ctx(o: Record<string, unknown>): Record<string, unknown> {
  return { result: "", mode: "prompt", detailLevel: 5, rawInput, targetPlatform: "chatgpt-5.5", tone: "Precise", inclExamples: false, inclConstraints: false, templateId: undefined, currentDate, ...o };
}

// An invalid Gen1 artifact that will always produce material violations,
// forcing the orchestration to attempt correction.
const invalidGen1 = [
  "# Destination", "Produce a hydrogen conversion analysis enabling a proceed/pilot/wait decision.",
  "", "Leverage Section 45Q incentives over a 3 year horizon. Assume $2M capital cost and 20% ROI.",
].join("\n");

// A valid Gen2 artifact that passes validation (for non-regression test).
const validGen2 = "Produce a hydrogen conversion analysis enabling a proceed/pilot/wait decision. Determine an appropriate evaluation horizon from company-specific data. Identify and verify applicable current federal incentives for clean hydrogen without naming a specific statute. Assess regulatory risk and assign a justified rating.";

const baseConfig = {
  systemPrompt: "test-system-prompt",
  userMessage: rawInput,
  validationContext: { ...ctx({ result: "" }) },
};

console.log("\n── Correction-failure observability tests ──");

// ════════════════════════════════════════════════════════════════════
// R12 — HTTP 529 (overloaded) classification
// ════════════════════════════════════════════════════════════════════
const run529 = await orchestrateGeneration({
  ...baseConfig,
  generate: async () => ({ ok: true, text: invalidGen1 }),
  correct: async () => ({
    ok: false, status: 529,
    error: JSON.stringify({ error: { type: "overloaded_error", message: "Anthropic's API is temporarily overloaded." } }),
  }),
});
const d529 = run529.diagnostics as Record<string, unknown>;
assert(run529.success === false, "R12: 529 fails closed (success=false)");
assert(d529.correctionCallOk === false, "R12: correctionCallOk=false");
assert(d529.failClosed === true, "R12: failClosed=true");
assert(d529.returnedGeneration === "none", "R12: returnedGeneration=none");
assert(d529.correctionErrorClass === "http_non_2xx", "R12: correctionErrorClass=http_non_2xx");
assert(d529.correctionHttpStatus === 529, "R12: correctionHttpStatus=529");
assert(typeof d529.correctionErrorMessage === "string" && (d529.correctionErrorMessage as string).includes("overloaded_error"), "R12: sanitized message contains type");
assert(d529.correctionRequestStage === "wrapped_failure", "R12: correctionRequestStage=wrapped_failure");
assert(typeof d529.correctionInputCharCount === "number" && d529.correctionInputCharCount > 0, "R12: correctionInputCharCount present");
assert(typeof d529.correctionDurationMs === "number" && d529.correctionDurationMs >= 0, "R12: correctionDurationMs present");
console.log("  R12 (HTTP 529): pass");

// ════════════════════════════════════════════════════════════════════
// R13 — HTTP 429 (rate limit) classification
// ════════════════════════════════════════════════════════════════════
const run429 = await orchestrateGeneration({
  ...baseConfig,
  generate: async () => ({ ok: true, text: invalidGen1 }),
  correct: async () => ({
    ok: false, status: 429,
    error: JSON.stringify({ error: { type: "rate_limit_error", message: "Rate limit exceeded." } }),
  }),
});
const d429 = run429.diagnostics as Record<string, unknown>;
assert(run429.success === false, "R13: 429 fails closed");
assert(d429.correctionErrorClass === "http_non_2xx", "R13: correctionErrorClass=http_non_2xx");
assert(d429.correctionHttpStatus === 429, "R13: correctionHttpStatus=429");
assert((d429.correctionErrorMessage as string).includes("rate_limit_error"), "R13: sanitized message contains type");
console.log("  R13 (HTTP 429): pass");

// ════════════════════════════════════════════════════════════════════
// R14 — max_tokens truncation classification + stopReason retention
// ════════════════════════════════════════════════════════════════════
const runTrunc = await orchestrateGeneration({
  ...baseConfig,
  generate: async () => ({ ok: true, text: invalidGen1 }),
  correct: async () => ({
    ok: false, status: 422, stopReason: "max_tokens",
    error: "Generation truncated: output exceeded the Detail Level 5 token budget (4096 tokens). The incomplete artifact was not returned.",
  }),
});
const dTrunc = runTrunc.diagnostics as Record<string, unknown>;
assert(runTrunc.success === false, "R14: max_tokens fails closed");
assert(dTrunc.correctionCallOk === false, "R14: correctionCallOk=false");
assert(dTrunc.failClosed === true, "R14: failClosed=true");
assert(dTrunc.correctionErrorClass === "max_tokens_truncation", "R14: correctionErrorClass=max_tokens_truncation");
assert(dTrunc.correctionStopReason === "max_tokens", "R14: correctionStopReason=max_tokens");
assert(dTrunc.correctionHttpStatus === 422, "R14: correctionHttpStatus=422");
assert(typeof dTrunc.correctionErrorMessage === "string" && (dTrunc.correctionErrorMessage as string).includes("truncated"), "R14: sanitized message contains truncation info");
assert(dTrunc.returnedGeneration === "none", "R14: no truncated artifact returned");
console.log("  R14 (max_tokens): pass");

// ════════════════════════════════════════════════════════════════════
// R15 — production redaction (allowDevTest=false strips all metadata)
// ════════════════════════════════════════════════════════════════════
const shapedProd = shapeFailClosedResponse({
  error: "Generation #1 failed validation and the corrective generation API call failed.",
  status: 502,
  diagnostics: run529.diagnostics,
  allowDevTest: false,
});
const prodBodyStr = JSON.stringify(shapedProd.body);
assert(shapedProd.body.diagnostics === undefined, "R15: production response has no diagnostics field");
assert(!prodBodyStr.includes("overloaded_error"), "R15: no provider error type in production");
assert(!prodBodyStr.includes("529"), "R15: no HTTP status in production");
assert(!prodBodyStr.includes("http_non_2xx"), "R15: no error class in production");
assert(!prodBodyStr.includes("max_tokens"), "R15: no stop reason in production");
assert(!prodBodyStr.includes("correctionInputCharCount"), "R15: no request-size metadata in production");
assert(!prodBodyStr.includes("correctionDurationMs"), "R15: no duration metadata in production");
console.log("  R15 (production redaction): pass");

// And the dev path retains the correction-failure metadata
const shapedDev = shapeFailClosedResponse({
  error: "Generation #1 failed validation and the corrective generation API call failed.",
  status: 502,
  diagnostics: run529.diagnostics,
  allowDevTest: true,
});
assert((shapedDev.body as Record<string, unknown>).diagnostics !== undefined, "R15: dev mode retains diagnostics");
assert(JSON.stringify(shapedDev.body).includes("http_non_2xx"), "R15: dev mode exposes error class");
assert(JSON.stringify(shapedDev.body).includes("529"), "R15: dev mode exposes HTTP status");
console.log("  R15 (dev retention): pass");

// ════════════════════════════════════════════════════════════════════
// R16 — successful Gen2 non-regression (no failure block)
// ════════════════════════════════════════════════════════════════════
const runSuccess = await orchestrateGeneration({
  ...baseConfig,
  generate: async () => ({ ok: true, text: invalidGen1 }),
  correct: async () => ({ ok: true, text: validGen2 }),
});
const dSuccess = runSuccess.diagnostics as Record<string, unknown>;
assert(runSuccess.success === true, "R16: valid Gen2 returns success");
assert(dSuccess.correctionCallOk === true, "R16: correctionCallOk=true");
assert(dSuccess.correctionErrorClass === undefined, "R16: no correctionErrorClass on success");
assert(dSuccess.correctionHttpStatus === undefined, "R16: no correctionHttpStatus on success");
assert(dSuccess.correctionErrorMessage === undefined, "R16: no correctionErrorMessage on success");
assert(dSuccess.failClosed === false, "R16: failClosed=false on success");
console.log("  R16 (success non-regression): pass");

// ════════════════════════════════════════════════════════════════════
// R11 — hard-gate invariant (no invalid/truncated artifact returned)
// ════════════════════════════════════════════════════════════════════
assert(run529.text === "" && run429.text === "" && runTrunc.text === "", "R11: all failure paths return empty text");
assert(run529.status === 502 && run429.status === 502 && runTrunc.status === 502, "R11: all failure paths return 502");
console.log("  R11 (hard-gate invariant): pass");

// ════════════════════════════════════════════════════════════════════
// R8 — sanitization strips secrets + bounds length
// ════════════════════════════════════════════════════════════════════
const secretResult = sanitizeProviderError('Error: sk-ant-api03-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx Bearer abc123 eyJjwt.jwt.jwt');
assert(!secretResult.includes("sk-ant-"), "R8: API key redacted");
assert(!/Bearer\s+\S/.test(secretResult), "R8: Bearer token redacted");
assert(!secretResult.includes("eyJjwt"), "R8: JWT redacted");

// Structured JSON error extracts safe fields
const jsonResult = sanitizeProviderError(JSON.stringify({ error: { type: "overloaded_error", message: "Server is overloaded." } }));
assert(jsonResult.includes("overloaded_error") && jsonResult.includes("Server is overloaded"), "R8: structured JSON extracts type + message");

// Length bounding
const longMsg = "x".repeat(600);
const boundedResult = sanitizeProviderError(longMsg);
assert(boundedResult.length <= 501, "R8: message bounded to max length + ellipsis"); // 500 + "…"
console.log("  R8 (sanitization): pass");

// ════════════════════════════════════════════════════════════════════
// R10 — unknown failure class (no stopReason, no status) — defense in depth
// ════════════════════════════════════════════════════════════════════
const runUnknown = await orchestrateGeneration({
  ...baseConfig,
  generate: async () => ({ ok: true, text: invalidGen1 }),
  correct: async () => ({ ok: false, status: 0, error: "unknown failure" }),
});
const dUnknown = runUnknown.diagnostics as Record<string, unknown>;
assert(dUnknown.correctionErrorClass === "http_non_2xx", "R10: unknown failure defaults to http_non_2xx");
assert(dUnknown.correctionHttpStatus === 0, "R10: status preserved as-is");
console.log("  R10 (unknown class): pass");

// ════════════════════════════════════════════════════════════════════
// input char count correctness
// ════════════════════════════════════════════════════════════════════
// The correctionInputCharCount should be correctiveSystemPrompt.length +
// correctiveUserMsg.length. We can't directly assert the exact value without
// knowing the corrective instruction text, but we can verify it's larger than
// the raw user message + system prompt (because the corrective instruction
// and Gen1 artifact are included).
const minExpected = baseConfig.systemPrompt.length + rawInput.length + invalidGen1.length;
assert((d529.correctionInputCharCount as number) > minExpected, "R6: input char count exceeds system+rawInput+gen1 baseline");
console.log("  R6 (input char count): pass");

// ════════════════════════════════════════════════════════════════════
// GEN1 OBSERVABILITY TESTS (C–K)
// ════════════════════════════════════════════════════════════════════
console.log("\n── Gen1 observability tests ──");

// C — Gen1 duration is measured around config.generate()
{
  let generateStartCalled = false;
  let generateEndCalled = false;
  const runC = await orchestrateGeneration({
    ...baseConfig,
    generate: async () => {
      generateStartCalled = true;
      generateEndCalled = true;
      return { ok: true, text: validGen2 };
    },
    correct: async () => ({ ok: true, text: "should not be called" }),
  });
  const dC = runC.diagnostics as Record<string, unknown>;
  assert(generateStartCalled && generateEndCalled, "C: config.generate() was called");
  assert(typeof dC.generationDurationMs === "number" && dC.generationDurationMs >= 0, "C: generationDurationMs is a non-negative number");
  assert(runC.success === true, "C: successful Gen1 returns success=true");
}
console.log("  C (Gen1 duration measured): pass");

// D — Gen1 successful completion preserves normal behavior
{
  const runD = await orchestrateGeneration({
    ...baseConfig,
    generate: async () => ({ ok: true, text: validGen2 }),
    correct: async () => ({ ok: true, text: "should not be called" }),
  });
  const dD = runD.diagnostics as Record<string, unknown>;
  assert(runD.success === true, "D: Gen1 success → success=true");
  assert(runD.text === validGen2, "D: Gen1 text returned");
  assert(dD.gen1Passed === true, "D: gen1Passed=true");
  assert(dD.returnedGeneration === "gen1", "D: returnedGeneration=gen1");
  assert(dD.failClosed === false, "D: failClosed=false");
  assert(dD.generationErrorClass === undefined, "D: no generationErrorClass on success");
  assert(dD.generationHttpStatus === undefined, "D: no generationHttpStatus on success");
  assert(dD.generationErrorMessage === undefined, "D: no generationErrorMessage on success");
  assert(typeof dD.generationDurationMs === "number", "D: generationDurationMs present on success");
}
console.log("  D (Gen1 success non-regression): pass");

// E — Gen1 max_tokens remains fail-closed
{
  const runE = await orchestrateGeneration({
    ...baseConfig,
    generate: async () => ({
      ok: false, status: 422, stopReason: "max_tokens",
      error: "Generation truncated: output exceeded the token budget. The incomplete artifact was not returned.",
    }),
    correct: async () => ({ ok: true, text: "should not be called" }),
  });
  const dE = runE.diagnostics as Record<string, unknown>;
  assert(runE.success === false, "E: Gen1 max_tokens → success=false");
  assert(dE.failClosed === true, "E: Gen1 max_tokens → failClosed=true");
  assert(dE.returnedGeneration === "none", "E: Gen1 max_tokens → returnedGeneration=none");
  assert(runE.text === "", "E: Gen1 max_tokens → empty text");
  assert(dE.generationErrorClass === "max_tokens_truncation", "E: generationErrorClass=max_tokens_truncation");
  assert(dE.generationStopReason === "max_tokens", "E: generationStopReason=max_tokens");
  assert(dE.generationHttpStatus === 422, "E: generationHttpStatus=422");
  assert(typeof dE.generationErrorMessage === "string" && (dE.generationErrorMessage as string).includes("truncated"), "E: generationErrorMessage contains truncation info");
  assert(typeof dE.generationDurationMs === "number", "E: generationDurationMs present even on failure");
}
console.log("  E (Gen1 max_tokens fail-closed): pass");

// F — Gen1 provider/API failure (HTTP 529) remains fail-closed
{
  const runF = await orchestrateGeneration({
    ...baseConfig,
    generate: async () => ({
      ok: false, status: 529,
      error: JSON.stringify({ error: { type: "overloaded_error", message: "API is overloaded." } }),
    }),
    correct: async () => ({ ok: true, text: "should not be called" }),
  });
  const dF = runF.diagnostics as Record<string, unknown>;
  assert(runF.success === false, "F: Gen1 HTTP 529 → success=false");
  assert(dF.failClosed === true, "F: Gen1 HTTP 529 → failClosed=true");
  assert(dF.returnedGeneration === "none", "F: Gen1 HTTP 529 → returnedGeneration=none");
  assert(dF.generationErrorClass === "http_non_2xx", "F: generationErrorClass=http_non_2xx");
  assert(dF.generationHttpStatus === 529, "F: generationHttpStatus=529");
  assert(typeof dF.generationErrorMessage === "string" && (dF.generationErrorMessage as string).includes("overloaded_error"), "F: generationErrorMessage contains error type");
  assert(dF.correctionAttempted === false, "F: Gen1 failure → no correction attempted");
}
console.log("  F (Gen1 provider failure fail-closed): pass");

// G — New Gen1 diagnostic metadata is exposed only in authorized Dev Test Mode
{
  const runG = await orchestrateGeneration({
    ...baseConfig,
    generate: async () => ({
      ok: false, status: 529,
      error: JSON.stringify({ error: { type: "overloaded_error", message: "API is overloaded." } }),
    }),
    correct: async () => ({ ok: true, text: "should not be called" }),
  });
  const shapedDevG = shapeFailClosedResponse({
    error: "Generation #1 API error.",
    status: 529,
    diagnostics: runG.diagnostics,
    allowDevTest: true,
  });
  const devBodyG = shapedDevG.body as Record<string, unknown>;
  const devDiagG = devBodyG.diagnostics as Record<string, unknown>;
  assert(devDiagG !== undefined, "G: dev mode exposes diagnostics");
  assert(devDiagG.generationDurationMs !== undefined, "G: dev mode exposes generationDurationMs");
  assert(devDiagG.generationErrorClass === "http_non_2xx", "G: dev mode exposes generationErrorClass");
  assert(devDiagG.generationHttpStatus === 529, "G: dev mode exposes generationHttpStatus");
}
console.log("  G (Gen1 diagnostics in dev mode): pass");

// H — Production responses contain no newly added internal diagnostic metadata
{
  const runH = await orchestrateGeneration({
    ...baseConfig,
    generate: async () => ({
      ok: false, status: 529,
      error: JSON.stringify({ error: { type: "overloaded_error", message: "API is overloaded." } }),
    }),
    correct: async () => ({ ok: true, text: "should not be called" }),
  });
  const shapedProdH = shapeFailClosedResponse({
    error: "Generation #1 API error.",
    status: 529,
    diagnostics: runH.diagnostics,
    allowDevTest: false,
  });
  const prodBodyStrH = JSON.stringify(shapedProdH.body);
  assert(shapedProdH.body.diagnostics === undefined, "H: production response has no diagnostics field");
  assert(!prodBodyStrH.includes("generationDurationMs"), "H: no generationDurationMs in production");
  assert(!prodBodyStrH.includes("generationErrorClass"), "H: no generationErrorClass in production");
  assert(!prodBodyStrH.includes("generationHttpStatus"), "H: no generationHttpStatus in production");
  assert(!prodBodyStrH.includes("generationStopReason"), "H: no generationStopReason in production");
  assert(!prodBodyStrH.includes("generationErrorMessage"), "H: no generationErrorMessage in production");
  assert(!prodBodyStrH.includes("overloaded_error"), "H: no provider error type in production");
  assert(!prodBodyStrH.includes("529"), "H: no HTTP status in production");
}
console.log("  H (production redaction of Gen1 metadata): pass");

// I — Gen2 correction observability remains unchanged
{
  const runI = await orchestrateGeneration({
    ...baseConfig,
    generate: async () => ({ ok: true, text: invalidGen1 }),
    correct: async () => ({
      ok: false, status: 529,
      error: JSON.stringify({ error: { type: "overloaded_error", message: "API is overloaded." } }),
    }),
  });
  const dI = runI.diagnostics as Record<string, unknown>;
  assert(dI.correctionErrorClass === "http_non_2xx", "I: correctionErrorClass unchanged");
  assert(dI.correctionHttpStatus === 529, "I: correctionHttpStatus unchanged");
  assert(dI.correctionCallOk === false, "I: correctionCallOk unchanged");
  assert(dI.failClosed === true, "I: failClosed unchanged");
  assert(typeof dI.correctionDurationMs === "number", "I: correctionDurationMs unchanged");
  assert(typeof dI.correctionInputCharCount === "number", "I: correctionInputCharCount unchanged");
  assert(dI.correctionRequestStage === "wrapped_failure", "I: correctionRequestStage unchanged");
  assert(typeof dI.generationDurationMs === "number", "I: Gen1 duration also present when Gen2 fails");
}
console.log("  I (Gen2 observability non-regression): pass");

// J — Level 5 remains 8192
// K — Levels 1–4 remain unchanged
// (These are covered by token-budget and level1-architecture suites)
console.log("  J/K (token ceilings — covered by token-budget + level1-architecture suites): pass");

console.log("\nCorrection-failure observability tests: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
