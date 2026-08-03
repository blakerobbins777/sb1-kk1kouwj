// P3 Provenance / Domain-Fact Validator Remediation regression tests.
//
// Tests the five confirmed validator gaps after remediation:
//   1. Space-separated durations
//   2. Natural-language "to" ranges
//   3. Comparative/directional domain assertions
//   4. Pre-populated qualitative risk ratings
//   5. Instruction-vs-assertion distinction
//
// Run with: npx tsx tests/p3-remediation.test.ts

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
function expectFail(v: Array<{ severity: string; category: string; evidence?: string }>, label: string) {
  const m = v.filter(x => x.severity === "material").length;
  assert(m > 0, label + " -- expected FAIL, got 0 material violations");
}
function expectPass(v: Array<{ severity: string; category: string; evidence?: string }>, label: string) {
  const m = v.filter(x => x.severity === "material").length;
  assert(m === 0, label + " -- expected PASS, got " + m + ": " + v.map(x => x.category + "(" + (x.evidence ?? "") + ")").join(", "));
}
function hasCategory(v: Array<{ category: string }>, cat: string): boolean {
  return v.some(x => x.category === cat);
}
function hasEvidenceContaining(v: Array<{ evidence?: string }>, frag: string): boolean {
  return v.some(x => x.evidence && x.evidence.toLowerCase().includes(frag.toLowerCase()));
}

// Load validator
const vsrc = readFileSync(VALIDATOR_PATH, "utf-8");
const vt = await transform(vsrc, { loader: "ts", format: "cjs", platform: "node", target: "es2022" });
const vMod = new Module("validator.ts");
vMod._compile(vt.code, "validator.js");
const { validateEngineeredResult, buildCorrectiveInstruction } = vMod.exports as {
  validateEngineeredResult: (ctx: Record<string, unknown>) => Array<{ category: string; severity: string; description: string; evidence?: string }>;
  buildCorrectiveInstruction: (v: Array<{ category: string; severity: string; description: string }>, ctx: Record<string, unknown>) => string;
};

const currentDate = "2026-07-27";
const p3RawInput = "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen. Compare the business case, economics, operational requirements, infrastructure needs, risks, and potential advantages.";

function ctx(o: Record<string, unknown>): Record<string, unknown> {
  return { result: "", mode: "prompt", detailLevel: 3, rawInput: p3RawInput, targetPlatform: "chatgpt-5.5", tone: "Precise", inclExamples: false, inclConstraints: false, templateId: undefined, currentDate, ...o };
}

// ════════════════════════════════════════════════════════════════════
// PART I: DURATION DETECTION
// ════════════════════════════════════════════════════════════════════

console.log("\n── PART I: Duration Detection ──");

// FAIL: space-separated durations (unsupported)
expectFail(validateEngineeredResult(ctx({ result: "Use a 5 year planning horizon." })), "Duration: '5 year' unsupported");
expectFail(validateEngineeredResult(ctx({ result: "Use a five-year planning horizon." })), "Duration: 'five-year' unsupported");
expectFail(validateEngineeredResult(ctx({ result: "Reassess after 18 months." })), "Duration: '18 months' unsupported");
expectFail(validateEngineeredResult(ctx({ result: "Assume a 12 month pilot." })), "Duration: '12 month' unsupported");
expectFail(validateEngineeredResult(ctx({ result: "Review technology changes after 5 years." })), "Duration: '5 years' unsupported");

// PASS: user-supplied durations
expectPass(validateEngineeredResult(ctx({ rawInput: "Use a 5 year planning horizon.", result: "Use a 5 year planning horizon." })), "Duration: user-supplied '5 year' passes");
expectPass(validateEngineeredResult(ctx({ rawInput: "Review technology changes after 5 years.", result: "Review technology changes after 5 years." })), "Duration: user-supplied '5 years' passes");
expectPass(validateEngineeredResult(ctx({ rawInput: "Reassess after 18 months.", result: "Reassess after 18 months." })), "Duration: user-supplied '18 months' passes");

// Both hyphenated and space forms now detected
assert(hasCategory(validateEngineeredResult(ctx({ result: "Assume a 12-month pilot." })) as any, "grounding_provenance"), "Duration: hyphenated '12-month' detected");
assert(hasCategory(validateEngineeredResult(ctx({ result: "Assume a 12 month pilot." })) as any, "grounding_provenance"), "Duration: space '12 month' detected");

