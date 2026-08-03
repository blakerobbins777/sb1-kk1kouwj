// Validator contract tests — adversarial semantic-equivalence + provenance coverage.
//
// Run with: npx tsx tests/validator-contract.test.ts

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
function expectFail(v: Array<{ severity: string }>, label: string) { assert(v.length > 0, label + " -- expected FAIL"); }
function expectPass(v: Array<{ severity: string; category: string }>, label: string) {
  const m = v.filter(x => x.severity === "material").length;
  assert(m === 0, label + " -- expected PASS, got " + m + ": " + v.map(x => x.category).join(","));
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

const currentDate = "2026-07-25";
function baseCtx(o: Record<string, unknown>): Record<string, unknown> {
  return { result: "", mode: "prompt", detailLevel: 3, rawInput: "", targetPlatform: "chatgpt-5.5", tone: "Precise", inclExamples: false, inclConstraints: false, templateId: undefined, currentDate, ...o };
}

// ════════════════════════════════════════════════════════════════════
// A. LEVEL 1 ADVERSARIAL — paraphrased over-scaffolding (no canonical phrases)
// ════════════════════════════════════════════════════════════════════

const adversarialOverScaffold = [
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

const adversarialViolations = validateEngineeredResult(baseCtx({
  detailLevel: 1,
  rawInput: "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen. Compare the business case, economics, operational requirements, infrastructure needs, risks, and potential advantages.",
  result: adversarialOverScaffold,
}));
expectFail(adversarialViolations, "Adversarial L1: paraphrased over-scaffold detected");
assert(adversarialViolations.some(v => v.category === "detail_level_calibration"), "Adversarial L1: violation is detail_level_calibration (structural, not phrase)");

// ════════════════════════════════════════════════════════════════════
// B. "analyze risks" vs "create a risk matrix" (DEFECT 3)
// ════════════════════════════════════════════════════════════════════

// "analyze risks" — should NOT authorize a dedicated risk framework
const riskFrameworkResult = [
  "# Objective", "Analyze hydrogen conversion.",
  "", "# Financial Evaluation", "Cost analysis.",
  "", "# Operating Feasibility", "Operations analysis.",
  "", "# Risk Assessment", "Structured risk taxonomy with likelihood and impact matrix.",
  "", "# Evidence & Verification Framework", "Verify claims.",
  "", "# Completion Condition", "Done when complete.",
  "", "# Output Structure", "1. Summary 2. Details 3. Risk 4. Recs.",
].join("\n");

const analyzeRisksViolations = validateEngineeredResult(baseCtx({
  detailLevel: 1,
  rawInput: "Analyze whether a company should replace natural-gas heating with hydrogen. Analyze the risks.",
  result: riskFrameworkResult,
}));
expectFail(analyzeRisksViolations, "analyze risks: does NOT authorize risk framework");

// "create a risk matrix" — SHOULD preserve the requested structure
const userRequestedMatrix = [
  "# Objective", "Analyze investment opportunity.",
  "", "# Risk Matrix", "Structured risk matrix with likelihood and impact.",
  "", "# Evidence Section", "Supporting evidence for each claim.",
  "", "# Completion Criteria", "Defined acceptance and completion conditions.",
].join("\n");

const matrixViolations = validateEngineeredResult(baseCtx({
  detailLevel: 1,
  rawInput: "Create a risk matrix, evidence section, and completion criteria for analyzing an investment opportunity.",
  result: userRequestedMatrix,
}));
expectPass(matrixViolations, "create risk matrix: user-requested structure preserved");

// ════════════════════════════════════════════════════════════════════
// C. LEVEL 1 VALID — compact, essential specification
// ════════════════════════════════════════════════════════════════════

const validL1 = [
  "Analyze whether the company should replace part of its natural-gas industrial heating with hydrogen.",
  "",
  "Compare these essential dimensions:",
  "- Business case and economics (capital cost, operating cost, payback)",
  "- Operational requirements (equipment compatibility, process changes)",
  "- Infrastructure needs (hydrogen supply, storage, distribution)",
  "- Key risks and potential advantages",
  "",
  "Provide a clear recommendation: proceed now, conduct a pilot, or wait.",
  "",
  "Ensure all claims are accurate and sourced. Do not fabricate specific figures.",
].join("\n");

const validL1Violations = validateEngineeredResult(baseCtx({
  detailLevel: 1,
  rawInput: "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen. Compare the business case, economics, operational requirements, infrastructure needs, risks, and potential advantages.",
  result: validL1,
}));
expectPass(validL1Violations, "Valid L1: compact essential specification passes");

// ════════════════════════════════════════════════════════════════════
// D. LEVEL 3 VALID — appropriately thorough
// ════════════════════════════════════════════════════════════════════

const validL3 = [
  "# Destination", "Produce a hydrogen conversion analysis enabling a proceed/pilot/wait decision.",
  "", "# Success Criteria", "All dimensions compared. Recommendation with reasoning. Evidence-based.",
  "", "# Analytical Scope", "Compare across economic, operational, infrastructure, regulatory, and risk dimensions.",
  "", "# Output Structure", "1. Executive Summary 2. Comparison 3. Risk Assessment 4. Recommendation",
  "", "# Evidence Standards", "Verify material claims. Prefer primary sources.",
  "", "# Completion Condition", "Complete when all dimensions are analyzed and a defensible recommendation is supported.",
].join("\n");

const validL3Violations = validateEngineeredResult(baseCtx({
  detailLevel: 3,
  rawInput: "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen.",
  result: validL3,
}));
expectPass(validL3Violations, "Valid L3: appropriately thorough passes");

// ════════════════════════════════════════════════════════════════════
// E. PROVENANCE — unsupported percentages, durations, horizons, thresholds
// ════════════════════════════════════════════════════════════════════

const hydrogenInput = "Analyze whether a company should replace natural-gas heating with hydrogen.";

// Unsupported percentage
const pctViolations = validateEngineeredResult(baseCtx({ detailLevel: 5, rawInput: hydrogenInput, result: "Analyze hydrogen conversion. Target a 30% reduction in carbon emissions." }));
assert(pctViolations.some(v => v.category === "grounding_provenance"), "Unsupported percentage detected");

// Unsupported sensitivity range
const sensViolations = validateEngineeredResult(baseCtx({ detailLevel: 5, rawInput: hydrogenInput, result: "Run ±10%, ±20%, and ±30% sensitivity cases for hydrogen price variation." }));
assert(sensViolations.some(v => v.category === "grounding_provenance"), "Unsupported sensitivity range detected");

// Unsupported pilot duration
const pilotViolations = validateEngineeredResult(baseCtx({ detailLevel: 5, rawInput: hydrogenInput, result: "Assume a 12-month pilot program before full deployment." }));
assert(pilotViolations.some(v => v.category === "grounding_provenance"), "Unsupported pilot duration detected");

// Unsupported planning horizon
const horizonViolations = validateEngineeredResult(baseCtx({ detailLevel: 5, rawInput: hydrogenInput, result: "Use a five-year planning horizon for the conversion analysis." }));
assert(horizonViolations.some(v => v.category === "grounding_provenance"), "Unsupported planning horizon detected");

// Unsupported reassessment window
const reassessViolations = validateEngineeredResult(baseCtx({ detailLevel: 5, rawInput: hydrogenInput, result: "Reassess after 18 months to evaluate pilot results." }));
assert(reassessViolations.some(v => v.category === "grounding_provenance"), "Unsupported reassessment window detected");

// Unsupported utilization assumption
const utilViolations = validateEngineeredResult(baseCtx({ detailLevel: 5, rawInput: hydrogenInput, result: "Model utilization at 70%, 85%, and 100% capacity." }));
assert(utilViolations.some(v => v.category === "grounding_provenance"), "Unsupported utilization assumption detected");

// Unsupported threshold
const thresholdViolations = validateEngineeredResult(baseCtx({ detailLevel: 5, rawInput: hydrogenInput, result: "Set a threshold of $5 million for capital investment approval." }));
assert(thresholdViolations.some(v => v.category === "grounding_provenance"), "Unsupported threshold detected");

// Unsupported numeric range (employee count)
const rangeViolations = validateEngineeredResult(baseCtx({ detailLevel: 5, rawInput: hydrogenInput, result: "Produce analysis for company with 100-1,000 employees and $50M-$500M revenue." }));
assert(rangeViolations.some(v => v.category === "grounding_provenance"), "Unsupported numeric range detected");

// Unsupported statute
const statuteViolations = validateEngineeredResult(baseCtx({ detailLevel: 5, rawInput: hydrogenInput, result: "Analyze eligibility for Section 45Q hydrogen production credit." }));
assert(statuteViolations.some(v => v.category === "domain_fact_insertion"), "Unsupported statute detected");

// ════════════════════════════════════════════════════════════════════
// F. PROVENANCE — grounded versions (user-supplied values PASS)
// ════════════════════════════════════════════════════════════════════

const groundedInput = "Analyze hydrogen conversion for a company with 750 employees and $200M revenue. Run sensitivity at ±20%. Assume a 6-month pilot. Set a threshold of $2M. Target 30% emissions reduction.";

const groundedViolations = validateEngineeredResult(baseCtx({ detailLevel: 5, rawInput: groundedInput, result: "Analyze hydrogen conversion for the company with 750 employees and $200M revenue. Run ±20% sensitivity analysis. Assume a 6-month pilot. Set a $2M threshold. Target 30% emissions reduction." }));
expectPass(groundedViolations, "Grounded provenance: user-supplied values pass");

// ════════════════════════════════════════════════════════════════════
// G. PROVENANCE — harmless structural numbers do NOT trigger violations
// ════════════════════════════════════════════════════════════════════

const harmlessNumbers = [
  "1. First, analyze the business case.",
  "2. Second, compare operational requirements.",
  "3. Third, assess infrastructure needs.",
  "4. Fourth, evaluate risks.",
  "5. Fifth, identify advantages.",
  "6. Provide a recommendation.",
].join("\n");

const harmlessViolations = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: "Analyze hydrogen conversion.", result: harmlessNumbers }));
expectPass(harmlessViolations, "Harmless list numbering does NOT trigger provenance violations");

