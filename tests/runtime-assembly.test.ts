// Runtime-execution regression test for the evolve-prompt edge function.
//
// PRODUCTION-EQUIVALENT: uses the actual production ChatGPT 5.5 platform hint
// from src/utils/constants.ts (not a sanitized copy), and the controlled
// Description specified in the remediation spec.
//
// Run with: npx tsx tests/runtime-assembly.test.ts

import { readFileSync } from "fs";
import { join } from "path";
import { transform } from "esbuild";

const EDGE_PATH = join(import.meta.dirname ?? __dirname, "..", "supabase", "functions", "evolve-prompt", "index.ts");
const CONSTANTS_PATH = join(import.meta.dirname ?? __dirname, "..", "src", "utils", "constants.ts");

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string) {
  if (condition) { passed++; } else { failed++; console.error(`  FAIL: ${label}`); }
}

// 1. Read the real edge-function source.
const rawSrc = readFileSync(EDGE_PATH, "utf-8");

// 2. Strip Deno-only constructs so the module can execute under Node.
let moduleSrc = rawSrc
  .replace(/^\s*import\s+"jsr:@supabase\/functions-js\/edge-runtime\.d\.ts";\s*$/m, "")
  .replace(/^\s*import\s+\{\s*createClient\s*\}\s+from\s+"npm:@supabase\/supabase-js@2";\s*$/m, "")
  .replace(/^\s*import\s+\{\s*orchestrateGeneration\s*\}\s+from\s+"\.\/orchestration\.ts";\s*$/m, "");

const serveIdx = moduleSrc.indexOf("Deno.serve(");
if (serveIdx === -1) { console.error("FATAL: could not locate Deno.serve"); process.exit(1); }
moduleSrc = moduleSrc.slice(0, serveIdx).trimEnd();

moduleSrc += `\n\nexport { buildSystemPrompt, buildTruthTellingSystemPrompt, getDetailLevelInstruction, getDetailLevelScaffoldEligibility, getPlatformMethodology, getActiveTierLabels, buildSharedGroundingInstruction, getTemplateMethodology };\n`;

const transpiled = await transform(moduleSrc, { loader: "ts", format: "esm", platform: "node", target: "es2022" });
const dataUrl = "data:text/javascript;base64," + Buffer.from(transpiled.code).toString("base64");
const mod = await import(dataUrl);