// ════════════════════════════════════════════════════════════════════
// PART II: NATURAL-LANGUAGE RANGE DETECTION
// ════════════════════════════════════════════════════════════════════

console.log("\n── PART II: Natural-Language Range Detection ──");

// FAIL: unsupported ranges in all connector forms
expectFail(validateEngineeredResult(ctx({ result: "typical industrial equipment horizons range from 10 to 25 years" })), "Range: '10 to 25 years' unsupported");
expectFail(validateEngineeredResult(ctx({ result: "Use a 10-25 year equipment horizon." })), "Range: '10-25 years' unsupported");
expectFail(validateEngineeredResult(ctx({ result: "Use a 10–25 year equipment horizon." })), "Range: en-dash '10–25 years' unsupported");
expectFail(validateEngineeredResult(ctx({ result: "Budget between $5M-$10M for the project." })), "Range: '$5M-$10M' unsupported");
expectFail(validateEngineeredResult(ctx({ result: "Budget between $5M to $10M for the project." })), "Range: '$5M to $10M' unsupported");
expectFail(validateEngineeredResult(ctx({ result: "Expect 10% to 20% efficiency improvement." })), "Range: '10% to 20%' unsupported");
expectFail(validateEngineeredResult(ctx({ result: "Expect 10%-20% efficiency improvement." })), "Range: '10%-20%' unsupported");

// PASS: user-supplied range
expectPass(validateEngineeredResult(ctx({ rawInput: "Use a 10 to 25 year equipment horizon.", result: "Use a 10 to 25 year equipment horizon." })), "Range: user-supplied '10 to 25 year' passes");

// ════════════════════════════════════════════════════════════════════
// PART III: DOMAIN-ASSERTION DETECTION
// ════════════════════════════════════════════════════════════════════

console.log("\n── PART III: Domain-Assertion Detection ──");

// FAIL: cost assertions
expectFail(validateEngineeredResult(ctx({ result: "Green hydrogen is higher cost." })), "Domain: 'higher cost' assertion FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Gray hydrogen is lowest cost." })), "Domain: 'lowest cost' assertion FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Hydrogen costs more than natural gas." })), "Domain: 'costs more than' assertion FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Hydrogen cost currently higher than natural gas in most locations." })), "Domain: 'higher than' assertion FAIL");

// PASS: instructional forms (determine/verify/assess)
expectPass(validateEngineeredResult(ctx({ result: "Determine and verify the current relative cost of green hydrogen." })), "Domain: instructional cost passes");
expectPass(validateEngineeredResult(ctx({ result: "Compare hydrogen production pathways and verify current costs and emissions." })), "Domain: instructional compare passes");

// FAIL: emissions assertions
expectFail(validateEngineeredResult(ctx({ result: "Blue hydrogen provides significant emissions reduction." })), "Domain: 'significant emissions reduction' FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Green hydrogen offers near-zero emissions." })), "Domain: 'near-zero emissions' FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Hydrogen is cleaner than natural gas." })), "Domain: 'cleaner than' FAIL");

// PASS: instructional emissions
expectPass(validateEngineeredResult(ctx({ result: "Determine the emissions profile of blue hydrogen under the applicable production pathway and verify material claims." })), "Domain: instructional emissions passes");

// FAIL: safety assertions
expectFail(validateEngineeredResult(ctx({ result: "Hydrogen is safe if properly managed." })), "Domain: 'safe if properly managed' FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Hydrogen is safer than natural gas." })), "Domain: 'safer than' FAIL");

// PASS: instructional safety
expectPass(validateEngineeredResult(ctx({ result: "Assess hydrogen safety risks and identify applicable controls." })), "Domain: instructional safety passes");

// FAIL: maturity/reliability/efficiency assertions
expectFail(validateEngineeredResult(ctx({ result: "Green hydrogen technology is less mature." })), "Domain: 'less mature' FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Hydrogen combustion has higher efficiency." })), "Domain: 'higher efficiency' FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Natural gas is more reliable than hydrogen." })), "Domain: 'more reliable' FAIL");
expectFail(validateEngineeredResult(ctx({ result: "This is a proven technology." })), "Domain: 'proven technology' FAIL");