// ════════════════════════════════════════════════════════════════════
// H. LEVEL 5 SELF-COMPRESSION
// ════════════════════════════════════════════════════════════════════

const selfCompressViolations = validateEngineeredResult(baseCtx({ detailLevel: 5, rawInput: hydrogenInput, result: "Prioritize clarity and decision-relevance over comprehensiveness. Analyze hydrogen conversion." }));
assert(selfCompressViolations.some(v => v.category === "self_compression"), "Level 5 self-compression detected");

// ════════════════════════════════════════════════════════════════════
// I. CONFIG INDEPENDENCE — Examples OFF
// ════════════════════════════════════════════════════════════════════

const examplesOffViolations = validateEngineeredResult(baseCtx({ detailLevel: 3, inclExamples: false, rawInput: hydrogenInput, result: "Include 3 examples of successful hydrogen conversions. Analyze the opportunity." }));
assert(examplesOffViolations.some(v => v.category === "config_independence"), "Include Examples OFF detected");

// ════════════════════════════════════════════════════════════════════
// J. TRUTH TELLING — invariants preserved and missing
// ════════════════════════════════════════════════════════════════════

const ttValid = "Test the premise. Provide material counterpoint. Acknowledge uncertainty. Reach the highest defensible conclusion.";
const ttValidViolations = validateEngineeredResult(baseCtx({ detailLevel: 1, mode: "truth", rawInput: "Is remote work more productive?", result: ttValid }));
expectPass(ttValidViolations, "Truth Telling L1: invariants preserved");

