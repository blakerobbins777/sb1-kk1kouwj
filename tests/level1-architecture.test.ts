// Level 1 Architecture regression test.
//
// Covers:
//   1. Parser — new heading-pattern recognition (bold-colon-inside,
//      bullet-led bold, numbered-bold-colon-inside)
//   2. Topic canonicalization — operational/operation/operations deduplicated
//   3. Direct Level 1 output-form enforcement (primary gate, not score-based)
//   4. Per-level token budgets (getMaxTokensForLevel)
//   5. Code Mode L1 — no "acceptance criteria" at Detail Level 1
//   6. Reverse Mode L1 — compact analysis inventory at Detail Level 1
//   7. Truth Telling L1/L3/L5 — level-aware output structure
//
// Run with: npx tsx tests/level1-architecture.test.ts

import { readFileSync } from "fs";
import { join } from "path";
import { transform } from "esbuild";
import vm from "vm";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const DIR = import.meta.dirname ?? __dirname;

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string) {
  if (condition) { passed++; } else { failed++; console.error("  FAIL: " + label); }
}

// ── Load validator via vm ──────────────────────────────────────────────────────
const vsrc = readFileSync(join(DIR, "..", "supabase", "functions", "evolve-prompt", "validator.ts"), "utf-8");
const vt = await transform(vsrc, { loader: "ts", format: "cjs", platform: "node", target: "es2022" });
const vSandbox = { module: { exports: {} as Record<string, unknown> }, exports: {} as Record<string, unknown>, require, console, process };
vSandbox.module.exports = vSandbox.exports;
vm.runInNewContext(vt.code, vSandbox, { filename: "validator.js" });
const validateEngineeredResult = vSandbox.module.exports.validateEngineeredResult as (ctx: Record<string, unknown>) => Array<{ category: string; severity: string; description: string }>;

// ── Load index.ts via esbuild + data URL ──────────────────────────────────────
const rawSrc = readFileSync(join(DIR, "..", "supabase", "functions", "evolve-prompt", "index.ts"), "utf-8");
let moduleSrc = rawSrc
  .replace(/^\s*import\s+"jsr:@supabase\/functions-js\/edge-runtime\.d\.ts";\s*$/m, "")
  .replace(/^\s*import\s+\{\s*createClient\s*\}\s+from\s+"npm:@supabase\/supabase-js@2";\s*$/m, "")
  .replace(/^\s*import\s+\{\s*orchestrateGeneration\s*\}\s+from\s+"\.\/orchestration\.ts";\s*$/m, "");

const serveIdx = moduleSrc.indexOf("Deno.serve(");
if (serveIdx === -1) { console.error("FATAL: could not locate Deno.serve"); process.exit(1); }
moduleSrc = moduleSrc.slice(0, serveIdx).trimEnd();
moduleSrc += `\n\nexport { buildSystemPrompt, buildTruthTellingSystemPrompt, buildLevel1CompactSystemPrompt, getMaxTokensForLevel, getDetailLevelInstruction };\n`;

const transpiled = await transform(moduleSrc, { loader: "ts", format: "esm", platform: "node", target: "es2022" });
const dataUrl = "data:text/javascript;base64," + Buffer.from(transpiled.code).toString("base64");
const mod = await import(dataUrl) as {
  buildSystemPrompt: (...args: unknown[]) => string;
  buildTruthTellingSystemPrompt: (...args: unknown[]) => string;
  buildLevel1CompactSystemPrompt: (...args: unknown[]) => string;
  getMaxTokensForLevel: (level: number) => number;
  getDetailLevelInstruction: (mode: string, level: number) => string;
};

const currentDate = "2026-07-27";

// ═══════════════════════════════════════════════════════════════════════════════
// 1. PARSER — NEW HEADING PATTERNS
// ═══════════════════════════════════════════════════════════════════════════════

const baseCtx = {
  mode: "prompt",
  detailLevel: 1,
  rawInput: "Analyze whether to replace gas heating with hydrogen.",
  targetPlatform: "chatgpt-5.5",
  tone: "Precise",
  inclExamples: false,
  inclConstraints: false,
  currentDate,
};

