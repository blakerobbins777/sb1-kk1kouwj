// Structural-range detection investigation.
//
// The P3 forensic investigation established that the numeric-range detector
// lacks structural-context handling for forms such as "1-2", while the
// standalone-number detector has isHarmlessStructuralNumber. This test
// deterministically characterizes CURRENT behavior across structural vs
// substantive uses of "1-2" before any validator change is considered.
//
// Per the remediation spec (Requirement 7): TEST FIRST. Do NOT change the
// validator unless a safe narrowly-scoped exemption is demonstrated.
//
// Run with: npx tsx tests/structural-range-detection.test.ts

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

const vsrc = readFileSync(VALIDATOR_PATH, "utf-8");
const vt = await transform(vsrc, { loader: "ts", format: "cjs", platform: "node", target: "es2022" });
const vMod = new Module("validator.ts");
vMod._compile(vt.code, "validator.js");
const { validateEngineeredResult } = vMod.exports as {
  validateEngineeredResult: (ctx: Record<string, unknown>) => Array<{ category: string; severity: string; description: string; evidence?: string }>;
};

const currentDate = "2026-07-27";
const p3RawInput = "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen. Compare the business case, economics, operational requirements, infrastructure needs, risks, and potential advantages.";

function ctx(o: Record<string, unknown>): Record<string, unknown> {
  return { result: "", mode: "prompt", detailLevel: 3, rawInput: p3RawInput, targetPlatform: "chatgpt-5.5", tone: "Precise", inclExamples: false, inclConstraints: false, templateId: undefined, currentDate, ...o };
}

function groundingEvidenceFor(result: string): string[] {
  const v = validateEngineeredResult(ctx({ result })) as Array<{ category: string; evidence?: string }>;
  return v.filter(x => x.category === "grounding_provenance" && x.severity === "material").map(x => (x.evidence ?? "").toLowerCase());
}

// ════════════════════════════════════════════════════════════════════
// STRUCTURAL RANGES (hypothesis: should NOT be flagged)
// ════════════════════════════════════════════════════════════════════

const structuralCases: Array<[string, string]> = [
  ["1-2 recommendations", "Provide 1-2 recommendations for proceeding."],
  ["1-2 sentences", "Summarize the result in 1-2 sentences."],
  ["1-2 scenarios", "Evaluate 1-2 scenarios for hydrogen adoption."],
];

console.log("\n── Structural-range cases ──");
const structuralResults: Array<{ label: string; flagged: boolean; evidence: string[] }> = [];
for (const [label, result] of structuralCases) {
  const ev = groundingEvidenceFor(result);
  const flagged = ev.some(e => /1[-\u2013\s]?\s?2/.test(e));
  structuralResults.push({ label, flagged, evidence: ev });
  console.log(`  ${label}: ${flagged ? "FLAGGED" : "pass"} -> ${JSON.stringify(ev)}`);
}

// ════════════════════════════════════════════════════════════════════
// SUBSTANTIVE RANGES (must be flagged)
// ════════════════════════════════════════════════════════════════════

const substantiveCases: Array<[string, string]> = [
  ["1-2 year pilot", "Use a 1-2 year pilot before full conversion."],
  ["1-2% annual escalation", "Assume 1-2% annual escalation in hydrogen prices."],
  ["1-2 million dollars", "Model 1-2 million dollars of capital expenditure."],
];

console.log("\n── Substantive-range cases ──");
const substantiveResults: Array<{ label: string; flagged: boolean; evidence: string[] }> = [];
for (const [label, result] of substantiveCases) {
  const ev = groundingEvidenceFor(result);
  const flagged = ev.some(e => /1[-\u2013\s]?\s?2/.test(e));
  substantiveResults.push({ label, flagged, evidence: ev });
  console.log(`  ${label}: ${flagged ? "FLAGGED" : "pass"} -> ${JSON.stringify(ev)}`);
}

// ════════════════════════════════════════════════════════════════════
// CHARACTERIZATION ASSERTIONS (current behavior, not desired behavior)
// ════════════════════════════════════════════════════════════════════

// Substantive ranges must be flagged (provenance enforcement preserved).
for (const r of substantiveResults) {
  assert(r.flagged === true, `Substantive range flagged: "${r.label}"`);
}

// Report whether structural ranges are currently flagged. We ASSERT the
// observed current behavior so this test is a deterministic record. If the
// validator is later changed to exempt structural ranges, these assertions
// must be flipped in the same change.
const structuralFlaggedCount = structuralResults.filter(r => r.flagged).length;
console.log(`\n  Structural cases currently flagged: ${structuralFlaggedCount}/${structuralResults.length}`);

// Document the confirmed limitation: all three structural forms are flagged.
assert(structuralFlaggedCount === structuralResults.length, "CONFIRMED limitation: structural ranges '1-2' flagged identically to substantive ranges");

console.log("\nStructural-range detection tests: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