const ttMissing = "Yes, remote work is more productive based on studies.";
const ttMissingViolations = validateEngineeredResult(baseCtx({ detailLevel: 1, mode: "truth", rawInput: "Is remote work more productive?", result: ttMissing }));
assert(ttMissingViolations.some(v => v.category === "mode_invariant"), "Truth Telling L1: missing invariants detected");

// ════════════════════════════════════════════════════════════════════
// K. CORRECTIVE INSTRUCTION BUILDER
// ════════════════════════════════════════════════════════════════════

const overScaffoldViolations = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: "Analyze hydrogen conversion.", result: adversarialOverScaffold }));
const ci = buildCorrectiveInstruction(overScaffoldViolations, baseCtx({ detailLevel: 1, rawInput: "Analyze hydrogen conversion.", result: adversarialOverScaffold }));
assert(ci.includes("Minimal"), "Corrective instruction contains level label");
assert(ci.includes("detail_level_calibration"), "Corrective instruction references violation categories");
assert(ci.includes("re-evaluate"), "Corrective instruction mentions re-evaluation (DEFECT 6)");

// ════════════════════════════════════════════════════════════════════
// L. CURRENT YEAR (authorized)
// ════════════════════════════════════════════════════════════════════

const currentYearViolations = validateEngineeredResult(baseCtx({ detailLevel: 3, rawInput: hydrogenInput, result: "Analyze current 2026 market conditions. Verify as of 2026." }));
expectPass(currentYearViolations, "Current year is authorized provenance");

