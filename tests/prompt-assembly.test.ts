// Deterministic prompt-assembly tests for the evolve-prompt edge function.
// These verify ASSEMBLED INSTRUCTIONS, not stochastic LLM outputs.
// Run with: npx tsx tests/prompt-assembly.test.ts
//
// The edge function is a Deno module that cannot be imported by Node directly.
// These tests assert against the source file text for the presence/absence of
// the semantic markers that define correct structural assembly.

import { readFileSync } from "fs";
import { join } from "path";

const EDGE_PATH = join(
  import.meta.dirname ?? __dirname,
  "..",
  "supabase",
  "functions",
  "evolve-prompt",
  "index.ts",
);

const src = readFileSync(EDGE_PATH, "utf-8");

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string) {
  if (condition) {
    passed++;
  } else {
    failed++;
    console.error(`  FAIL: ${label}`);
  }
}

function assertContains(needle: string, label: string) {
  assert(src.includes(needle), label);
}

function assertNotContains(needle: string, label: string) {
  assert(!src.includes(needle), label);
}

// ── Level-scoped platform methodology exists ────────────────────────
assertContains("GPT55_TIERS: PlatformTier[]", "GPT-5.5 tier registry exists");
assertContains("CLAUDE_TIERS: PlatformTier[]", "Claude tier registry exists");
assertContains("getPlatformMethodology", "Level-scoped methodology function exists");
assertContains("getActiveTierLabels", "Diagnostic tier-label function exists");
assertContains("PlatformTier", "PlatformTier type defined");

// ── Old monolithic platform blocks removed ──────────────────────────
assertNotContains("const gpt55Principles", "Old monolithic gpt55Principles removed");
assertNotContains("const claudePrinciples", "Old monolithic claudePrinciples removed");

// ── Tier structure: cumulative filtering ────────────────────────────
assertContains("minLevel: 1", "Tier minLevel=1 exists");
assertContains("minLevel: 2", "Tier minLevel=2 exists");
assertContains("minLevel: 3", "Tier minLevel=3 exists");
assertContains("minLevel: 4", "Tier minLevel=4 exists");
assertContains("minLevel: 5", "Tier minLevel=5 exists");
assertContains(
  "tiers.filter((t) => t.minLevel <= detailLevel)",
  "Tier filtering logic: only eligible tiers injected",
);

// ── Positional primacy ───────────────────────────────────────────────
assertContains("detailLevelContract", "detailLevelContract variable exists");
assertContains("tailInstructions", "tailInstructions variable exists");

// GPT-5.5 block: detailLevelContract BEFORE platformMethodology
const gpt55Idx = src.indexOf("// ── GPT-5.5 / CHATGPT 5.5");
const claudeIdx = src.indexOf("// ── CLAUDE FAMILY");
const gpt55Block = src.substring(gpt55Idx, claudeIdx);
assert(
  gpt55Block.indexOf("${detailLevelContract}") < gpt55Block.indexOf("${platformMethodology}"),
  "GPT-5.5: detailLevelContract before platformMethodology (positional primacy)",
);
assert(
  gpt55Block.includes("${tailInstructions}") && !gpt55Block.includes("${baseInstructions}"),
  "GPT-5.5: uses tailInstructions, not baseInstructions",
);

// Claude block: detailLevelContract BEFORE platformMethodology
const stdChatIdx = src.indexOf("// ── STANDARD CHAT MODELS (default)");
const claudeBlock = src.substring(claudeIdx, stdChatIdx);
assert(
  claudeBlock.indexOf("${detailLevelContract}") < claudeBlock.indexOf("${platformMethodology}"),
  "Claude: detailLevelContract before platformMethodology (positional primacy)",
);
assert(
  claudeBlock.includes("${tailInstructions}") && !claudeBlock.includes("${baseInstructions}"),
  "Claude: uses tailInstructions, not baseInstructions",
);

// ── Detail Level contracts ───────────────────────────────────────────
assertContains("DETAIL_LEVEL_MONOTONICITY_PREAMBLE", "Monotonicity preamble exists");
assertContains("DETAIL_LEVEL_PRECEDENCE", "Precedence hierarchy exists");
assertContains("getDetailLevelScaffoldEligibility", "Scaffold eligibility function exists");

// ── Level 1 hard structural contract ─────────────────────────────────
assertContains("LEVEL 1 (MINIMAL) — HARD STRUCTURAL CONTRACT", "Level 1 hard contract exists");
assertContains(
  "NOT permitted as system-injected structure",
  "Level 1 explicitly lists forbidden structures",
);
assertContains(
  "dedicated Destination frameworks, elaborate Success Criteria frameworks",
  "Level 1 forbids Destination/Success Criteria frameworks",
);
assertContains(
  "multi-stage analytical frameworks, detailed evidence frameworks, completion-condition frameworks",
  "Level 1 forbids analytical/evidence/completion frameworks",
);
assertContains(
  "risk-taxonomy frameworks, edge-case methodology, assumption inventories, detailed output architectures, appendices, decision matrices",
  "Level 1 forbids risk/edge-case/assumption/output/appendix/decision-matrix",
);