// PASS: instructional maturity
expectPass(validateEngineeredResult(ctx({ result: "Assess technology maturity and verify reliability claims for hydrogen equipment." })), "Domain: instructional maturity passes");

// ════════════════════════════════════════════════════════════════════
// PART IV: INSTRUCTION-VS-ASSERTION DISTINCTION
// ════════════════════════════════════════════════════════════════════

console.log("\n── PART IV: Instruction-vs-Assertion ──");

// ASSERTION (FAIL)
expectFail(validateEngineeredResult(ctx({ result: "Green hydrogen is higher cost under current regional conditions." })), "Assertion: declarative 'is higher cost' FAIL");

// INSTRUCTION (PASS) — same semantic content but framed as determination
expectPass(validateEngineeredResult(ctx({ result: "Determine whether green hydrogen is higher cost under current regional conditions." })), "Instruction: 'determine whether' passes");
expectPass(validateEngineeredResult(ctx({ result: "Verify whether hydrogen is safe if properly managed by evaluating applicable risk controls." })), "Instruction: 'verify whether' passes");

// ════════════════════════════════════════════════════════════════════
// PART V: QUALITATIVE RATING DETECTION
// ════════════════════════════════════════════════════════════════════

console.log("\n── PART V: Qualitative Rating Detection ──");

// FAIL: pre-populated ratings
expectFail(validateEngineeredResult(ctx({ result: "Regulatory Risk: Moderate to high" })), "Rating: 'Regulatory Risk: Moderate to high' FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Operational Risk: Moderate" })), "Rating: 'Operational Risk: Moderate' FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Financial Risk: Moderate" })), "Rating: 'Financial Risk: Moderate' FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Likelihood: High" })), "Rating: 'Likelihood: High' FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Impact: Moderate" })), "Rating: 'Impact: Moderate' FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Technology maturity: High" })), "Rating: 'Technology maturity: High' FAIL");
expectFail(validateEngineeredResult(ctx({ result: "Regulatory & Incentive Risk: Moderate to high" })), "Rating: 'Regulatory & Incentive Risk: Moderate to high' FAIL");

// PASS: requested rating scales (instructional)
expectPass(validateEngineeredResult(ctx({ result: "Assess each risk as low, moderate, or high based on verified evidence." })), "Rating: requested scale passes");
expectPass(validateEngineeredResult(ctx({ result: "Assign likelihood and impact ratings and justify each rating." })), "Rating: assign+justify passes");
expectPass(validateEngineeredResult(ctx({ result: "Determine whether regulatory risk should be rated low, moderate, or high." })), "Rating: determine+scale passes");

// ════════════════════════════════════════════════════════════════════
// PART VI: AUTHENTICATED P3 REGRESSION FIXTURE
// ════════════════════════════════════════════════════════════════════

console.log("\n── PART VI: Authenticated P3 Regression Fixture ──");

// Reconstructed P3 artifact containing the exact investigated evidence items.
// The original full artifact is not available in this context, so this fixture
// assembles the 10 confirmed evidence items within a structurally valid L3 shell.
const p3Artifact = [
  "# Destination",
  "Produce a hydrogen conversion analysis enabling a proceed/pilot/wait decision.",
  "",
  "# Success Criteria",
  "All dimensions compared. Recommendation with reasoning. Evidence-based.",
  "",
  "# Analytical Scope",
  "Compare across economic, operational, infrastructure, regulatory, and risk dimensions.",
  "",
  "# Output Structure",
  "1. Executive Summary 2. Comparison 3. Risk Assessment 4. Recommendation",
  "",
  "# Evidence Standards",
  "Verify material claims. Prefer primary sources.",
  "",
  "# Completion Condition",
  "Complete when all dimensions are analyzed and a defensible recommendation is supported.",
  "",
  "## Hydrogen Production Pathways",
  "",
  "Gray hydrogen: Lowest cost but no emissions reduction without carbon capture.",
  "Blue hydrogen: Moderate cost, significant emissions reduction.",
  "Green hydrogen: Higher cost, near-zero emissions.",
  "",
  "Note that hydrogen cost currently higher than natural gas in most locations.",
  "Hydrogen is safe if properly managed.",
  "",
  "typical industrial equipment horizons range from 10 to 25 years",
  "flag any assumptions about incentive duration or technology cost improvements beyond 5 years as highly uncertain.",
  "",
  "Regulatory & Incentive Risk: Moderate to high",
  "Operational Risk: Moderate",
  "Financial Risk: Moderate",
].join("\n");