console.log("\nValidator contract tests: " + passed + " passed, " + failed + " failed");

// ════════════════════════════════════════════════════════════════════
// LIVE-QA REGRESSION TESTS — Level 1 calibration remediation
// ════════════════════════════════════════════════════════════════════

const liveDescription = "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen. Compare the business case, economics, operational requirements, infrastructure needs, risks, and potential advantages.";

// ── TEST A: EXACT LIVE FAILED ARTIFACT (must FAIL) ──
const liveFailedArtifact = [
  "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen.",
  "",
  "**Objective:** Produce a decision-support analysis comparing the business case for hydrogen heating adoption versus continued reliance on natural gas. The analysis should enable leadership to evaluate technical feasibility, financial viability, operational readiness, and strategic alignment.",
  "",
  "**Scope — Evaluate the following dimensions:**",
  "",
  "1. **Financial comparison** — Capital expenditure for hydrogen heating equipment and infrastructure; operating cost differential (hydrogen fuel pricing, maintenance, efficiency); payback period and net present value under realistic scenarios; sensitivity to hydrogen cost volatility, natural-gas price assumptions, and equipment lifespan.",
  "",
  "2. **Hydrogen sourcing and supply security** — Current hydrogen availability in the region (gray, blue, green); pricing and supply reliability; procurement model options (on-site production, pipeline delivery, truck delivery); infrastructure investment required; long-term price risk and volatility.",
  "",
  "3. **Technical and operational readiness** — Equipment conversion or replacement requirements; efficiency comparison (thermal output, conversion losses); fuel handling, storage, and safety systems; integration with existing manufacturing processes; staff training and skill requirements; regulatory compliance (ASME, DOT, EPA, state/local fire codes).",
  "",
  "4. **Infrastructure and facility needs** — On-site hydrogen production vs. off-site sourcing; piping, storage, and distribution modifications; space, utility, and foundation requirements; permitting and inspection timelines; compatibility with existing building systems.",
  "",
  "5. **Risk assessment** — Technology maturity and proven equipment reliability in manufacturing settings; hydrogen supply availability and price stability; regulatory uncertainty (incentive durability, emissions standards, hydrogen production standards); stranded-asset risk if hydrogen strategy shifts; safety and incident risk.",
  "",
  "6. **Potential advantages** — Emissions reduction (carbon intensity vs. natural gas); alignment with corporate sustainability commitments and customer/investor expectations; eligibility for applicable federal tax credits, grants, or accelerated depreciation; operational efficiency gains; resilience benefits if hydrogen sourcing diversifies energy dependence.",
  "",
  "7. **Decision framework** — Comparison of replacement scenarios (e.g., partial vs. full conversion, phased vs. immediate); key financial metrics and breakeven assumptions; critical uncertainties requiring verification or external input; strategic dependencies.",
  "",
  "**Key instructions:**",
  "",
  "* **Current federal and state incentives:** Identify and verify the currently applicable U.S. federal hydrogen production and deployment incentives, applicable state/regional incentives, governing provisions, current eligibility requirements, and phase-in timelines. Cite sources and confirm applicability as of 2026.",
  "",
  "* **Scenarios:** Use transparent scenarios for hydrogen pricing (conservative, baseline, optimistic), natural-gas cost trajectories, and equipment lifespans. Clearly label assumptions and explain sensitivity drivers.",
  "",
  "* **Company-specific data:** Where the analysis requires company information not provided (e.g., annual heating energy demand, facility location, current natural-gas spend, discount rate, sustainability targets, manufacturing process constraints), either use illustrative ranges clearly labeled as requiring company verification, or identify what data would sharpen the recommendation.",
  "",
  "* **Evidence standards:** Distinguish verified current facts (regulations, published incentive amounts, technology specifications) from forecasts, assumptions, and external market projections. Flag material uncertainties and note where external verification or company-specific input is required.",
  "",
  "* **No fabrication:** Do not invent company financials, heating loads, regional hydrogen availability, or regulatory details. Research current incentives and technology state, but clearly signal where company-level data is required to finalize the business case.",
  "",
  "**Output format:** A structured decision-support memo organized by the dimensions above, with a summary conclusion identifying the circumstances under which hydrogen adoption is financially attractive and operationally feasible, and key decisions or data gaps that must be resolved before commitment.",
].join("\n");