// ── Authority hierarchy ──────────────────────────────────────────────
assertContains("AUTHORITY HIERARCHY", "Full authority hierarchy defined");
assertContains(
  "Safety / epistemic integrity / non-fabrication",
  "Authority: safety is #1",
);
assertContains(
  "User-supplied requirements and facts",
  "Authority: user-supplied is #2",
);
assertContains(
  "Grounding / provenance contract",
  "Authority: grounding in hierarchy",
);
assertContains(
  "Grounding/provenance authority OVERRIDES Detail-Level elaboration",
  "Grounding overrides Detail Level explicitly",
);
assertContains(
  "User-requested structure is never deleted merely because Detail Level is low",
  "User-requested structure preservation rule",
);

// ── Hard provenance rule ─────────────────────────────────────────────
assertContains("HARD PROVENANCE RULE — SPECIFIC VALUES", "Hard provenance rule exists");
assertContains(
  "USER-SUPPLIED — explicitly present in the Description",
  "Provenance: user-supplied source defined",
);
assertContains(
  "CONFIG-SUPPLIED — explicitly selected in PromptStudios CONFIG",
  "Provenance: config-supplied source defined",
);
assertContains(
  "TEMPLATE-AUTHORITATIVE",
  "Provenance: template-authoritative source defined",
);
assertContains(
  "DETERMINISTIC — directly derived from user-supplied information",
  "Provenance: deterministic source defined",
);
assertContains(
  "DO NOT instantiate the value as a factual or default requirement",
  "Provenance: values without source are forbidden",
);

// ── Domain-fact firewall ─────────────────────────────────────────────
assertContains("DOMAIN-FACT FIREWALL", "Domain-fact firewall exists");
assertContains(
  "DO NOT confidently instantiate specific domain facts",
  "Domain-fact firewall forbids confident instantiation",
);
assertContains(
  "tax-code sections, current incentive amounts, regulatory deadlines",
  "Domain-fact firewall covers tax/legal/regulatory facts",
);
assertContains(
  "BAD: Applying or assuming a specific statute",
  "Domain-fact firewall has behavioral-form bad example",
);
assertContains(
  "GOOD: Instructing the destination AI to identify and verify",
  "Domain-fact firewall has behavioral-form good example",
);

// ── No domain-specific guessing ──────────────────────────────────────
assertContains("NO DOMAIN-SPECIFIC GUESSING", "No-guessing rule exists");
assertContains(
  "prefer a descriptive placeholder over guessing",
  "Placeholder-over-guessing rule exists",
);
assertContains(
  "the applicable federal clean-hydrogen incentive",
  "Good descriptive placeholder example exists",
);
assertContains(
  "an appropriate corporate discount rate based on the company's hurdle rate",
  "Good discount-rate placeholder example exists",
);

// ── Determination-vs-instantiation invariant (replaces old illustrative values) ──
assertContains("DETERMINATION-vs-INSTANTIATION INVARIANT", "Determination-vs-instantiation invariant exists");
assertContains(
  "SPECIFICATION DEPTH ≠ FACT INVENTION",
  "Invariant states specification depth is not fact invention",
);
assertContains(
  "labeled unsupported value is still unsupported",
  "Labeled unsupported values are explicitly prohibited",
);
assertContains(
  "greater completeness should cause the prompt to identify MORE VARIABLES THAT REQUIRE DETERMINATION",
  "Higher Detail Level = more variables to determine, not more invented values",
);

// ── Temporal grounding ───────────────────────────────────────────────
assertContains("TEMPORAL GROUNDING", "Temporal grounding exists");
assertContains(
  "Do NOT inject time-bound assumptions",
  "Temporal grounding forbids stale dates",
);
assertContains(
  "new Date().toISOString().slice(0, 10)",
  "Current date computed dynamically",
);
assertNotContains('currentDate = "2025"', "No hard-coded 2025");
assertNotContains('currentDate = "2026"', "No hard-coded 2026");

// ── CONFIG independence ──────────────────────────────────────────────
assertContains(
  "inclExamples\n    ? \"Include few-shot examples",
  "Include Examples boolean-gated",
);
assertContains(
  "fabricated domain facts",
  "Examples instruction prohibits fabricated domain facts",
);
assertContains(
  "inclConstraints\n    ? \"Include a clear Constraints",
  "Add Constraints boolean-gated",
);
assertContains(
  "Detail Level never forces the Include Examples or Add Constraints features",
  "Monotonicity confirms CONFIG independence",
);
// The monotonicity preamble text may have been split across the constant. Also check for partial.
assert(
  src.includes("Detail Level never forces") || src.includes("Detail Level never forces the Include Examples"),
  "Monotonicity preamble: CONFIG independence wording present",
);

// ── Template conditionality ──────────────────────────────────────────
assertContains(
  "templateMethodology ? templateMethodology",
  "Template methodology conditional",
);

// ── Mode contracts preserved ─────────────────────────────────────────
assertContains("buildTruthTellingSystemPrompt", "Truth Telling builder exists");
assertContains("anti-sycophancy", "Truth Telling anti-sycophancy safeguard");
assertContains("reverse", "Reverse mode referenced");
assertContains("agentic", "Code agentic autonomy referenced");

