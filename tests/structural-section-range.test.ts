// Structural section-range false-positive validator remediation tests.
//
// Verifies the narrow document-structural-range exemption for grounding_provenance:
// explicit references to numbered output structure (Sections/Parts/Steps 1–N)
// are NOT flagged as unsupported numeric provenance, while substantive ranges
// (durations, percentages, money, output counts) remain enforceable.
//
// Run with: npx tsx tests/structural-section-range.test.ts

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
  return { result: "", mode: "prompt", detailLevel: 5, rawInput: p3RawInput, targetPlatform: "chatgpt-5.5", tone: "Precise", inclExamples: false, inclConstraints: false, templateId: undefined, currentDate, ...o };
}

function groundingEvidenceFor(result: string): string[] {
  const v = validateEngineeredResult(ctx({ result })) as Array<{ category: string; evidence?: string }>;
  return v.filter(x => x.category === "grounding_provenance" && x.severity === "material").map(x => (x.evidence ?? ""));
}

function domainFactEvidenceFor(result: string): string[] {
  const v = validateEngineeredResult(ctx({ result })) as Array<{ category: string; evidence?: string }>;
  return v.filter(x => x.category === "domain_fact_insertion" && x.severity === "material").map(x => (x.evidence ?? ""));
}

function rangeFlagged(result: string, rangeNeedle: RegExp): boolean {
  return groundingEvidenceFor(result).some(e => rangeNeedle.test(e));
}

function domainFactFlagged(result: string, needle: RegExp): boolean {
  return domainFactEvidenceFor(result).some(e => needle.test(e));
}

const DASH_1_12 = /1[-\u2013]?\s?12/;
const DASH_1_5 = /1[-\u2013]?\s?5/;
const DASH_1_4 = /1[-\u2013]?\s?4/;
const SEC_45Q = /section\s*45q/i;
const SEC_48 = /section\s*48/i;

console.log("\n── Structural section-range remediation tests ──");

// ════════════════════════════════════════════════════════════════════
// PASS fixtures — document-structural references (must NOT be flagged)
// ════════════════════════════════════════════════════════════════════
const passFixtures: Array<[string, string, RegExp]> = [
  ["Sections 1–12", "Sections 1–12 describe the required analysis.", DASH_1_12],
  ["sections 1-12", "Organize the output into sections 1-12.", DASH_1_12],
  ["Sections 1 to 12", "Review Sections 1 to 12 before proceeding.", DASH_1_12],
  ["**Sections 1–12**", "**Sections 1–12** organize the decision dimensions.", DASH_1_12],
  ["Review Sections 1–12.", "Review Sections 1–12.", DASH_1_12],
  ["Organize into Sections 1–12", "Organize the output into Sections 1–12.", DASH_1_12],
  ["Parts 1–5", "Parts 1–5 structure the report.", DASH_1_5],
  ["Steps 1–4", "Follow Steps 1–4 to complete the analysis.", DASH_1_4],
  // Authenticated live fixture (Requirement 7)
  ["Live Gen2 fixture", "2. **Sections 1–12** (as outlined above) — Organized analysis by decision dimension.", DASH_1_12],
];

console.log("\n  PASS fixtures (structural — must NOT be flagged):");
for (const [label, fixture, needle] of passFixtures) {
  const flagged = rangeFlagged(fixture, needle);
  assert(!flagged, `PASS: "${label}" not flagged`);
  console.log(`    ${label}: ${flagged ? "FAIL(flagged)" : "pass"}`);
}

// ════════════════════════════════════════════════════════════════════
// FAIL fixtures — substantive ranges / statutes (MUST be flagged)
// ════════════════════════════════════════════════════════════════════
const failFixtures: Array<[string, string, RegExp]> = [
  ["1–12 years", "Assume a 1–12 year equipment life.", DASH_1_12],
  ["1–12 month pilot", "Use a 1–12 month pilot.", DASH_1_12],
  ["1–12% annual escalation", "Model 1–12% annual escalation.", DASH_1_12],
  ["$1–12 million", "Assume $1–12 million in capital expenditure.", DASH_1_12],
  ["1–12 million dollars", "Use 1–12 million dollars.", DASH_1_12],
  ["1–12 scenarios", "Evaluate 1–12 scenarios.", DASH_1_12],
  ["1–12 recommendations", "Provide 1–12 recommendations.", DASH_1_12],
  ["1–12 sentences", "Summarize in 1–12 sentences.", DASH_1_12],
  // Statutes are detected under domain_fact_insertion (unchanged by this
  // remediation), so they are verified via domainFactFlagged, not rangeFlagged.
];

console.log("\n  FAIL fixtures (substantive — MUST be flagged):");
for (const [label, fixture, needle] of failFixtures) {
  const flagged = rangeFlagged(fixture, needle);
  assert(flagged, `FAIL: "${label}" flagged`);
  console.log(`    ${label}: ${flagged ? "pass(flagged)" : "FAIL(not flagged)"}`);
}

console.log("\n  Statute fixtures (domain_fact_insertion — MUST remain flagged):");
assert(domainFactFlagged("Apply Section 45Q.", SEC_45Q), "FAIL: 'Section 45Q' still flagged as domain_fact_insertion");
assert(domainFactFlagged("Apply Section 48.", SEC_48), "FAIL: 'Section 48' still flagged as domain_fact_insertion");
console.log("    Section 45Q: pass(flagged)");
console.log("    Section 48: pass(flagged)");

// ════════════════════════════════════════════════════════════════════
// Contextual classifier disambiguation (Requirement 3)
// ════════════════════════════════════════════════════════════════════
assert(rangeFlagged("Sections 1–12 describe the required analysis.", DASH_1_12) === false, "Contextual: '1–12' PASSES in 'Sections 1–12 describe...'");
assert(rangeFlagged("Evaluate a 1–12 year equipment horizon.", DASH_1_12) === true, "Contextual: '1–12' FAILS in '1–12 year equipment horizon'");

// Bare "1–12" with no structural noun must remain enforceable
assert(rangeFlagged("Consider 1–12 carefully.", DASH_1_12) === true, "Bare '1–12' with no structural noun remains flagged");

console.log("\nStructural section-range tests: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