const liveAFail = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: liveDescription, result: liveFailedArtifact }));
expectFail(liveAFail, "LIVE-QA TEST A: exact live failed artifact FAILS Level 1 validation");
assert(liveAFail.some(v => v.category === "detail_level_calibration"), "LIVE-QA TEST A: violation is detail_level_calibration");
// Also check for domain-fact violations (ASME, DOT, EPA, accelerated depreciation)
assert(liveAFail.some(v => v.category === "domain_fact_insertion"), "LIVE-QA TEST A: domain-fact violation (ASME/DOT/EPA/accelerated depreciation) detected");
console.log("  LIVE-QA TEST A: live artifact violations = " + liveAFail.map(v => v.category).join(", "));

// ── TEST B: COMPACT VALID LEVEL 1 (must PASS) ──
const compactValidL1 = "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen. Compare the business case and economics, operational and equipment requirements, hydrogen supply and infrastructure needs, principal risks, and potential strategic or environmental advantages. Use current, verifiable information for material market, regulatory, and incentive claims; distinguish facts from assumptions and do not invent company-specific data. Identify important missing information that could materially affect the conclusion. Conclude with a clear recommendation on whether conversion appears attractive now, warrants further evaluation or a pilot, or should be deferred.";

const liveBPass = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: liveDescription, result: compactValidL1 }));
expectPass(liveBPass, "LIVE-QA TEST B: compact valid Level 1 PASSES");

// ── TEST C: TOPICS ARE NOT SECTIONS ──
// C1: Four topical headings alone should NOT necessarily fail (coverage, not expansion)
const topicsOnlyResult = [
  "# Economics", "Analyze costs and financial viability.",
  "", "# Infrastructure", "Assess hydrogen supply and facility needs.",
  "", "# Risk", "Identify principal risks.",
  "", "# Advantages", "Identify potential advantages.",
].join("\n");

const topicsInput = "Analyze economics, infrastructure needs, risks, and advantages.";
const c1Violations = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: topicsInput, result: topicsOnlyResult }));
// This may or may not fail depending on structural score — the point is it's borderline
// The test establishes the boundary: 4 headings with no nesting should NOT trigger over-scaffold
expectPass(c1Violations, "LIVE-QA TEST C1: four topical headings without nested decomposition PASSES (coverage not expansion)");

// C2: Same four sections WITH substantial nested decomposition should FAIL
const topicsWithDecompositionResult = [
  "# Economics",
  "- Capital expenditure for hydrogen heating equipment and infrastructure",
  "- Operating cost differential (hydrogen fuel pricing, maintenance, efficiency)",
  "- Payback period and net present value under realistic scenarios",
  "- Sensitivity to hydrogen cost volatility and natural-gas price assumptions",
  "- Equipment lifespan and depreciation considerations",
  "",
  "# Infrastructure",
  "- On-site hydrogen production vs. off-site sourcing",
  "- Piping, storage, and distribution modifications",
  "- Space, utility, and foundation requirements",
  "- Permitting and inspection timelines",
  "- Compatibility with existing building systems",
  "",
  "# Risk",
  "- Technology maturity and proven equipment reliability",
  "- Hydrogen supply availability and price stability",
  "- Regulatory uncertainty and incentive durability",
  "- Stranded-asset risk if hydrogen strategy shifts",
  "- Safety and incident risk",
  "",
  "# Advantages",
  "- Emissions reduction and carbon intensity comparison",
  "- Alignment with corporate sustainability commitments",
  "- Eligibility for applicable federal tax credits and grants",
  "- Operational efficiency gains",
  "- Resilience benefits from energy diversification",
  "",
  "**Output format:** A structured decision-support memo with summary conclusion.",
].join("\n");