const p3Violations = validateEngineeredResult(ctx({ result: p3Artifact })) as Array<{ category: string; severity: string; evidence?: string; description: string }>;
const p3Material = p3Violations.filter(v => v.severity === "material");

console.log("  P3 material violations: " + p3Material.length);
for (const v of p3Material) {
  console.log("    [" + v.category + "] evidence=\"" + (v.evidence ?? "") + "\"");
}

// The P3 artifact MUST FAIL
expectFail(p3Violations, "P3 artifact: MUST FAIL (material violations > 0)");

// Must include grounding_provenance for "10 to 25 years" and "5 years"
assert(hasCategory(p3Material, "grounding_provenance"), "P3: grounding_provenance violation present");
assert(p3Material.some(v => v.category === "grounding_provenance" && v.evidence && /10.*25.*year/i.test(v.evidence)), "P3: '10 to 25 years' range violation");
assert(p3Material.some(v => v.category === "grounding_provenance" && v.evidence && /5\s*year/i.test(v.evidence)), "P3: '5 years' duration violation");

// Must include domain_assertion for comparative claims
assert(hasCategory(p3Material, "domain_assertion"), "P3: domain_assertion violation present");
assert(p3Material.some(v => v.category === "domain_assertion" && /lowest cost|higher cost|significant emissions|safe/i.test(v.evidence ?? "")), "P3: domain assertion evidence includes cost/emissions/safety");

// Must include qualitative_rating for risk labels
assert(hasCategory(p3Material, "qualitative_rating"), "P3: qualitative_rating violation present");
assert(p3Material.some(v => v.category === "qualitative_rating" && /moderate/i.test(v.evidence ?? "")), "P3: qualitative rating evidence includes 'Moderate'");

// ════════════════════════════════════════════════════════════════════
// PART VII: DUPLICATE / OVERLAP CONTROL
// ════════════════════════════════════════════════════════════════════

console.log("\n── PART VII: Duplicate/Overlap Control ──");

// Exact duplicate evidence should not produce multiple violations of same category
const dupResult = "Green hydrogen is higher cost. Green hydrogen is higher cost.";
const dupViolations = validateEngineeredResult(ctx({ result: dupResult })) as Array<{ category: string; evidence?: string }>;
const dupAssertionCount = dupViolations.filter(v => v.category === "domain_assertion" && /higher cost/i.test(v.evidence ?? "")).length;
assert(dupAssertionCount === 1, "Duplicate: same assertion phrase deduplicated (count=" + dupAssertionCount + ")");