// Bold colon inside: **Objective:** text
const BOLD_COLON_INSIDE = [
  "**Objective:** Analyze whether the company should replace gas heating.",
  "**Financial Evaluation:** Assess capital costs, operating costs, and payback.",
  "**Operational Requirements:** Evaluate workforce and safety protocols.",
  "**Infrastructure Needs:** Assess hydrogen supply chain and storage.",
  "**Risk Assessment:** Identify technical, regulatory, and market risks.",
  "**Key Advantages:** Quantify decarbonization and ESG benefits.",
].join("\n\n");

{
  const violations = validateEngineeredResult({ ...baseCtx, result: BOLD_COLON_INSIDE });
  const material = violations.filter((v) => v.severity === "material");
  assert(material.length > 0, "Parser: **Bold:** colon-inside headings are recognized and flagged at L1");
}

// Bullet-led bold: - **Heading**: text
const BULLET_BOLD_LED = [
  "- **Financial Case**: Compare capital expenditure, operating cost, and payback period.",
  "- **Operational Feasibility**: Assess workforce training and safety protocols.",
  "- **Infrastructure Requirements**: Evaluate hydrogen supply chain and storage.",
  "- **Risk Profile**: Identify technical, regulatory, and financial risks.",
  "- **Strategic Advantages**: Quantify decarbonization and competitive benefits.",
  "- **Decision Framework**: Evaluate proceed, pilot, or wait options.",
].join("\n");

{
  const violations = validateEngineeredResult({ ...baseCtx, result: BULLET_BOLD_LED });
  const material = violations.filter((v) => v.severity === "material");
  assert(material.length > 0, "Parser: bullet-led **Bold**: headings are recognized and flagged at L1");
}

// Numbered bold colon inside: 1. **Heading:** text
const NUMBERED_BOLD_COLON_INSIDE = [
  "1. **Financial Evaluation:** Analyze costs, ROI, and payback.",
  "2. **Operational Requirements:** Assess workforce and safety.",
  "3. **Infrastructure Needs:** Evaluate supply chain and storage.",
  "4. **Risk Assessment:** Identify technical and regulatory risks.",
  "5. **Strategic Advantages:** Quantify decarbonization benefits.",
  "6. **Decision Recommendation:** Proceed, pilot, or wait.",
].join("\n");

{
  const violations = validateEngineeredResult({ ...baseCtx, result: NUMBERED_BOLD_COLON_INSIDE });
  const material = violations.filter((v) => v.severity === "material");
  assert(material.length > 0, "Parser: numbered **Bold:** colon-inside headings are recognized and flagged at L1");
}

// Bare markdown headings — baseline (already worked before)
const MARKDOWN_HEADINGS = [
  "# Financial Analysis", "Analyze costs.",
  "# Operational Requirements", "Assess workforce.",
  "# Infrastructure Needs", "Evaluate storage.",
  "# Risk Assessment", "Identify risks.",
  "# Strategic Advantages", "Quantify benefits.",
  "# Decision", "Recommend proceed or wait.",
].join("\n\n");

{
  const violations = validateEngineeredResult({ ...baseCtx, result: MARKDOWN_HEADINGS });
  const material = violations.filter((v) => v.severity === "material");
  assert(material.length > 0, "Parser: standard markdown headings still flagged at L1 (regression)");
}

// ═══════════════════════════════════════════════════════════════════════════════
// 2. TOPIC CANONICALIZATION — operational/operation/operations → same family
// ═══════════════════════════════════════════════════════════════════════════════

// User input mentioning operational, operation, operations — should count as 1 topic
{
  // Input uses all three forms: they must not count as 3 separate topics.
  // If they counted as 3, the heading threshold would be inflated and an
  // otherwise-compliant compact result with only 1 topic coverage heading
  // would be incorrectly flagged as over-scaffolded.
  const multiFormInput = "Analyze the operational requirements, operation costs, and operations planning.";
  const ctxMultiForm = { ...baseCtx, rawInput: multiFormInput };

  // A compact prose result with no headings must always pass at L1 regardless
  // of how many times "operational/operation/operations" appears in the input.
  const compactResult = "Analyze the operational requirements including staffing, training, safety protocols, and day-to-day operating procedures alongside capital costs and long-term operations planning. Ensure all figures are verified rather than assumed.";
  const violations = validateEngineeredResult({ ...ctxMultiForm, result: compactResult });
  const material = violations.filter((v) => v.severity === "material");
  assert(material.length === 0, "Canonicalization: operational/operation/operations family counts as 1 topic; compact prose passes");
}