// ── No stale hard-coded domain facts ─────────────────────────────────
assertNotContains("45V", "No 45V hard-coding");
// 45Q should no longer appear in the system prompt at all — the domain-fact
// firewall BAD example was de-primed to use generic behavioral form.
assert(!src.includes('45Q'), "45Q does not appear anywhere in system prompt (de-primed)");
assertContains(
  "instruct the destination AI to identify the premise and test it",
  "Hydrogen premise example correctly framed",
);

// ── Level 1 tier content: only invariants, no scaffolding categories ──
// The Level 1 tier should mention OUTCOME-DIRECTED, AUTONOMY, TOOLS,
// NO HIDDEN CoT, ATTACHMENTS, EVIDENCE STANDARDS but NOT Success Criteria,
// Completion Conditions, or Output Structure (those are Level 3+).
//
// We verify this by checking the tier content structure:
// The minLevel=1 content should NOT contain "SUCCESS CRITERIA" or
// "COMPLETION CONDITIONS" or "OUTPUT STRUCTURE" as category headers.

// Find the GPT-5.5 minLevel=1 tier content
const gpt55Tier1Match = src.match(/minLevel: 1,\s*content: `GPT-5\.5 platform invariants[\s\S]*?`/);
assert(gpt55Tier1Match !== null, "GPT-5.5 Level 1 tier content found");
if (gpt55Tier1Match) {
  const tier1 = gpt55Tier1Match[0];
  assert(tier1.includes("OUTCOME-DIRECTED"), "L1 tier: outcome-directed guidance");
  assert(tier1.includes("AUTONOMY"), "L1 tier: autonomy guidance");
  assert(tier1.includes("TOOLS"), "L1 tier: tools guidance");
  assert(tier1.includes("EVIDENCE STANDARDS"), "L1 tier: evidence standards");
  assert(!tier1.includes("SUCCESS CRITERIA"), "L1 tier: NO success criteria");
  assert(!tier1.includes("COMPLETION CONDITIONS"), "L1 tier: NO completion conditions");
  assert(!tier1.includes("OUTPUT STRUCTURE"), "L1 tier: NO output structure");
  assert(!tier1.includes("MAXIMUM COMPLETENESS"), "L1 tier: NO maximum completeness");
}

// Find the Claude minLevel=1 tier content
const claudeTier1Match = src.match(/minLevel: 1,\s*content: `Claude platform invariants[\s\S]*?`/);
assert(claudeTier1Match !== null, "Claude Level 1 tier content found");
if (claudeTier1Match) {
  const tier1c = claudeTier1Match[0];
  assert(tier1c.includes("OUTCOME-OVER-PROCESS"), "Claude L1: outcome-over-process");
  assert(tier1c.includes("AUTONOMY"), "Claude L1: autonomy");
  assert(!tier1c.includes("SUCCESS CRITERIA"), "Claude L1: NO success criteria");
  assert(!tier1c.includes("COMPLETION CRITERIA"), "Claude L1: NO completion criteria");
  assert(!tier1c.includes("MAXIMUM COMPLETENESS"), "Claude L1: NO maximum completeness");
}

// ── Level 3 tier content: includes success criteria + completion + output ──
const gpt55Tier3Match = src.match(/minLevel: 3,\s*content: `GPT-5\.5 Level 3\+ guidance[\s\S]*?`/);
assert(gpt55Tier3Match !== null, "GPT-5.5 Level 3 tier content found");
if (gpt55Tier3Match) {
  const tier3 = gpt55Tier3Match[0];
  assert(tier3.includes("SUCCESS CRITERIA"), "L3 tier: success criteria present");
  assert(tier3.includes("COMPLETION CONDITIONS"), "L3 tier: completion conditions present");
  assert(tier3.includes("OUTPUT STRUCTURE"), "L3 tier: output structure present");
}

// ── Level 5 tier content: maximum completeness ───────────────────────
const gpt55Tier5Match = src.match(/minLevel: 5,\s*content: `GPT-5\.5 Level 5 guidance[\s\S]*?`/);
assert(gpt55Tier5Match !== null, "GPT-5.5 Level 5 tier content found");
if (gpt55Tier5Match) {
  const tier5 = gpt55Tier5Match[0];
  assert(tier5.includes("MAXIMUM COMPLETENESS"), "L5 tier: maximum completeness present");
  assert(tier5.includes("Do NOT self-compress"), "L5 tier: self-compression forbidden");
}

// ── Perplexity stale date cleanup ────────────────────────────────────
const perplexityPath = join(
  import.meta.dirname ?? __dirname,
  "..",
  "src",
  "utils",
  "platformOptimizations.ts",
);
const perplexitySrc = readFileSync(perplexityPath, "utf-8");
assert(!perplexitySrc.includes('"in 2025"'), "Perplexity: no 'in 2025' stale date");
assert(
  perplexitySrc.includes("as of [current date]") || perplexitySrc.includes("current month/year"),
  "Perplexity: uses dynamic date language",
);

// ── Summary ──────────────────────────────────────────────────────────
console.log(`\nPrompt-assembly tests: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