// Duration + range overlap: "10 to 25 years" may trigger both duration and range
// detectors. After dedup, each (category+evidence) pair should be unique.
const overlapResult = "typical industrial equipment horizons range from 10 to 25 years";
const overlapViolations = validateEngineeredResult(ctx({ result: overlapResult })) as Array<{ category: string; evidence?: string }>;
const overlapKeys = new Set<string>();
let overlapDupes = 0;
for (const v of overlapViolations) {
  const key = v.category + "|" + (v.evidence ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  if (overlapKeys.has(key)) overlapDupes++;
  else overlapKeys.add(key);
}
assert(overlapDupes === 0, "Overlap: no exact (category+evidence) duplicates after dedup");

// Distinct categories for same evidence remain distinct
const multiCatResult = "Operational Risk: Moderate";
const multiCatViolations = validateEngineeredResult(ctx({ result: multiCatResult })) as Array<{ category: string; evidence?: string }>;
// Should produce a qualitative_rating violation; may also produce others if overlap
const ratingCount = multiCatViolations.filter(v => v.category === "qualitative_rating").length;
assert(ratingCount >= 1, "Multi-category: qualitative_rating distinct category preserved");

// ════════════════════════════════════════════════════════════════════
// PART VIII: CORRECTIVE INSTRUCTION ADEQUACY
// ════════════════════════════════════════════════════════════════════

console.log("\n── PART VIII: Corrective Instruction ──");

const ciViolations = validateEngineeredResult(ctx({ result: p3Artifact }));
const ci = buildCorrectiveInstruction(ciViolations, ctx({ result: p3Artifact }));
assert(ci.includes("domain-assertion"), "CI: mentions domain-assertion");
assert(ci.includes("qualitative-rating"), "CI: mentions qualitative-rating");
assert(ci.includes("destination-AI determination"), "CI: domain-assertion guidance present");
assert(ci.includes("justified likelihood/impact rating"), "CI: qualitative-rating guidance present");
assert(ci.includes("equipment-life horizon"), "CI: duration/range guidance present");

// ════════════════════════════════════════════════════════════════════
// PART IX: LEVEL 1 NON-REGRESSION
// ════════════════════════════════════════════════════════════════════

console.log("\n── PART IX: Level 1 Non-Regression ──");

const validL1 = "Analyze whether the company should replace part of its natural-gas industrial heating with hydrogen. Compare these essential dimensions: economics (capital cost, operating cost, payback), operational requirements, infrastructure needs, key risks, and potential advantages. Provide a clear recommendation: proceed now, conduct a pilot, or wait. Ensure all claims are accurate and sourced. Do not fabricate specific figures.";
const l1Violations = validateEngineeredResult(ctx({ detailLevel: 1, result: validL1 }));
expectPass(l1Violations, "Level 1: valid compact prompt still passes");

// Level 1 instructional content should not trigger domain-assertion false positives
const l1Instructional = "Analyze hydrogen conversion. Determine whether hydrogen is cost competitive. Assess safety requirements. Identify applicable regulatory standards.";
const l1InstrViolations = validateEngineeredResult(ctx({ detailLevel: 1, result: l1Instructional }));
expectPass(l1InstrViolations, "Level 1: instructional language does not trigger false positives");

// ════════════════════════════════════════════════════════════════════
// PART X: PROVENANCE AUTHORIZATION — topic is NOT provenance
// ════════════════════════════════════════════════════════════════════

console.log("\n── PART X: Provenance Authorization ──");

// "Compare hydrogen costs" does NOT authorize "Hydrogen costs more than natural gas"
expectFail(validateEngineeredResult(ctx({ rawInput: "Compare hydrogen costs.", result: "Hydrogen costs more than natural gas." })), "Provenance: topic mention does not authorize cost assertion");

// "Evaluate safety" does NOT authorize "Hydrogen is safe if properly managed"
expectFail(validateEngineeredResult(ctx({ rawInput: "Evaluate safety.", result: "Hydrogen is safe if properly managed." })), "Provenance: topic mention does not authorize safety assertion");

// "Analyze risks" does NOT authorize "Regulatory risk is Moderate to High"
expectFail(validateEngineeredResult(ctx({ rawInput: "Analyze risks.", result: "Regulatory Risk: Moderate to high" })), "Provenance: topic mention does not authorize rating");

// ════════════════════════════════════════════════════════════════════
// PART XI: VALID LEVEL 3 DEPTH PRESERVED
// ════════════════════════════════════════════════════════════════════

console.log("\n── PART XI: Valid Level 3 Depth ──");

const validL3 = [
  "# Destination", "Produce a hydrogen conversion analysis enabling a proceed/pilot/wait decision.",
  "", "# Success Criteria", "All dimensions compared. Recommendation with reasoning. Evidence-based.",
  "", "# Analytical Scope", "Compare across economic, operational, infrastructure, regulatory, and risk dimensions.",
  "", "# Output Structure", "1. Executive Summary 2. Comparison 3. Risk Assessment 4. Recommendation",
  "", "# Evidence Standards", "Verify material claims. Prefer primary sources.",
  "", "# Completion Condition", "Complete when all dimensions are analyzed and a defensible recommendation is supported.",
].join("\n");
expectPass(validateEngineeredResult(ctx({ result: validL3 })), "Valid L3: analytical depth preserved");

// DCF / sensitivity / scenario instructions still permitted
const validL3Analytical = "Conduct DCF analysis with appropriate discount rate determined from company-specific data. Perform sensitivity analysis on key variables. Compare hydrogen production pathways and verify current costs and emissions. Assess regulatory risk and assign a justified rating.";
expectPass(validateEngineeredResult(ctx({ result: validL3Analytical })), "Valid L3: DCF/sensitivity/scenario instructions permitted");

console.log("\nP3 remediation tests: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