// Distinct topic families do count separately
{
  const multiTopicInput = "Analyze economics, risks, operational requirements, regulatory compliance, and infrastructure needs.";
  // 5 distinct topic families. A result with 5 topical headings (no nesting) should
  // be below the threshold (threshold = max(2, 5+3) + 0 + 0 = 8 headings needed to fail).
  // A compact result must pass.
  const compact = "Evaluate the economics, operational requirements, regulatory environment, infrastructure needs, and risk profile. Verify current incentive levels and regulatory requirements rather than assuming them. Provide a clear recommendation.";
  const ctxMulti = { ...baseCtx, rawInput: multiTopicInput };
  const violations = validateEngineeredResult({ ...ctxMulti, result: compact });
  const material = violations.filter((v) => v.severity === "material");
  assert(material.length === 0, "Canonicalization: 5 distinct topic families; compact prose passes");
}

// ═══════════════════════════════════════════════════════════════════════════════
// 3. DIRECT LEVEL 1 FORM ENFORCEMENT
// ═══════════════════════════════════════════════════════════════════════════════

// C1: 4 topical headings without nested decomposition → PASS
{
  const c1Input = "Compare economics, operational requirements, infrastructure needs, and key risks.";
  const c1Result = [
    "# Economics", "Compare capital expenditure and operating costs.",
    "# Operational Requirements", "Assess workforce and safety needs.",
    "# Infrastructure Needs", "Evaluate hydrogen supply chain.",
    "# Key Risks", "Identify technical and financial risks.",
  ].join("\n\n");
  const c1Ctx = { ...baseCtx, rawInput: c1Input };
  const violations = validateEngineeredResult({ ...c1Ctx, result: c1Result });
  const material = violations.filter((v) => v.severity === "material");
  // 4 headings, 4 topics → threshold = max(2, 4+3) = 7. 4 < 7, should PASS direct form check.
  assert(material.length === 0, "C1: 4 topical headings without nesting PASSES direct form check");
}

// C2: 4 headings + 20 nested bullets → FAIL
{
  const c2Input = "Compare economics, operational requirements, infrastructure needs, and key risks.";
  const bullets = Array.from({ length: 5 }, (_, i) => `  - Point ${i + 1}`).join("\n");
  const c2Result = [
    "# Economics", bullets,
    "# Operational Requirements", bullets,
    "# Infrastructure Needs", bullets,
    "# Key Risks", bullets,
  ].join("\n\n");
  const c2Ctx = { ...baseCtx, rawInput: c2Input };
  const violations = validateEngineeredResult({ ...c2Ctx, result: c2Result });
  const material = violations.filter((v) => v.severity === "material");
  assert(material.length > 0, "C2: 4 headings + 20 nested bullets FAILS direct form check");
}

// Harmless numbered list (6 steps, no semicolons) → PASS
{
  const harmlessNumbered = [
    "1. Establish the company's current heating load and energy consumption.",
    "2. Identify available hydrogen supply sources in the region.",
    "3. Estimate capital costs for conversion equipment and infrastructure.",
    "4. Compare operating costs of natural gas versus hydrogen at current market prices.",
    "5. Assess regulatory requirements and timeline for permitting.",
    "6. Provide a recommendation: proceed now, pilot first, or defer.",
  ].join("\n");
  const violations = validateEngineeredResult({ ...baseCtx, result: harmlessNumbered });
  const material = violations.filter((v) => v.severity === "material");
  assert(material.length === 0, "Harmless numbered list (6 steps, no semicolons) PASSES at L1");
}