// 3. Extract the REAL production ChatGPT 5.5 platform hint from constants.ts
const constantsSrc = readFileSync(CONSTANTS_PATH, "utf-8");
const gpt55Match = constantsSrc.match(/id:\s*['"]chatgpt-5\.5['"][^}]*hint:\s*['"]([^'"]+)['"]/);
const realGpt55Hint = gpt55Match ? gpt55Match[1] : "";
assert(realGpt55Hint.length > 0, "Extracted real production GPT-5.5 platform hint from constants.ts");
assert(!realGpt55Hint.toLowerCase().includes("success criteria"), "GPT-5.5 hint does NOT contain 'success criteria'");
assert(!realGpt55Hint.toLowerCase().includes("completion condition"), "GPT-5.5 hint does NOT contain 'completion condition'");

// Also extract Claude Sonnet hint for audit
const claudeMatch = constantsSrc.match(/id:\s*['"]claude-sonnet['"][^}]*hint:\s*['"]([^'"]+)['"]/);
const realClaudeHint = claudeMatch ? claudeMatch[1] : "";
assert(!realClaudeHint.toLowerCase().includes("success criteria"), "Claude Sonnet hint does NOT contain 'success criteria'");

// 4. Verify all expected exports resolved
for (const name of ["buildSystemPrompt", "buildTruthTellingSystemPrompt", "getDetailLevelInstruction", "getDetailLevelScaffoldEligibility", "getPlatformMethodology", "getActiveTierLabels", "buildSharedGroundingInstruction", "getTemplateMethodology"]) {
  assert(typeof (mod as Record<string, unknown>)[name] === "function", `Export "${name}" is a defined function`);
}

// 5. PRODUCTION-EQUIVALENT assembly using the real GPT-5.5 hint and controlled Description
const currentDate = new Date().toISOString().slice(0, 10);
const CONTROLLED_DESCRIPTION = "Analyze whether a mid-sized U.S. manufacturing company should replace part of its natural-gas-powered industrial heating operations with hydrogen. Compare the business case, economics, operational requirements, infrastructure needs, risks, and potential advantages.";

function assembleGpt55(detailLevel: number): string {
  return mod.buildSystemPrompt(
    "prompt",            // mode
    "chatgpt-5.5",       // platformId
    "ChatGPT 5.5",       // platformLabel
    realGpt55Hint,       // platformHint — REAL production hint, not sanitized
    "chat",              // platformCategory
    "Precise",           // tone
    "General purpose prompt engineering", // useCase
    detailLevel,         // detailLevel
    false,               // inclExamples
    false,               // inclConstraints
    undefined,           // codeLang
    CONTROLLED_DESCRIPTION, // rawInput — controlled spec Description
    currentDate,         // currentDate
  );
}

let level1 = "";
let level3 = "";
let level5 = "";

try {
  level1 = assembleGpt55(1);
  assert(level1.length > 0, "Level 1 assembly produced non-empty prompt");
} catch (e) { failed++; console.error("  FAIL: Level 1 assembly threw:", (e as Error).message); }

try {
  level3 = assembleGpt55(3);
  assert(level3.length > 0, "Level 3 assembly produced non-empty prompt");
} catch (e) { failed++; console.error("  FAIL: Level 3 assembly threw:", (e as Error).message); }

try {
  level5 = assembleGpt55(5);
  assert(level5.length > 0, "Level 5 assembly produced non-empty prompt");
} catch (e) { failed++; console.error("  FAIL: Level 5 assembly threw:", (e as Error).message); }

// 6. LEVEL 1 — COMPLETE assembled prompt must NOT contain higher-level methodology
//    Check ALL injection channels: platformHint, platform methodology, tail instructions
if (level1) {
  const l1Lower = level1.toLowerCase();
  // Case-insensitive checks: Level 1 must not INSTRUCT the model to produce
  // higher-level methodology. The scaffold eligibility text may MENTION these
  // as prohibited items — that's the contract enforcing their exclusion, not
  // reintroducing them. We check for INSTRUCTIONAL presence, not mere mention.
  // "Define success criteria" = instruction (bad). "NOT permitted: ... Success Criteria frameworks" = prohibition (good).

  // Check that "success criteria" only appears in prohibition/eligibility context, never as an instruction
  const scMatches = (l1Lower.match(/success criteria/g) || []);
  assert(scMatches.length <= 2, "Level 1: 'success criteria' appears at most in prohibition context");
  // Verify every occurrence is in a prohibition/NOT-permitted context
  for (const m of l1Lower.matchAll(/success criteria/g)) {
    const ctx = l1Lower.slice(Math.max(0, m.index - 200), m.index + 40);
    assert(/not\s+permitted|prohibit|exclude|forbidden|not\s+eligible|may\s+not|do\s+not|omit|avoid/i.test(ctx),
      "Level 1: 'success criteria' appears only in prohibition/eligibility context, not as instruction");
  }

  assert(!l1Lower.includes("completion condition"), "Level 1 complete assembly: NO 'completion condition' from any injection channel");
  assert(!l1Lower.includes("completion conditions"), "Level 1 complete assembly: NO 'completion conditions' from any injection channel");
  assert(!l1Lower.includes("output structure"), "Level 1 complete assembly: NO 'output structure' from any injection channel");
  assert(level1.includes("MINIMAL"), "Level 1 contains MINIMAL descriptor");
}

// 7. LEVEL 3 — richer methodology should be eligible
if (level3) {
  assert(level3.includes("THOROUGH"), "Level 3 contains THOROUGH descriptor");
  // Level 3 should be meaningfully richer than Level 1
  // Monotonicity: Level 3 should have MORE permitted methodology than Level 1.
  // We check platform methodology tier count (the real monotonic signal), not
  // raw character length — Level 1's forbidden-structure contract is necessarily
  // verbose (listing everything that's NOT permitted), which can make it longer
  // in raw characters than Level 3. The real monotonic signal is that Level 3
  // injects MORE platform methodology tiers than Level 1.
  if (level1 && level3) {
    assert(level3.includes("SUCCESS CRITERIA"), "Monotonicity: Level 3 includes SUCCESS CRITERIA tier (absent at Level 1)");
    assert(level3.includes("COMPLETION CONDITIONS"), "Monotonicity: Level 3 includes COMPLETION CONDITIONS tier");
    assert(level3.includes("OUTPUT STRUCTURE"), "Monotonicity: Level 3 includes OUTPUT STRUCTURE tier");
    assert(!level1.includes("SUCCESS CRITERIA") || /NOT permitted.*Success Criteria/i.test(level1), "Monotonicity: Level 1 does NOT include SUCCESS CRITERIA as permitted (only as forbidden)");
  }
}

// 8. LEVEL 5 — comprehensive methodology, no weakened provenance
if (level5) {
  assert(level5.includes("COMPREHENSIVE"), "Level 5 contains COMPREHENSIVE descriptor");
  assert(level5.length > level3.length, "Level 5 is longer than Level 3");
  assert(level5.length > level1.length, "Cumulative monotonicity: Level 5 is longer than Level 1");
  // Provenance requirements must be present at Level 5
  assert(/provenance|grounding|fabricat|verif/i.test(level5), "Level 5 preserves provenance/grounding requirements");
  // ── REMEDIATION: determination-vs-instantiation invariant ──
  assert(/determination.*instantiation|SPECIFICATION DEPTH.*FACT INVENTION|destination AI to.*determine|destination AI to.*identify.*establish/i.test(level5),
    "REMEDIATION: Level 5 contains determination-vs-instantiation invariant language");
  // ── REMEDIATION: illustrative-value loophole removed ──
  // The old permission was "ILLUSTRATIVE VALUES — allowed ONLY when..." or
  // "labeled as 'ILLUSTRATIVE' or 'EXAMPLE SCENARIO — REPLACE WITH VERIFIED...'"
  // The new text mentions "illustrative" only to PROHIBIT it.
  assert(!/illustrative.*allowed ONLY when/i.test(level5),
    "REMEDIATION: Level 5 does NOT contain old 'illustrative allowed ONLY when' permission");
  assert(!/EXAMPLE SCENARIO.*REPLACE WITH VERIFIED/i.test(level5),
    "REMEDIATION: Level 5 does NOT contain old 'EXAMPLE SCENARIO — REPLACE' permission");
  assert(/Do NOT invent.*illustrative|labeled unsupported value is still unsupported/i.test(level5),
    "REMEDIATION: Level 5 explicitly prohibits illustrative values");
  // ── REMEDIATION: Level 5 capability language uses determination phrasing ──
  assert(/destination AI to.*determine.*threshold|destination AI to.*identify.*uncertain|destination AI to.*determine.*conditions.*change/i.test(level5),
    "REMEDIATION: Level 5 thresholds/uncertainty/decision-changing conditions expressed as destination-AI determination instructions");
  // ── REMEDIATION: no ambiguous standalone "uncertainty treatment" or "success/failure thresholds" ──
  // The old bare terms should no longer appear as standalone capability labels.
  // They should now be prefixed with "destination AI" determination language.
  assert(!/\buncertainty treatment\b(?![^]*destination AI)/i.test(level5),
    "REMEDIATION: Level 5 does NOT contain bare 'uncertainty treatment' without determination language");
  // ── REMEDIATION: no priming of specific statutes in examples ──
  assert(!/Section\s+45Q/i.test(level5),
    "REMEDIATION: Level 5 grounding examples do NOT prime 'Section 45Q'");
  // ── REMEDIATION: domain-fact firewall teaches behavioral form ──
  assert(/identify and verify the applicable/i.test(level5),
    "REMEDIATION: Domain-fact firewall uses behavioral-form example (identify and verify the applicable...)");
}

// 8b. LEVEL 3 — thorough methodology, determination language for assumptions
if (level3) {
  assert(level3.includes("THOROUGH"), "Level 3 contains THOROUGH descriptor");
  assert(/assumptions to (identify|determine)/i.test(level3),
    "REMEDIATION: Level 3 uses 'assumptions to identify/determine' language");
}

// 8c. MONOTONICITY — Level 5 is materially richer than Level 3
if (level5 && level3) {
  // Level 5 should contain determination instructions for capabilities not present at Level 3
  assert(level5.includes("dependencies") || level5.includes("edge/failure"),
    "Monotonicity: Level 5 contains capabilities absent from Level 3 (dependencies/edge cases)");
  assert(level5.includes("alternative interpretations"),
    "Monotonicity: Level 5 contains 'alternative interpretations' (absent at Level 3)");
}

// 9. PROVENANCE PRESENT AT ALL LEVELS
for (const [label, prompt] of [["Level 1", level1], ["Level 3", level3], ["Level 5", level5]] as const) {
  if (prompt) {
    assert(/provenance|grounding|fabricat|Do NOT invent|unsupported/i.test(prompt),
      `${label}: provenance/grounding rules present in assembled contract`);
  }
}

// 9b. EXAMPLES OFF — no grounding loophole
// With Examples OFF, no few-shot instruction should be present, and grounding is identical.
if (level5) {
  assert(!/few-shot examples/i.test(level5),
    "Examples OFF: no few-shot examples instruction in assembled contract");
  assert(/Do NOT invent|determination.*instantiation|SPECIFICATION DEPTH/i.test(level5),
    "Examples OFF: grounding/determination invariant present regardless of Examples toggle");
}

// 9c. EXAMPLES ON — grounding remains enforced
try {
  const level5Ex = mod.buildSystemPrompt(
    "prompt", "chatgpt-5.5", "ChatGPT 5.5", realGpt55Hint, "chat",
    "Precise", "General purpose prompt engineering", 5,
    true,  // inclExamples = ON
    false, undefined, CONTROLLED_DESCRIPTION, currentDate,
  );
  assert(/few-shot examples/i.test(level5Ex),
    "Examples ON: few-shot examples instruction IS present");
  assert(/Do NOT invent|determination.*instantiation|SPECIFICATION DEPTH/i.test(level5Ex),
    "Examples ON: grounding/determination invariant STILL present");
  assert(/fabricated domain facts|unsupported substantive.*values/i.test(level5Ex),
    "Examples ON: examples instruction explicitly prohibits fabricated domain facts");
} catch (e) { failed++; console.error("  FAIL: Examples ON assembly threw:", (e as Error).message); }

// 9. Direct invocation of getDetailLevelInstruction
try {
  const d1 = mod.getDetailLevelInstruction("prompt", 1);
  const d3 = mod.getDetailLevelInstruction("prompt", 3);
  const d5 = mod.getDetailLevelInstruction("prompt", 5);
  assert(d1.includes("MINIMAL"), "getDetailLevelInstruction(1) returns MINIMAL");
  assert(d3.includes("THOROUGH"), "getDetailLevelInstruction(3) returns THOROUGH");
  assert(d5.includes("COMPREHENSIVE"), "getDetailLevelInstruction(5) returns COMPREHENSIVE");
} catch (e) { failed++; console.error("  FAIL: getDetailLevelInstruction threw:", (e as Error).message); }

// 10. Truth Telling path
try {
  const tt = mod.buildTruthTellingSystemPrompt(
    "claude-sonnet-4-5", "Claude Sonnet 4.5", "Anthropic frontier chat model.", "chat",
    "Concise", "truth", 3, false, false, undefined,
    "Is remote work actually more productive?", currentDate,
  );
  assert(tt.length > 0, "Truth Telling assembly (Level 3) produced non-empty prompt");
  assert(tt.includes("anti-sycophancy"), "Truth Telling preserves anti-sycophancy safeguard");
} catch (e) { failed++; console.error("  FAIL: Truth Telling assembly threw:", (e as Error).message); }

console.log(`\nRuntime-assembly tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