const c2Violations = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: topicsInput, result: topicsWithDecompositionResult }));
expectFail(c2Violations, "LIVE-QA TEST C2: topics with recursive nested decomposition FAILS");
assert(c2Violations.some(v => v.category === "detail_level_calibration"), "LIVE-QA TEST C2: violation is detail_level_calibration");

// ── TEST D: EXPLICIT SECTION REQUEST (must PASS) ──
const explicitSectionInput = "Analyze the issue and include separate sections for economics, infrastructure, risks, and advantages.";
const explicitSectionResult = [
  "# Economics", "Analyze costs and financial viability.",
  "", "# Infrastructure", "Assess hydrogen supply and facility needs.",
  "", "# Risks", "Identify principal risks.",
  "", "# Advantages", "Identify potential advantages.",
  "",
  "Provide a clear recommendation.",
].join("\n");

const dViolations = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: explicitSectionInput, result: explicitSectionResult }));
expectPass(dViolations, "LIVE-QA TEST D: explicit section request PASSES with those sections");

// ── TEST E: EXPLICIT FRAMEWORK REQUEST (must be authorized) ──
const explicitFrameworkInput = "Create a risk matrix and sensitivity analysis as part of the evaluation.";
const explicitFrameworkResult = [
  "Analyze the investment opportunity.",
  "",
  "# Risk Matrix", "Structured risk matrix with likelihood and impact ratings.",
  "", "# Sensitivity Analysis", "Test outcomes under varying assumptions.",
].join("\n");

const eViolations = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: explicitFrameworkInput, result: explicitFrameworkResult }));
expectPass(eViolations, "LIVE-QA TEST E: explicit framework request (risk matrix + sensitivity analysis) remains authorized");

// ── TEST F: NAMED AGENCIES (ASME, DOT, EPA) ──
const agencyViolations = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: "Analyze hydrogen conversion.", result: "Ensure regulatory compliance with ASME, DOT, EPA, and state/local fire codes." }));
assert(agencyViolations.some(v => v.category === "domain_fact_insertion" && v.evidence && /ASME|DOT|EPA/.test(v.evidence)), "Named agencies (ASME/DOT/EPA) detected as domain-fact violations");

// ── TEST G: ACCELERATED DEPRECIATION (asserting context) ──
// "Apply accelerated depreciation" asserts the mechanism — should FAIL.
const deprViolations = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: "Analyze hydrogen conversion.", result: "Apply accelerated depreciation to the capital investment case." }));
assert(deprViolations.some(v => v.category === "domain_fact_insertion" && v.evidence && /depreciation/i.test(v.evidence)), "Accelerated depreciation assertion (Apply) detected as domain-fact violation");

// ── TEST G2: ACCELERATED DEPRECIATION (research context) ──
// "Determine whether accelerated depreciation applies" is a research instruction — should PASS.
const deprResearchViolations = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: "Analyze hydrogen conversion.", result: "Determine whether accelerated depreciation or another applicable depreciation treatment is currently available and relevant." }));
expectPass(deprResearchViolations, "Accelerated depreciation research instruction (Determine whether) PASSES");

// ── TEST H: DESCRIPTIVE INSTRUCTION (should PASS — not system-instantiating) ──
const descriptiveViolations = validateEngineeredResult(baseCtx({ detailLevel: 1, rawInput: "Analyze hydrogen conversion.", result: "Identify and verify applicable federal, state, local, safety, permitting, and technical requirements." }));
expectPass(descriptiveViolations, "Descriptive regulatory instruction PASSES (no specific agency instantiated)");

console.log("\nLive-QA regression tests: " + (passed - 0) + " total assertions, " + failed + " failed");
if (failed > 0) process.exit(1);