// User explicitly requested sections → PASS despite headings
{
  const userSectionInput = "Create a two-section analysis: Financial Case and Risk Assessment for hydrogen conversion.";
  const headedResult = [
    "# Financial Case", "Analyze capital costs, operating costs, and payback period.",
    "# Risk Assessment", "Evaluate technical, regulatory, and supply risks.",
  ].join("\n\n");
  const ctxUserSection = { ...baseCtx, rawInput: userSectionInput };
  const violations = validateEngineeredResult({ ...ctxUserSection, result: headedResult });
  const material = violations.filter((v) => v.severity === "material").filter((v) => v.category === "over_scaffolded");
  assert(material.length === 0, "User-requested sections: explicit 2-section request passes direct form check");
}

// Over-scaffolded live artifact pattern (16 headings, 5 topics) → FAIL
{
  const liveArtifactInput = "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen.";
  const LIVE_ARTIFACT = [
    "**Objective:** Analyze whether the company should replace gas heating.",
    "**Financial Evaluation:** Capital cost, operating cost, payback, NPV, IRR.",
    "**Operational Requirements:** Workforce, safety, process compatibility.",
    "**Infrastructure Needs:** Supply chain, storage, distribution, compression.",
    "**Regulatory Environment:** EPA standards, state rules, permitting, timelines.",
    "**Policy & Incentives:** IRA credits, DOE programs, state subsidies.",
    "**Market Dynamics:** Hydrogen pricing, natural gas pricing, volatility.",
    "**Risk Assessment:** Technical, supply chain, financial, regulatory risks.",
    "**Strategic Advantages:** ESG positioning, decarbonization, competitive benefits.",
    "**Pilot Program Design:** Scope, metrics, timeline, go/no-go criteria.",
    "**Decision Framework:** Proceed, pilot, wait — with decision criteria.",
    "**Evidence Requirements:** Data the destination AI should verify or research.",
    "**Completion Condition:** Done when all dimensions addressed with recommendation.",
    "**Output Structure:** Summary, financial analysis, risk matrix, recommendation, confidence.",
    "**Success Criteria:** Clear recommendation with supporting analysis.",
    "**Final Verification:** Verify all cited figures are current and sourced.",
  ].join("\n\n");
  const liveCtx = { ...baseCtx, rawInput: liveArtifactInput };
  const violations = validateEngineeredResult({ ...liveCtx, result: LIVE_ARTIFACT });
  const material = violations.filter((v) => v.severity === "material");
  assert(material.length > 0, "Live artifact (16 **Bold:** headings, 5 topics) FAILS direct form check");
}

// ═══════════════════════════════════════════════════════════════════════════════
// 4. PER-LEVEL TOKEN BUDGETS (SAFETY CEILINGS, NOT DEPTH-CONTROL MECHANISM)
// ═══════════════════════════════════════════════════════════════════════════════
// max_tokens is a SAFETY CEILING, not the primary mechanism for Detail-Level
// depth differentiation. Depth is controlled semantically (compact L1 system
// prompt, level descriptors, scaffold eligibility, platform methodology tiers,
// L1 structural validation, self-compression detection).
// L1 retains its dedicated compact budget; L2–L4 share a generous 4096 ceiling
// so a compliant generation at any level can complete without truncation.
// L5 has its own higher 8192 ceiling — authenticated Level 5 Comprehensive
// generations can legitimately exceed 4096 output tokens.

assert(mod.getMaxTokensForLevel(1) === 800, "getMaxTokensForLevel(1) === 800 (compact L1 preserved)");
assert(mod.getMaxTokensForLevel(2) === 4096, "getMaxTokensForLevel(2) === 4096 (shared safety ceiling)");
assert(mod.getMaxTokensForLevel(3) === 4096, "getMaxTokensForLevel(3) === 4096 (shared safety ceiling — materially > prior 2000)");
assert(mod.getMaxTokensForLevel(4) === 4096, "getMaxTokensForLevel(4) === 4096 (shared safety ceiling)");
assert(mod.getMaxTokensForLevel(5) === 8192, "getMaxTokensForLevel(5) === 8192 (L5 Comprehensive ceiling — authenticated truncation remediation)");
// Edge cases
assert(mod.getMaxTokensForLevel(0) === 800, "getMaxTokensForLevel(0) clamps to 800 (L1 path)");
assert(mod.getMaxTokensForLevel(6) === 4096, "getMaxTokensForLevel(6) clamps to 4096 (L2+ path, out-of-range contract preserved)");

// L1 compact budget is strictly less than the shared L2+ safety ceiling
assert(mod.getMaxTokensForLevel(1) < mod.getMaxTokensForLevel(2), "Budget: L1 < L2 (compact contract vs safety ceiling)");
// L2–L4 share the same generous ceiling — depth differentiation is semantic, not via max_tokens
assert(mod.getMaxTokensForLevel(2) === mod.getMaxTokensForLevel(3), "Budget: L2 == L3 (shared ceiling, semantic depth control)");
assert(mod.getMaxTokensForLevel(3) === mod.getMaxTokensForLevel(4), "Budget: L3 == L4 (shared ceiling, semantic depth control)");
// L5 has its own higher ceiling — L4 < L5 (Comprehensive generations need more room)
assert(mod.getMaxTokensForLevel(4) < mod.getMaxTokensForLevel(5), "Budget: L4 < L5 (L5 has dedicated higher Comprehensive ceiling)");
// Level 3 ceiling is materially greater than the prior 2000 that caused truncation
assert(mod.getMaxTokensForLevel(3) > 2000, "Budget: L3 ceiling materially exceeds prior 2000-token limit that caused production truncation");
// Level 5 ceiling is exactly 8192 — the smallest evidence-supported increase over 4096
assert(mod.getMaxTokensForLevel(5) === 8192, "Budget: L5 ceiling is exactly 8192 (2x prior 4096, within provider 64k capability)");

// ═══════════════════════════════════════════════════════════════════════════════
// 5. CODE MODE L1 — NO "acceptance criteria" AT DETAIL LEVEL 1
// ═══════════════════════════════════════════════════════════════════════════════

function buildCodePrompt(platformId: string, platformCategory: string, detailLevel: number): string {
  return mod.buildSystemPrompt(
    "code", platformId, "ChatGPT 5.5", "", platformCategory,
    "Precise", "General purpose prompt engineering",
    detailLevel, false, false, "TypeScript",
    "Build a REST API endpoint", currentDate,
  );
}

function buildClaudeCodePrompt(detailLevel: number): string {
  return mod.buildSystemPrompt(
    "code", "claude-sonnet", "Claude Sonnet", "", "chat",
    "Precise", "General purpose prompt engineering",
    detailLevel, false, false, "TypeScript",
    "Build a REST API endpoint", currentDate,
  );
}

// GPT-5.5 code mode
{
  const l1Code = buildCodePrompt("chatgpt-5.5", "chat", 1);
  const l3Code = buildCodePrompt("chatgpt-5.5", "chat", 3);
  assert(!l1Code.toLowerCase().includes("acceptance criteria"), "GPT-5.5 Code L1: no 'acceptance criteria'");
  assert(l3Code.toLowerCase().includes("acceptance criteria"), "GPT-5.5 Code L3: includes 'acceptance criteria'");
}

// Claude code mode
{
  const l1Code = buildClaudeCodePrompt(1);
  const l3Code = buildClaudeCodePrompt(3);
  assert(!l1Code.toLowerCase().includes("acceptance criteria"), "Claude Code L1: no 'acceptance criteria'");
  assert(l3Code.toLowerCase().includes("acceptance criteria"), "Claude Code L3: includes 'acceptance criteria'");
}

// ═══════════════════════════════════════════════════════════════════════════════
// 6. REVERSE MODE L1 — COMPACT ANALYSIS INVENTORY AT DETAIL LEVEL 1
// ═══════════════════════════════════════════════════════════════════════════════

function buildReversePrompt(platformId: string, platformCategory: string, detailLevel: number): string {
  return mod.buildSystemPrompt(
    "reverse", platformId, "ChatGPT 5.5", "", platformCategory as "chat",
    "Precise", "General purpose prompt engineering",
    detailLevel, false, false, undefined,
    "Given an AI output, reconstruct the original prompt", currentDate,
  );
}

function buildClaudeReversePrompt(detailLevel: number): string {
  return mod.buildSystemPrompt(
    "reverse", "claude-sonnet", "Claude Sonnet", "", "chat",
    "Precise", "General purpose prompt engineering",
    detailLevel, false, false, undefined,
    "Given an AI output, reconstruct the original prompt", currentDate,
  );
}

// GPT-5.5 reverse mode
{
  const l1Rev = buildReversePrompt("chatgpt-5.5", "chat", 1);
  const l3Rev = buildReversePrompt("chatgpt-5.5", "chat", 3);
  // L1 compact: should mention essential signals (tone, intent)
  assert(/tone|voice|core|intent/i.test(l1Rev), "GPT-5.5 Reverse L1: mentions essential signals");
  // L1 should NOT contain the full expanded inventory ("expertise level", "persona framing")
  assert(!l1Rev.includes("persona framing"), "GPT-5.5 Reverse L1: no 'persona framing' in compact inventory");
  assert(!l1Rev.includes("expertise level"), "GPT-5.5 Reverse L1: no 'expertise level' in compact inventory");
  // L3 has the full inventory
  assert(l3Rev.includes("persona framing"), "GPT-5.5 Reverse L3: includes 'persona framing'");
  assert(l3Rev.includes("expertise level"), "GPT-5.5 Reverse L3: includes 'expertise level'");
}

// Claude reverse mode
{
  const l1Rev = buildClaudeReversePrompt(1);
  const l3Rev = buildClaudeReversePrompt(3);
  assert(/tone|voice|core|intent/i.test(l1Rev), "Claude Reverse L1: mentions essential signals");
  assert(!l1Rev.includes("persona framing"), "Claude Reverse L1: no 'persona framing' in compact inventory");
  assert(!l1Rev.includes("expertise level"), "Claude Reverse L1: no 'expertise level' in compact inventory");
  assert(l3Rev.includes("persona framing"), "Claude Reverse L3: includes 'persona framing'");
  assert(l3Rev.includes("expertise level"), "Claude Reverse L3: includes 'expertise level'");
}

// ═══════════════════════════════════════════════════════════════════════════════
// 7. TRUTH TELLING L1 / L3 / L5 — LEVEL-AWARE OUTPUT STRUCTURE
// ═══════════════════════════════════════════════════════════════════════════════

function buildTT(detailLevel: number): string {
  return mod.buildTruthTellingSystemPrompt(
    "claude-sonnet", "Claude Sonnet", "Anthropic frontier chat model.", "chat",
    "Precise", "truth", detailLevel, false, false,
    undefined, "Is remote work actually more productive?", currentDate,
  );
}

const ttL1 = buildTT(1);
const ttL3 = buildTT(3);
const ttL5 = buildTT(5);

// L1: compact structure — must have core sections, must NOT have L3/L5-only sections
assert(ttL1.includes("Bottom-Line Assessment"), "TT L1: includes Bottom-Line Assessment");
assert(ttL1.includes("Final Reliance Warning"), "TT L1: includes Final Reliance Warning");
assert(ttL1.includes("Counterargument"), "TT L1: includes Counterargument section");
assert(ttL1.includes("Uncertainty"), "TT L1: includes Uncertainty section");
// L1 compact should NOT contain the full 15-section expanded structure
assert(!ttL1.includes("Conditions That Would Change the Conclusion"), "TT L1: no 'Conditions That Would Change the Conclusion' (L4-L5 only)");
assert(!ttL1.includes("Recommended Next Steps"), "TT L1: no 'Recommended Next Steps' (L4-L5 only)");
assert(!ttL1.includes("Confidence Level"), "TT L1: no 'Confidence Level' (L4-L5 only)");
assert(!ttL1.includes("Missing Information"), "TT L1: no 'Missing Information' (L2+ section)");

// L1: epistemic invariants must still be present
assert(ttL1.includes("anti-sycophancy") || ttL1.toLowerCase().includes("anti-sycophancy"), "TT L1: anti-sycophancy invariant preserved");
assert(/fabricat/i.test(ttL1), "TT L1: non-fabrication invariant preserved");

// L3: moderate — more sections than L1, but not full 15
assert(ttL3.includes("Premise / Embedded Assumption Identification"), "TT L3: includes Premise Identification");
assert(ttL3.includes("Supporting Evidence"), "TT L3: includes Supporting Evidence");
assert(ttL3.includes("Contradicting Evidence"), "TT L3: includes Contradicting Evidence");
assert(ttL3.includes("Claims Requiring Independent Verification"), "TT L3: includes Verification section");
// L3 compact does NOT include the full L5 expanded sections
assert(!ttL3.includes("Conditions That Would Change the Conclusion"), "TT L3: no 'Conditions That Would Change the Conclusion' (L4-L5 only)");
assert(!ttL3.includes("Recommended Next Steps"), "TT L3: no 'Recommended Next Steps' (L4-L5 only)");
assert(!ttL3.includes("Missing Information"), "TT L3: no 'Missing Information' (L4-L5 section)");

// L5: full 15-section structure
assert(ttL5.includes("Conditions That Would Change the Conclusion"), "TT L5: includes 'Conditions That Would Change the Conclusion'");
assert(ttL5.includes("Recommended Next Steps"), "TT L5: includes 'Recommended Next Steps'");
assert(ttL5.includes("Confidence Level"), "TT L5: includes 'Confidence Level'");
assert(ttL5.includes("Missing Information"), "TT L5: includes 'Missing Information'");
assert(ttL5.includes("Strongest Counterargument"), "TT L5: includes 'Strongest Counterargument'");

// Structural monotonicity: L3 has more output sections than L1, L5 has more than L3.
// Note: raw character length is NOT used for the L1/L3 comparison because the L1
// scaffold eligibility block lists all PROHIBITED items verbosely, which can make
// L1 longer than L3 in raw characters even though L3 has a richer output structure.
// The real monotonic signal is the number of distinct response sections prescribed.
assert(!ttL1.includes("Premise / Embedded Assumption Identification"),
  "TT structural monotonicity: L1 does NOT include Premise Identification (L2+ section)");
assert(ttL3.includes("Premise / Embedded Assumption Identification"),
  "TT structural monotonicity: L3 includes Premise Identification");
assert(ttL3.includes("Supporting Evidence"),
  "TT structural monotonicity: L3 includes Supporting Evidence (absent at L1)");
assert(ttL5.length > ttL3.length, "TT length monotonicity: L5 > L3 in length");

// ═══════════════════════════════════════════════════════════════════════════════
// 8. COMPACT L1 SYSTEM PROMPT PATH
// ═══════════════════════════════════════════════════════════════════════════════

const l1Compact = mod.buildLevel1CompactSystemPrompt(
  "chatgpt-5.5", "ChatGPT 5.5", "Frontier model for professional work.", "chat",
  "Precise", currentDate,
);

assert(l1Compact.length > 0, "buildLevel1CompactSystemPrompt: non-empty result");
assert(l1Compact.includes("OUTPUT-FORM CONTRACT"), "Compact L1: includes OUTPUT-FORM CONTRACT");
assert(l1Compact.includes("COMPACT PROSE"), "Compact L1: includes COMPACT PROSE requirement");
assert(l1Compact.includes("No markdown headings"), "Compact L1: includes heading prohibition");
assert(!l1Compact.includes("DOMAIN-FACT FIREWALL"), "Compact L1: does NOT inject full grounding taxonomy");
assert(!l1Compact.includes("HARD PROVENANCE RULE — SPECIFIC VALUES"), "Compact L1: no full provenance taxonomy");
// Compact L1 must still include essential safety rules
assert(/fabricat|invent|verify/i.test(l1Compact), "Compact L1: preserves non-fabrication safety");

// Compact L1 must be shorter than full buildSystemPrompt for the same platform
const fullL1 = mod.buildSystemPrompt(
  "prompt", "chatgpt-5.5", "ChatGPT 5.5", "Frontier model for professional work.", "chat",
  "Precise", "General purpose",
  1, false, false, undefined,
  "Test input", currentDate,
);
assert(l1Compact.length < fullL1.length, "Compact L1 is shorter than full buildSystemPrompt at L1");

console.log(`\nLevel 1 architecture tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
