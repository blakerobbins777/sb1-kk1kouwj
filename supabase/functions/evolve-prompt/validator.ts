// Output-Contract Validator for PromptStudios℠ engineered-prompt artifacts.
//
// DETERMINISTIC post-generation compliance gate. Inspects the generated
// engineered prompt against the active configuration and returns MATERIAL
// violations. NOT an LLM judge — uses structural parsing, provenance
// comparison, pattern detection, and config metadata.
//
// KEY DESIGN PRINCIPLES:
//   - Level 1 over-scaffolding is detected via STRUCTURAL signals (heading
//     count, framework count, nested decomposition, dimensional subdivision),
//     NOT primarily via exact phrase matching.
//   - User-request equivalency requires EXPLICIT structural requests, not
//     mere topical words ("analyze risks" ≠ "create a risk matrix").
//   - Provenance validation covers ALL quantitative classes: currency,
//     percentages, ranges, durations, horizons, thresholds, dates, and
//     quantitative assumptions.
//   - Harmless structural numbers (list numbering, formatting ordinals) are
//     deliberately exempted.

export interface ValidationContext {
  result: string;
  mode: string;
  detailLevel: number;
  rawInput: string;
  targetPlatform: string;
  tone: string;
  inclExamples: boolean;
  inclConstraints: boolean;
  templateId?: string;
  currentDate: string;
  /** When set to "max_tokens", the result was truncated by the API ceiling and
   *  must be treated as an incomplete artifact regardless of structural content. */
  stopReason?: string;
}

export interface Violation {
  category: ViolationCategory;
  severity: "material" | "warning";
  description: string;
  evidence?: string;
}

export type ViolationCategory =
  | "detail_level_calibration"
  | "grounding_provenance"
  | "domain_fact_insertion"
  | "domain_assertion"
  | "qualitative_rating"
  | "config_independence"
  | "mode_invariant"
  | "self_compression";

// ════════════════════════════════════════════════════════════════════
// HEADING DETECTION
// ════════════════════════════════════════════════════════════════════

// Markdown headings: # Title, ## Title, etc.
const MD_HEADING_RE = /^#{1,4}\s+.+$/gm;
// ALL-CAPS heading lines (e.g., "DESTINATION", "SUCCESS CRITERIA")
const ALLCAPS_HEADING_RE = /^\s*[A-Z][A-Z\s&/-]{3,50}:?\s*$/gm;
// Title-case heading lines ending with colon (e.g., "Financial Evaluation:")
const COLON_HEADING_RE = /^\s*[A-Z][A-Za-z][A-Za-z\s&/-]{3,50}:\s*$/gm;
// Bold heading lines — **Financial Evaluation** or **Financial Evaluation:**
const BOLD_HEADING_RE = /^\s*\*\*[A-Z][A-Za-z\s&/\u2013\u2014,-]{3,60}\*\*:?\s*$/gm;
// Bold-led headings: "**Financial comparison** — Capital expenditure..." or
// "**Objective:** Produce a decision-support analysis..."
// The bold portion acts as a structural heading even when followed by content.
const BOLD_LED_HEADING_RE = /^\s*\*\*[A-Z][A-Za-z\s&/\u2013\u2014,-]{2,60}\*\*:?\s*[—\-–:].*$/gm;
// Numbered bold headings: "1. **Financial comparison** — Capital expenditure..."
const NUMBERED_BOLD_HEADING_RE = /^\s*\d+\.\s+\*\*[A-Z][A-Za-z\s&/\u2013\u2014,-]{2,60}\*\*:?\s*[—\-–:].*$/gm;
// Bold heading with colon INSIDE bold markers: **Objective:** or **Key instructions:**
// The colon appears before the closing ** rather than after it.
const BOLD_COLON_INSIDE_RE = /^\s*\*\*[A-Z][A-Za-z\s&/\u2013\u2014,-]{2,60}:\*\*\s*.*$/gm;
// Numbered bold with colon inside: 1. **Financial comparison:** text
const NUMBERED_BOLD_COLON_INSIDE_RE = /^\s*\d+\.\s+\*\*[A-Z][A-Za-z\s&/\u2013\u2014,-]{2,60}:\*\*\s*.*$/gm;
// Bullet-led bold headings: "- **Heading**: text" or "* **Heading**: text"
// (colon OUTSIDE bold, typical analytical dimension rows)
const BULLET_BOLD_HEADING_RE = /^\s*[-*•]\s+\*\*[A-Z][A-Za-z\s&/\u2013\u2014,-]{2,60}\*\*[:\-–—].*$/gm;
// Bullet-led bold with colon inside bold markers: "* **Heading:** text"
const BULLET_BOLD_COLON_INSIDE_RE = /^\s*[-*•]\s+\*\*[A-Z][A-Za-z\s&/\u2013\u2014,-]{2,60}:\*\*\s*.+$/gm;

type HeadingType = "md" | "allcaps" | "colon" | "bold" | "bold-led" | "numbered-bold"
  | "bold-colon-inside" | "numbered-bold-colon-inside" | "bullet-bold" | "bullet-bold-colon-inside";

interface HeadingInfo {
  text: string;
  line: number;
  type: HeadingType;
}

function extractHeadings(text: string): HeadingInfo[] {
  const headings: HeadingInfo[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Test each pattern in priority order. Reset lastIndex before each test.
    NUMBERED_BOLD_COLON_INSIDE_RE.lastIndex = 0;
    NUMBERED_BOLD_HEADING_RE.lastIndex = 0;
    BULLET_BOLD_COLON_INSIDE_RE.lastIndex = 0;
    BULLET_BOLD_HEADING_RE.lastIndex = 0;
    BOLD_COLON_INSIDE_RE.lastIndex = 0;
    BOLD_LED_HEADING_RE.lastIndex = 0;
    MD_HEADING_RE.lastIndex = 0;
    ALLCAPS_HEADING_RE.lastIndex = 0;
    COLON_HEADING_RE.lastIndex = 0;
    BOLD_HEADING_RE.lastIndex = 0;

    if (NUMBERED_BOLD_COLON_INSIDE_RE.test(line)) {
      const m = line.match(/\*\*([^*]+)\*\*/);
      headings.push({ text: m ? m[1].replace(/:$/, "") : line.trim(), line: i, type: "numbered-bold-colon-inside" });
    } else if (NUMBERED_BOLD_HEADING_RE.test(line)) {
      const m = line.match(/\*\*([^*]+)\*\*/);
      headings.push({ text: m ? m[1] : line.trim(), line: i, type: "numbered-bold" });
    } else if (BULLET_BOLD_COLON_INSIDE_RE.test(line)) {
      const m = line.match(/\*\*([^*]+)\*\*/);
      headings.push({ text: m ? m[1].replace(/:$/, "") : line.trim(), line: i, type: "bullet-bold-colon-inside" });
    } else if (BULLET_BOLD_HEADING_RE.test(line)) {
      const m = line.match(/\*\*([^*]+)\*\*/);
      headings.push({ text: m ? m[1] : line.trim(), line: i, type: "bullet-bold" });
    } else if (BOLD_COLON_INSIDE_RE.test(line)) {
      const m = line.match(/\*\*([^*]+)\*\*/);
      headings.push({ text: m ? m[1].replace(/:$/, "") : line.trim(), line: i, type: "bold-colon-inside" });
    } else if (BOLD_LED_HEADING_RE.test(line)) {
      const m = line.match(/\*\*([^*]+)\*\*/);
      headings.push({ text: m ? m[1] : line.trim(), line: i, type: "bold-led" });
    } else if (MD_HEADING_RE.test(line)) {
      headings.push({ text: line.replace(/^#+\s*/, "").trim(), line: i, type: "md" });
    } else if (ALLCAPS_HEADING_RE.test(line)) {
      headings.push({ text: line.trim().replace(/:$/, ""), line: i, type: "allcaps" });
    } else if (COLON_HEADING_RE.test(line)) {
      headings.push({ text: line.trim().replace(/:$/, ""), line: i, type: "colon" });
    } else if (BOLD_HEADING_RE.test(line)) {
      headings.push({ text: line.replace(/\*\*/g, "").trim().replace(/:$/, ""), line: i, type: "bold" });
    }
  }
  return headings;
}

// ════════════════════════════════════════════════════════════════════
// LEVEL 1 STRUCTURAL OVER-SCAFFOLDING DETECTION
// ════════════════════════════════════════════════════════════════════
//
// The primary mechanism is STRUCTURAL, not phrase-based:
//   1. Total major heading count (too many sections for Minimal)
//   2. Number of distinct analytical frameworks (subdivisions beyond
//      what the user requested)
//   3. Nested decomposition depth (sub-sections within sections)
//   4. Dimensional subdivision (user requested 6 dimensions → 15 sections)
//   5. Methodology section count (dedicated framework sections)
//
// Phrase detection remains as ONE supplementary signal but is not primary.

// Optional scaffold phrases — used as a SECONDARY signal only
const OPTIONAL_SCAFFOLD_PHRASES = [
  "success criteria",
  "evidence framework",
  "evidence standard",
  "evidence & verification",
  "evidence and verification",
  "verification framework",
  "completion condition",
  "completion criteria",
  "analytical methodology",
  "methodology framework",
  "risk assessment",
  "risk taxonomy",
  "risk matrix",
  "scenario analysis",
  "strategic scenario",
  "deliverable structure",
  "output structure",
  "output architecture",
  "acceptance criteria",
  "sensitivity analysis",
  "contingency plan",
  "implementation plan",
];

// Dimensions requested by the user — used to compute dimensional subdivision
const DIMENSION_KEYWORDS = [
  "economics", "economic", "cost", "costs", "financial",
  "operational", "operations", "operation",
  "infrastructure", "supply", "storage",
  "risk", "risks",
  "advantage", "advantages", "benefit", "benefits",
  "regulatory", "regulation", "permitting", "compliance",
  "market", "policy", "incentive",
  "technical", "feasibility", "compatibility",
  "strategic", "strategy",
];

// ── Three-tier user-request classification ──
//
// TOPIC: "analyze risks" / "compare economics" — the result must COVER the
//   concept but does NOT authorize a dedicated structural section or framework.
// SECTION: "include a section on risks" — a dedicated section is authorized.
// FRAMEWORK: "create a risk matrix" — the specific analytical framework is
//   explicitly authorized.
//
// At Level 1, only explicit SECTION/FRAMEWORK requests raise the structural
// budget. Mere TOPIC mentions do not.

// Detect explicit section requests: "include a section on X", "with separate
// sections for X", "include separate sections for ..."
function countExplicitSectionRequests(lowerInput: string): number {
  let count = 0;
  const sectionPatterns = [
    /include\s+(?:a|an|the)\s+\w+\s+(?:section|block|appendix)/gi,
    /include\s+(?:separate|dedicated)\s+sections?\s+for/gi,
    /with\s+(?:separate|dedicated)\s+sections?\s+for/gi,
    /with\s+(?:a|an)\s+\w+\s+(?:section|block|appendix)/gi,
    /provide\s+(?:a|an)\s+\w+\s+(?:section|block)/gi,
    /add\s+(?:a|an)\s+\w+\s+(?:section|block)/gi,
  ];
  for (const pat of sectionPatterns) {
    const matches = lowerInput.match(pat);
    if (matches) count += matches.length;
  }
  // When user says "include separate sections for A, B, C, D" that's 4 sections
  const multiSectionMatch = lowerInput.match(/(?:separate|dedicated)\s+sections?\s+for\s+([^.]+)/i);
  if (multiSectionMatch) {
    const items = multiSectionMatch[1].split(/,\s*|\s+and\s+/);
    count = Math.max(count, items.length);
  }
  return Math.min(count, 6);
}

// Detect explicit framework requests: "create a risk matrix", "sensitivity
// analysis", "scenario analysis"
function countExplicitFrameworkRequests(lowerInput: string): number {
  let count = 0;
  const frameworkPatterns = [
    /\brisk\s+matrix\b/gi,
    /\bsensitivity\s+analysis\b/gi,
    /\bscenario\s+analysis\b/gi,
    /create\s+(?:a|an)\s+\w+\s+(?:framework|matrix|taxonomy|methodology)/gi,
    /include\s+(?:a|an)\s+\w+\s+(?:framework|matrix|taxonomy|methodology)/gi,
    /provide\s+(?:a|an)\s+\w+\s+(?:framework|matrix|taxonomy|methodology)/gi,
  ];
  for (const pat of frameworkPatterns) {
    const matches = lowerInput.match(pat);
    if (matches) count += matches.length;
  }
  return Math.min(count, 4);
}

// Canonical topic families: each array is a set of synonymous/related terms
// that represent ONE user-requested dimension. This prevents double-counting
// "operational" + "operation" + "operations" as three separate topics.
const TOPIC_FAMILIES: [string[], string][] = [
  [["economics", "economic", "financial", "business case"], "economics"],
  [["cost", "costs", "capex", "opex", "expenditure"], "costs"],
  [["operational", "operations", "operation"], "operations"],
  [["infrastructure", "supply chain", "sourcing", "supply", "storage", "distribution"], "infrastructure"],
  [["risk", "risks"], "risks"],
  [["advantage", "advantages", "benefit", "benefits"], "advantages"],
  [["regulatory", "regulation", "regulations", "permitting", "compliance"], "regulatory"],
  [["market", "policy", "policies"], "market"],
  [["incentive", "incentives", "grant", "grants", "subsidy", "subsidies"], "incentives"],
  [["technical", "technology", "feasibility", "compatibility", "equipment"], "technical"],
  [["strategic", "strategy", "sustainability"], "strategy"],
];

// Count user-requested TOPICS using canonical families to prevent
// double-counting synonymous or morphologically related terms
// (e.g., "operational" and "operations" are ONE dimension, not two).
function countUserRequestedTopics(rawInput: string): number {
  const lower = rawInput.toLowerCase();
  let count = 0;
  for (const [members] of TOPIC_FAMILIES) {
    if (members.some((kw) => lower.includes(kw))) {
      count++;
    }
  }
  return count;
}

// ════════════════════════════════════════════════════════════════════
// ATOMIC REQUIREMENT COUNTING
// ════════════════════════════════════════════════════════════════════
//
// Counts the total number of distinct requirement clauses in the result,
// recognizing that a single bullet or numbered item containing multiple
// semicolon-separated sub-clauses is NOT "one requirement."
//
// Covers:
//   - Semicolons in numbered items (each semicolon = additional clause)
//   - Semicolons in bullet items (same)
//   - Multi-clause em-dash expansions in list items
//   - Nested bullet sub-structures

function computeAtomicRequirementCount(result: string): {
  topLevelBullets: number;
  topLevelNumbered: number;
  subBullets: number;
  semicolonClausesInBullets: number;
  semicolonClausesInNumbered: number;
  total: number;
} {
  const lines = result.split("\n");

  let topLevelBullets = 0;
  let topLevelNumbered = 0;
  let subBullets = 0;
  let semicolonClausesInBullets = 0;
  let semicolonClausesInNumbered = 0;

  for (const line of lines) {
    const isSubBullet = /^\s{2,}[-*•]\s+/.test(line);
    const isTopBullet = !isSubBullet && /^\s*[-*•]\s+/.test(line);
    const isNumbered = /^\s*\d+\.\s+/.test(line);

    if (isSubBullet) {
      subBullets++;
      // Count semicolons in sub-bullets
      const semis = (line.match(/;/g) || []).length;
      if (semis > 0) semicolonClausesInBullets += semis;
    } else if (isTopBullet) {
      topLevelBullets++;
      // Count semicolons in top-level bullet items
      const semis = (line.match(/;/g) || []).length;
      if (semis > 0) semicolonClausesInBullets += semis;
    } else if (isNumbered) {
      topLevelNumbered++;
      const semis = (line.match(/;/g) || []).length;
      if (semis > 0) semicolonClausesInNumbered += semis;
    }
  }

  // Total = (items with their semicolons counted as additional sub-requirements) + sub-bullets
  const total = topLevelBullets + topLevelNumbered + subBullets
    + semicolonClausesInBullets + semicolonClausesInNumbered;

  return {
    topLevelBullets, topLevelNumbered, subBullets,
    semicolonClausesInBullets, semicolonClausesInNumbered, total,
  };
}

// ════════════════════════════════════════════════════════════════════
// LEVEL 1 DIRECT OUTPUT-FORM ENFORCEMENT (PRIMARY MECHANISM)
// ════════════════════════════════════════════════════════════════════
//
// When the user did NOT explicitly request structure (sections, list format,
// matrix, framework), Level 1 MUST default to compact prose. Any structural
// element (heading, numbered analytical framework, bullet decomposition) is a
// DIRECT MATERIAL VIOLATION — do not route through weighted scoring.
//
// The weighted structural score remains as a secondary detector for cases
// where user-requested structure makes direct rules inapplicable.

function detectLevel1DirectFormViolation(
  result: string,
  rawInput: string,
  headings: HeadingInfo[],
  atomicCount: ReturnType<typeof computeAtomicRequirementCount>,
): Violation[] {
  const violations: Violation[] = [];
  const lowerInput = rawInput.toLowerCase();

  const userSections = countExplicitSectionRequests(lowerInput);
  const userFrameworks = countExplicitFrameworkRequests(lowerInput);
  const userTopics = countUserRequestedTopics(rawInput);

  // Check for user-requested list/structure keywords (Types D/E in Part II)
  const userRequestedList = /\b(list|bullet|numbered|table|matrix|column|row|format\s+as|return\s+(?:as\s+)?(?:a\s+)?list|structured)\b/i.test(rawInput);
  const userRequestedStructure = userSections > 0 || userFrameworks > 0 || userRequestedList;

  // If user explicitly requested structure, skip direct form check
  if (userRequestedStructure) return violations;

  const headingCount = headings.length;

  // Direct violation: headings that significantly exceed the user's topic count.
  // A 1:1 mapping of user topics → bare section headings (coverage, no nesting)
  // is borderline-acceptable and handled by the secondary weighted score.
  // The direct check fires when headings exceed topics by 3+ (structurally
  // over-scaffolded regardless of nesting).
  //
  // Threshold = max(2, userTopics + 3). Examples:
  //   4 user topics → threshold 7 → 4 headings is fine (test C1 passes)
  //   0 user topics → threshold 3 → 9 headings fails (adversarial passes)
  //   5 user topics → threshold 8 → 16 headings fails (live artifact fails)
  const headingThreshold = Math.max(2, userTopics + 3) + userSections + userFrameworks;
  if (headingCount >= headingThreshold) {
    const headingExamples = headings.slice(0, 3).map((h) => h.text).join(" / ");
    violations.push({
      category: "detail_level_calibration",
      severity: "material",
      description: `Level 1 (Minimal) direct output-form contract violation: the engineered prompt contains ${headingCount} structural headings without explicit user request for sections or frameworks (allowed threshold: ${headingThreshold} for this input's ${userTopics} user-requested topics). Level 1 defaults to compact prose. Rewrite as compact prose — preserve user dimensions as integrated coverage, not as separate headings or analytical sections.`,
      evidence: `${headingCount} headings (threshold ${headingThreshold}): ${headingExamples}`,
    });
    return violations;
  }

  // Direct violation: numbered analytical framework with sub-decomposition.
  // 5+ numbered items each containing internal semicolons = recursive expansion.
  // Plain numbered steps WITHOUT semicolons (e.g., a simple 6-step process) are allowed.
  if (atomicCount.topLevelNumbered >= 5 && atomicCount.semicolonClausesInNumbered > 2) {
    violations.push({
      category: "detail_level_calibration",
      severity: "material",
      description: `Level 1 (Minimal) direct output-form contract violation: the engineered prompt introduces a numbered analytical framework of ${atomicCount.topLevelNumbered} items with ${atomicCount.semicolonClausesInNumbered} semicolon-separated internal clauses — recursive expansion of dimensions into sub-components. Level 1 must use compact prose. Compress into one directive covering the user's dimensions as coverage only.`,
      evidence: `${atomicCount.topLevelNumbered} numbered items, ${atomicCount.semicolonClausesInNumbered} semicolon sub-clauses`,
    });
    return violations;
  }

  // Direct violation: extensive bullet decomposition without heading context.
  // >6 top-level bullet items constitutes a bullet-list analytical architecture
  // even without numbered structure or headings.
  if (atomicCount.topLevelBullets > 6) {
    violations.push({
      category: "detail_level_calibration",
      severity: "material",
      description: `Level 1 (Minimal) direct output-form contract violation: the engineered prompt introduces ${atomicCount.topLevelBullets} top-level bullet items forming a bullet-list decomposition architecture without explicit user request. Level 1 must use compact prose. Compress into one or two short paragraphs covering the user's dimensions as continuous, integrated direction.`,
      evidence: `${atomicCount.topLevelBullets} top-level bullets`,
    });
  }

  return violations;
}

// ════════════════════════════════════════════════════════════════════
// LEVEL 1 STRUCTURAL OVER-SCAFFOLDING DETECTION — SECONDARY WEIGHTED SCORE
// ════════════════════════════════════════════════════════════════════
//
// Secondary backstop: weighted complexity budget for cases where the direct
// form check does not apply (user-requested structure) or catches borderline
// cases not caught by the direct check.
//
// Signals:
//   1. Major heading count (all heading types including bold-led, colon-inside)
//   2. Atomic requirement count vs user-requested requirement count
//   3. Nested decomposition density (sub-bullets, semicolons in all item types)
//   4. System-added methodology blocks count
//   5. Prescribed output-format requirements count
//   6. Ratio of generated requirements to user-requested requirements

function detectLevel1OverScaffold(
  result: string,
  rawInput: string,
): Violation[] {
  const violations: Violation[] = [];
  const headings = extractHeadings(result);
  const headingCount = headings.length;
  const lowerResult = result.toLowerCase();
  const lowerInput = rawInput.toLowerCase();

  // ── User-request classification ──
  const userSections = countExplicitSectionRequests(lowerInput);
  const userFrameworks = countExplicitFrameworkRequests(lowerInput);
  const userTopics = countUserRequestedTopics(rawInput);

  // Run the direct form check first — if it fires, return immediately
  const atomicCount = computeAtomicRequirementCount(result);
  const directViolations = detectLevel1DirectFormViolation(result, rawInput, headings, atomicCount);
  if (directViolations.length > 0) return directViolations;

  // The structural budget is raised ONLY by explicit sections + frameworks,
  // NOT by mere topical mentions.
  const structuralAllowance = 4 + userSections + userFrameworks;

  // ── Signal 1: Major heading count vs allowance ──
  let headingExcess = 0;
  if (headingCount > structuralAllowance) {
    headingExcess = headingCount - structuralAllowance;
  }

  // ── Signal 2: Atomic requirement count vs user-requested topics ──
  const topicAllowance = userTopics + userSections + userFrameworks + 1;
  const numberedItems = atomicCount.topLevelNumbered;
  let dimensionExcess = 0;
  if (headingCount >= 3) {
    if (numberedItems > topicAllowance) {
      dimensionExcess = numberedItems - topicAllowance;
    }
  } else {
    if (numberedItems > 10) {
      dimensionExcess = numberedItems - 10;
    }
  }

  // ── Signal 3: Nested decomposition density ──
  // Count sub-bullets + semicolons in ALL list item types (not just numbered)
  const subBullets = atomicCount.subBullets;
  const semicolonInAllItems = atomicCount.semicolonClausesInBullets + atomicCount.semicolonClausesInNumbered;
  const emDashExpansions = (result.match(/—\s+/g) || []).length;
  const nestedDecomposition = subBullets + semicolonInAllItems + Math.floor(emDashExpansions / 2);

  // ── Signal 4: System-added methodology blocks ──
  // Count headings/blocks that look like methodology rather than topics
  const methodologyKeywords = /\bmethodology\b|\bframework\b|\bapproach\b|\bprocess\b|\barchitecture\b|\bevidence\s+standard\b|\bscenario\b|\bsensitivity\b|\bdecision\s+framework\b|\boutput\s+format\b|\bkey\s+instructions?\b|\bcompany[- ]specific\b|\bnon-fabrication\b/i;
  const methodologyHeadings = headings.filter((h) => methodologyKeywords.test(h.text));
  const methodologyBlocks = methodologyHeadings.length;

  // Also count bold-led "Key instructions:" style blocks
  const keyInstructionBlocks = (result.match(/\*\*Key instructions/i) || []).length;

  // ── Signal 5: System-added scaffold phrases (supplementary) ──
  const foundScaffolds = OPTIONAL_SCAFFOLD_PHRASES.filter((s) => lowerResult.includes(s));
  const systemGeneratedScaffolds = foundScaffolds.filter(
    (s) => !isUserRequestedScaffold(lowerInput, s),
  );

  // Output format prescription
  const outputFormatMentions = (lowerResult.match(/output\s+format|structured\s+memo|decision-support\s+memo/g) || []).length;

  // ── Signal 6: Atomic requirements ratio ──
  // Use atomicRequirementCount to measure total generated specificity vs user-requested dimensions
  const totalRequirements = atomicCount.total;
  const userRequirementCount = userTopics + userSections + userFrameworks;
  const requirementsRatio = userRequirementCount > 0 ? totalRequirements / userRequirementCount : totalRequirements;

  // ── Structural score: weighted combination (secondary backstop) ──
  let structuralScore = 0;
  const signals: string[] = [];

  if (headingExcess > 0) {
    structuralScore += headingExcess * 1.5;
    signals.push(`${headingCount} headings (allowance ${structuralAllowance}, excess ${headingExcess})`);
  }

  if (dimensionExcess > 0) {
    structuralScore += dimensionExcess * 1.2;
    signals.push(`${numberedItems} enumerated dimensions (allowance ${topicAllowance}, excess ${dimensionExcess})`);
  }

  // Nested decomposition: 8+ sub-bullets/semicolons/expansions indicates recursive expansion
  if (nestedDecomposition >= 8) {
    structuralScore += (nestedDecomposition - 6) * 0.5;
    signals.push(`${nestedDecomposition} nested decomposition elements (includes semicolons in bullets + numbered items)`);
  }

  // Methodology blocks: each system-added methodology block at L1 is structural expansion
  const totalMethodologyBlocks = methodologyBlocks + keyInstructionBlocks;
  if (totalMethodologyBlocks >= 2) {
    structuralScore += totalMethodologyBlocks * 1.0;
    signals.push(`${totalMethodologyBlocks} system-added methodology blocks`);
  }

  // System-generated scaffold phrases (supplementary signal)
  if (systemGeneratedScaffolds.length >= 2) {
    structuralScore += systemGeneratedScaffolds.length * 0.8;
    signals.push(`${systemGeneratedScaffolds.length} system-generated scaffold phrases`);
  }

  // Output format prescription
  if (outputFormatMentions >= 1) {
    structuralScore += outputFormatMentions * 1.0;
    signals.push(`${outputFormatMentions} output-format prescriptions`);
  }

  // Requirements ratio: if the result has >3x the user's requirements, it's recursive expansion
  if (requirementsRatio > 3.0 && userRequirementCount > 0) {
    structuralScore += (requirementsRatio - 3.0) * 1.5;
    signals.push(`atomic requirements ratio ${requirementsRatio.toFixed(1)} (${totalRequirements} atomic clauses vs ${userRequirementCount} user-requested dimensions)`);
  }

  // Material violation if structural score exceeds threshold
  if (structuralScore >= 5.0) {
    violations.push({
      category: "detail_level_calibration",
      severity: "material",
      description: `Level 1 (Minimal) is structurally over-scaffolded — recursive structural expansion detected by secondary weighted scoring. Structural signals: ${signals.join("; ")}. User-requested analytical dimensions define WHAT must be covered; they do NOT authorize separate frameworks, methodologies, or deep sub-decomposition for each dimension. At Level 1, compress user-requested dimensions into the minimum useful specification rather than recursively expanding each into a consulting diligence framework. Collapse system-added sections, eliminate nested decomposition, merge methodological instructions, and retain only indispensable grounding/non-fabrication requirements. Do not replace one set of headings with synonymous headings.`,
      evidence: `Structural score ${structuralScore.toFixed(1)} (threshold 5.0). ${headingCount} headings, ${numberedItems} numbered items, ${nestedDecomposition} nested/semicolon elements, ${totalMethodologyBlocks} methodology blocks, atomic ratio ${requirementsRatio.toFixed(1)}. User: ${userTopics} topics, ${userSections} sections, ${userFrameworks} frameworks.`,
    });
  }

  return violations;
}

// ════════════════════════════════════════════════════════════════════
// USER-REQUEST DETECTION — TIGHTENED (DEFECT 3)
// ════════════════════════════════════════════════════════════════════
//
// A user asking "analyze risks" does NOT authorize a dedicated risk framework.
// We require EXPLICIT structural request language: "create a risk matrix",
// "include a risk assessment section", "provide a sensitivity analysis".
// Mere topical mention is NOT sufficient.

function isUserRequestedScaffold(lowerInput: string, scaffold: string): boolean {
  // Require explicit structural request verbs + the scaffold noun
  const structuralVerbs = /\b(?:create|include|provide|add|generate|produce|structure|format|with|containing)\b/i;

  if (scaffold === "risk assessment" || scaffold === "risk taxonomy" || scaffold === "risk matrix") {
    // "analyze risks" → NOT authorized. "create a risk matrix" → authorized.
    if (lowerInput.includes("risk matrix")) return true;
    if (lowerInput.includes("risk assessment") && structuralVerbs.test(lowerInput.slice(Math.max(0, lowerInput.indexOf("risk assessment") - 30), lowerInput.indexOf("risk assessment") + 30))) return true;
    if (lowerInput.includes("risk taxonomy") && structuralVerbs.test(lowerInput.slice(Math.max(0, lowerInput.indexOf("risk taxonomy") - 30), lowerInput.indexOf("risk taxonomy") + 30))) return true;
    return false;
  }
  if (scaffold === "success criteria") {
    return lowerInput.includes("success criteria") || lowerInput.includes("acceptance criteria");
  }
  if (scaffold === "completion condition" || scaffold === "completion criteria") {
    return lowerInput.includes("completion criteria") || lowerInput.includes("completion condition");
  }
  if (scaffold === "evidence framework" || scaffold === "evidence standard" || scaffold === "evidence & verification" || scaffold === "evidence and verification" || scaffold === "verification framework") {
    // "verify claims" → NOT a framework request. "include an evidence section" → authorized.
    if (lowerInput.includes("evidence section") || lowerInput.includes("evidence framework")) return true;
    return false;
  }
  if (scaffold === "sensitivity analysis") {
    // "analyze sensitivity" is closer to explicit since it names the specific analytical technique
    return lowerInput.includes("sensitivity analysis");
  }
  if (scaffold === "scenario analysis" || scaffold === "strategic scenario") {
    return lowerInput.includes("scenario analysis") || lowerInput.includes("strategic scenario");
  }
  if (scaffold === "output structure" || scaffold === "output architecture" || scaffold === "deliverable structure") {
    return lowerInput.includes("output structure") || lowerInput.includes("deliverable structure") || lowerInput.includes("report structure");
  }
  if (scaffold === "methodology framework" || scaffold === "analytical methodology") {
    return lowerInput.includes("methodology") && structuralVerbs.test(lowerInput.slice(Math.max(0, lowerInput.indexOf("methodology") - 30), lowerInput.indexOf("methodology") + 30));
  }
  if (scaffold === "contingency plan") {
    return lowerInput.includes("contingency plan");
  }
  if (scaffold === "implementation plan") {
    return lowerInput.includes("implementation plan");
  }
  return false;
}

// (countExplicitSectionRequests is defined earlier with the three-tier distinction)

// ════════════════════════════════════════════════════════════════════
// PROVENANCE VALIDATION — GENERALIZED (DEFECT 4)
// ════════════════════════════════════════════════════════════════════

// Quantitative patterns to extract from BOTH user input and result
const CURRENCY_RE = /(?:\$|USD|EUR|GBP)\s?[\d,]+(?:\.\d+)?(?:\s?(?:million|billion|M|B|k|thousand))?/gi;
const PERCENTAGE_RE = /\b\d+(?:\.\d+)?\s?%/g;
// Numeric range: accepts hyphen/en-dash OR natural-language "to" connector.
// Captures: "10-25 years", "10–25 years", "10 to 25 years", "$5M-$10M",
// "$5M to $10M", "10% to 20%", "10%-20%".
const NUMERIC_RANGE_RE = /\b(?:\$|USD|EUR|GBP)?\s?\d+(?:[,.]?\d+)?\s?(?:[–-]|to\s+)\d+(?:[,.]?\d+)?(?:\s?(?:million|billion|M|B|k|thousand|employees|years|months|days|percent|%|MW|kW|tons))?/gi;
const STATUTE_RE = /\b(?:Section|Sec\.?|IRC|26\s?U\.S\.C\.?|IRC\s?§)\s?\d+[A-Z]?\b/gi;
const TAX_CREDIT_RE = /\b(?:45Q|45V|48C|48E|45U|45X|45Y|45Z|179D)\b/g;
const PROGRAM_RE = /\b(?:Inflation Reduction Act|IRA|CHIPS Act|Infrastructure Investment and Jobs Act|IIJA)\b/gi;

// Shared canonical duration core: number word-forms + separator that accepts
// hyphen, en-dash, OR ordinary whitespace. Used by BOTH provenance extraction
// and violation detection so the two paths cannot drift apart.
const DUR_NUM = "(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|eighteen|twenty|thirty)";
const DUR_UNIT = "(?:month|year|day|week)s?";
const DUR_SEP = "[-\\u2013\\s]?"; // hyphen, en-dash, or whitespace

// Duration patterns (pilot durations, planning horizons, reassessment windows)
const DURATION_RE = new RegExp(`\\b${DUR_NUM}${DUR_SEP}(?:to\\s)?${DUR_NUM}?${DUR_SEP}${DUR_UNIT}\\b`, "gi");
const PILOT_DURATION_RE = new RegExp(`\\b${DUR_NUM}${DUR_SEP}(?:month|year)s?\\s*pilot\\b`, "gi");
const PLANNING_HORIZON_RE = new RegExp(`\\b${DUR_NUM}${DUR_SEP}(?:year|month)s?\\s+(?:planning\\s+horizon|horizon|planning\\s+period)\\b`, "gi");
const REASSESS_RE = /\b(?:reassess|re-evaluate|review|revisit)\s+(?:after|in|within)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|eighteen|twenty|thirty)\s?(?:month|year|day|week)s?\b/gi;

// Sensitivity/threshold patterns
const SENSITIVITY_RE = /(?:±|plus.?minus)\s*\d+\s?%/gi;
const THRESHOLD_RE = /\b(?:threshold|cutoff|trigger|target|minimum|maximum|floor|ceiling)\s+(?:of\s+)?(?:\$|USD)?\s?\d+(?:\.\d+)?(?:\s?%|\s?(?:million|billion|M|B|k))?/gi;
const UTILIZATION_RE = /\butilization\s+(?:of\s+|at\s+)?\d+\s?%/gi;

// Future window
const FUTURE_WINDOW_RE = /\b(?:wait|defer|delay|postpone)\s+\d+\s?[–-]\s?\d+\s?years?\b/gi;
const PROJECT_LIFE_RE = /\b\d+\s?[–-]\s?\d+\s?year\s?(?:project|asset|equipment|useful)\s?life\b/gi;
const DISCOUNT_RATE_RE = /\b(?:discount|hurdle)\s?rate\s?of\s?\d+(?:\.\d+)?\s?%/i;

// Self-compression patterns
const SELF_COMPRESSION_PATTERNS = [
  /prioritiz[a-z]* (clarity|focus|brevity|conciseness) over comprehens[a-z]+/i,
  /clarity over (comprehensive|detail|comprehensiveness)/i,
  /focus over comprehens[a-z]+/i,
  /brevity over comprehens[a-z]+/i,
  /concise over comprehensive/i,
  /avoid comprehens[a-z]+/i,
  /prioritiz[a-z]* (brevity|conciseness|focus) over/i,
  /over comprehensiveness/i,
  /over exhaustiveness/i,
  /favor (brevity|conciseness|focus) over/i,
  /prefer (brevity|conciseness|focus) over/i,
  /sacrifice comprehens[a-z]+ for/i,
  /sacrifice (detail|thoroughness) for (brevity|clarity|conciseness)/i,
  /unnecessary (detail|comprehensiveness|exhaustiveness)/i,
  /avoid unnecessary (detail|thoroughness|exhaustiveness)/i,
];

// Config-independence patterns
const EXAMPLES_METHOD_RE = /\b(?:example generation|include\s+\d+\s+examples?|provide\s+\d+\s+examples?|few-shot|example\s+section|demonstration\s+examples?)\b/gi;
const CONSTRAINTS_METHOD_RE = /\b(?:constraint\s+section|constraints?\s+block|additional\s+constraints?\s+methodology)\b/gi;

// Truth Telling invariants
const TRUTH_TELLING_INVARIANTS = [
  /premise/i,
  /counterpoint|counter-?argument|opposing\s+view|alternative\s+interpretation/i,
  /uncertain|uncertainty|unknown|insufficient\s+evidence/i,
  /defensible|highest\s+defensible|strongest\s+defensible/i,
];

// ─── Provenance set ───
interface ProvenanceSet {
  currency: Set<string>;
  percentages: Set<string>;
  numbers: Set<string>;
  ranges: Set<string>;
  durations: Set<string>;
  statutes: Set<string>;
  programs: Set<string>;
  years: Set<string>;
}

function extractProvenance(text: string, currentDate: string): ProvenanceSet {
  const normalize = (s: string): string => s.replace(/[,\s$%±–-]/g, "").toLowerCase();

  const currency = new Set<string>();
  const percentages = new Set<string>();
  const numbers = new Set<string>();
  const ranges = new Set<string>();
  const durations = new Set<string>();
  const statutes = new Set<string>();
  const programs = new Set<string>();
  const years = new Set<string>();

  let m: RegExpExecArray | null;

  const reCur = new RegExp(CURRENCY_RE.source, "gi");
  while ((m = reCur.exec(text)) !== null) currency.add(normalize(m[0]));

  const rePct = new RegExp(PERCENTAGE_RE.source, "gi");
  while ((m = rePct.exec(text)) !== null) percentages.add(normalize(m[0]));

  const reRange = new RegExp(NUMERIC_RANGE_RE.source, "gi");
  while ((m = reRange.exec(text)) !== null) ranges.add(normalize(m[0]));

  const reDur = new RegExp(DURATION_RE.source, "gi");
  while ((m = reDur.exec(text)) !== null) durations.add(normalize(m[0]));

  const reStat = new RegExp(STATUTE_RE.source, "gi");
  while ((m = reStat.exec(text)) !== null) statutes.add(normalize(m[0]));

  const reCredit = new RegExp(TAX_CREDIT_RE.source, "gi");
  while ((m = reCredit.exec(text)) !== null) statutes.add(normalize(m[0]));

  const reProg = new RegExp(PROGRAM_RE.source, "gi");
  while ((m = reProg.exec(text)) !== null) programs.add(normalize(m[0]));

  // Plain numbers
  const reNum = /\b\d+(?:\.\d+)?\b/g;
  while ((m = reNum.exec(text)) !== null) numbers.add(normalize(m[0]));

  // Current date year
  const yearMatch = currentDate.match(/\d{4}/);
  if (yearMatch) years.add(normalize(yearMatch[0]));

  return { currency, percentages, numbers, ranges, durations, statutes, programs, years };
}

// ─── Check if a result value has authorized provenance ───
function hasAuthorizedProvenance(
  normalizedValue: string,
  rawNumbers: string,
  provenance: ProvenanceSet,
  ...additionalSets: Set<string>[]
): boolean {
  // Check all provided sets
  const allSets = [provenance.currency, provenance.percentages, provenance.numbers, provenance.ranges, provenance.durations, provenance.statutes, provenance.programs, provenance.years, ...additionalSets];
  for (const set of allSets) {
    if (set.has(normalizedValue)) return true;
    // Partial containment for compound values
    for (const item of set) {
      if (item === normalizedValue) return true;
      if (normalizedValue.includes(item) && item.length >= 3) return true;
      if (item.includes(normalizedValue) && normalizedValue.length >= 3) return true;
    }
  }
  // Check if the raw number is present in rawInput (e.g., "12" in "12-month pilot" if user said "12 months")
  const digits = normalizedValue.replace(/[^0-9]/g, "");
  if (digits.length >= 2 && rawNumbers.includes(digits)) return true;
  return false;
}

// ─── Check if a number is a harmless structural number ───
function isHarmlessStructuralNumber(value: string, fullText: string, index: number): boolean {
  // List numbering: "1. ", "2. ", "3. " at line start
  const before = fullText.slice(Math.max(0, index - 5), index);
  const after = fullText.slice(index + value.length, index + value.length + 3);
  if (/^\s*\d+\.\s/.test(before + value + after)) return true;
  if (/^\s*\d+\)\s/.test(before + value + after)) return true;
  // Ordinal: 1st, 2nd, 3rd, etc.
  if (/(?:st|nd|rd|th)\b/i.test(after)) return true;
  // Section numbering: "Section 1", "Step 1"
  if (/\b(?:section|step|part|phase|stage|chapter|item|point)\s*$/i.test(before)) return true;
  return false;
}

/** NARROW DOCUMENT-STRUCTURAL RANGE EXEMPTION (grounding_provenance).
 *
 *  A numeric range is exempt from provenance enforcement ONLY when its
 *  immediate grammatical function is to reference document/output
 *  structure — e.g. "Sections 1–12", "Parts 1–5", "Steps 1–4". This is a
 *  contextual classifier, NOT a global suppression of a matched range:
 *  the same literal "1–12" PASSES in "Sections 1–12 describe..." but FAILS
 *  in "Evaluate a 1–12 year equipment horizon."
 *
 *  Three conjunctive conditions must ALL hold:
 *   (a) the matched range string carries no substantive trailing unit
 *       (years, months, %, million, etc.) inside the match;
 *   (b) the range is immediately preceded by a structural noun
 *       (Section/Sections/Part/Parts/Step/Steps), tolerating Markdown
 *       emphasis (** or __) that may wrap the noun + range;
 *   (c) the range is NOT immediately followed by a substantive unit or
 *       count noun (years, scenarios, recommendations, sentences, ...).
 *
 *  Statutory identifiers ("Section 45Q", "Section 48") never reach this
 *  classifier — they contain no range separator and are detected separately
 *  by STATUTE_RE under domain_fact_insertion, which is unchanged. */
const STRUCTURAL_RANGE_NOUN_RE = /\b(?:sections?|parts?|steps?)\s*$/i;
const RANGE_SUBSTANTIVE_UNIT_RE = /\b(?:years?|months?|days?|weeks?|percent|%|million|billion|thousand|employees?|MW|kW|tons?|dollars?)\b/i;
const RANGE_SUBSTANTIVE_FOLLOW_RE = /^\s*(?:\*\*)?\s*(?:years?|months?|days?|weeks?|percent|%|million|billion|thousand|employees?|MW|kW|tons?|dollars?|scenarios?|recommendations?|sentences?|pilot|horizon|life|annual|escalation|capital|expenditure)\b/i;

// Output-cardinality nouns: when a numeric range is immediately preceded by one
// of these nouns, it defines the SHAPE of the requested output (how many items
// to produce), not a factual claim about the analyzed world. Examples:
//   "identify 3-5 principal risks" → output cardinality (PASS)
//   "provide 2-3 alternative strategies" → output cardinality (PASS)
//   "implementation takes 2-3 years" → substantive duration (FAIL)
// This is a semantic generalization of the document-structural-range concept.
const OUTPUT_CARDINALITY_NOUN_RE = /\b(?:risks?|drivers?|factors?|strategies?|options?|alternatives?|recommendations?|criteria?|dimensions?|considerations?|priorities?|themes?|areas?|elements?|aspects?|variables?|scenarios?|cases?|pathways?|approaches?|methods?|techniques?|actions?|steps?|measures?|indicators?|metrics?|benchmarks?|gaps?|issues?|concerns?|opportunities?|threats?|weaknesses?|strengths?|categories?|types?|kinds?|classes?|groups?|clusters?|segments?|portfolios?|packages?|bundles?|sets?|pairs?|tiers?|levels?|layers?|phases?|stages?|milestones?|deliverables?|outputs?|items?|points?|topics?|subjects?|questions?|hypotheses?|assumptions?|dependencies?|constraints?|requirements?|objectives?|goals?|targets?|formats?|sections?|paragraphs?|bullets?|columns?|rows?|fields?|entries?|profiles?|scenarios?|examples?)\s*$/i;

// Same nouns but appearing AFTER the range (e.g., "3-5 risks", "2-3 strategies").
// Allows optional adjective/modifier words between the number and the noun.
const OUTPUT_CARDINALITY_FOLLOW_NOUN_RE = /^\s*(?:\*?\*?\s*)?(?:\w+\s+){0,3}(?:risks?|drivers?|factors?|strategies?|options?|alternatives?|recommendations?|criteria?|dimensions?|considerations?|priorities?|themes?|areas?|elements?|aspects?|variables?|scenarios?|cases?|pathways?|approaches?|methods?|techniques?|actions?|steps?|measures?|indicators?|metrics?|benchmarks?|gaps?|issues?|concerns?|opportunities?|threats?|weaknesses?|strengths?|categories?|types?|kinds?|classes?|groups?|clusters?|segments?|portfolios?|packages?|bundles?|sets?|pairs?|tiers?|levels?|layers?|phases?|stages?|milestones?|deliverables?|outputs?|items?|points?|topics?|subjects?|questions?|hypotheses?|assumptions?|dependencies?|constraints?|requirements?|objectives?|goals?|targets?|formats?|sections?|paragraphs?|bullets?|columns?|rows?|fields?|entries?|profiles?|examples?)\b/i;

/** Determine whether a numeric range is an output-cardinality instruction —
 *  it tells the destination AI how many items to produce rather than asserting
 *  a quantitative fact about the world. Checks the preceding context for an
 *  output-cardinality noun AND an instructional verb in the same clause. */
function isOutputCardinality(fullText: string, matchStart: number, range: string): boolean {
  // A substantive unit inside the range (e.g., "2-3 years") is never cardinality.
  if (RANGE_SUBSTANTIVE_UNIT_RE.test(range)) return false;
  // Followed by a substantive unit (e.g., "2-3 percent") is never cardinality.
  const matchEnd = matchStart + range.length;
  const after = fullText.slice(matchEnd, matchEnd + 40);
  if (RANGE_SUBSTANTIVE_FOLLOW_RE.test(after)) return false;
  // Output-cardinality nouns can appear BEFORE ("top 5 factors") or AFTER
  // ("3-5 risks", "2-3 alternative strategies") the numeric range.
  const before = fullText.slice(Math.max(0, matchStart - 50), matchStart);
  const nounBefore = OUTPUT_CARDINALITY_NOUN_RE.test(before);
  const nounAfter = OUTPUT_CARDINALITY_FOLLOW_NOUN_RE.test(after);
  if (!nounBefore && !nounAfter) return false;
  // Must be in an instructional clause (the prompt is telling the destination
  //  AI to produce this many items, not asserting a world-state fact).
  return isInstructionalClause(fullText, matchStart);
}

function isDocumentStructuralRange(fullText: string, matchStart: number, range: string): boolean {
  // (a) substantive unit captured inside the match => never structural.
  if (RANGE_SUBSTANTIVE_UNIT_RE.test(range)) return false;
  // (c) immediately followed by a substantive unit/count noun => not structural.
  const matchEnd = matchStart + range.length;
  const after = fullText.slice(matchEnd, matchEnd + 25);
  if (RANGE_SUBSTANTIVE_FOLLOW_RE.test(after)) return false;
  // (b) must be immediately preceded by a structural noun. Markdown emphasis
  //     closers ("**") that abut the range start are tolerated by the noun
  //     regex's trailing \s*$; emphasis openers preceding the noun do not
  //     affect the \b anchor.
  const before = fullText.slice(Math.max(0, matchStart - 40), matchStart);
  return STRUCTURAL_RANGE_NOUN_RE.test(before);
}

function detectGroundingViolations(
  result: string,
  provenance: ProvenanceSet,
  rawInput: string,
  detailLevel: number,
): Violation[] {
  const violations: Violation[] = [];
  const rawNumbers = rawInput.replace(/[^0-9]/g, "");

  // ── Currency ──
  for (const amt of extractAll(result, CURRENCY_RE)) {
    const norm = normalizeSpec(amt);
    if (!hasAuthorizedProvenance(norm, rawNumbers, provenance)) {
      violations.push(makeProvenanceViolation(amt, "currency amount"));
    }
  }

  // ── Percentages (not in sensitivity context — those are checked separately) ──
  for (const pct of extractAll(result, PERCENTAGE_RE)) {
    const norm = normalizeSpec(pct);
    if (!hasAuthorizedProvenance(norm, rawNumbers, provenance)) {
      // Check if it's part of a sensitivity case (handled below)
      if (isPartOfSensitivity(result, pct)) continue;
      violations.push(makeProvenanceViolation(pct, "percentage"));
    }
  }

  // ── Numeric ranges ──
  // Index-aware scan (not extractAll) so the document-structural-range
  // classifier can inspect the actual surrounding context of each match.
  // This is a CONTEXTUAL exemption, not a global suppression: the same
  // literal "1–12" PASSES in "Sections 1–12" but FAILS in "1–12 years".
  {
    const rangeRe = new RegExp(NUMERIC_RANGE_RE.source, "gi");
    let rm: RegExpExecArray | null;
    while ((rm = rangeRe.exec(result)) !== null) {
      if (rangeRe.lastIndex === rm.index) rangeRe.lastIndex++;
      const rng = rm[0];
      const matchStart = rm.index;
      const norm = normalizeSpec(rng);
      if (hasAuthorizedProvenance(norm, rawNumbers, provenance)) continue;
      if (isDocumentStructuralRange(result, matchStart, rng)) continue;
      if (isOutputCardinality(result, matchStart, rng)) continue;
      violations.push(makeProvenanceViolation(rng, "numeric range"));
    }
  }

  // ── Pilot durations ──
  for (const dur of extractAll(result, PILOT_DURATION_RE)) {
    const norm = normalizeSpec(dur);
    if (!hasAuthorizedProvenance(norm, rawNumbers, provenance)) {
      violations.push(makeProvenanceViolation(dur, "pilot duration"));
    }
  }

  // ── Planning horizons ──
  for (const hor of extractAll(result, PLANNING_HORIZON_RE)) {
    const norm = normalizeSpec(hor);
    if (!hasAuthorizedProvenance(norm, rawNumbers, provenance)) {
      violations.push(makeProvenanceViolation(hor, "planning horizon"));
    }
  }

  // ── Reassessment windows ──
  for (const reass of extractAll(result, REASSESS_RE)) {
    const norm = normalizeSpec(reass);
    if (!hasAuthorizedProvenance(norm, rawNumbers, provenance)) {
      violations.push(makeProvenanceViolation(reass, "reassessment window"));
    }
  }

  // ── Sensitivity (±10%, ±20%, ±30%) ──
  for (const sens of extractAll(result, SENSITIVITY_RE)) {
    const norm = normalizeSpec(sens);
    if (!hasAuthorizedProvenance(norm, rawNumbers, provenance)) {
      violations.push(makeProvenanceViolation(sens, "sensitivity range"));
    }
  }

  // ── Thresholds ──
  for (const thr of extractAll(result, THRESHOLD_RE)) {
    const norm = normalizeSpec(thr);
    if (!hasAuthorizedProvenance(norm, rawNumbers, provenance)) {
      violations.push(makeProvenanceViolation(thr, "threshold"));
    }
  }

  // ── Utilization assumptions ──
  for (const util of extractAll(result, UTILIZATION_RE)) {
    const norm = normalizeSpec(util);
    if (!hasAuthorizedProvenance(norm, rawNumbers, provenance)) {
      violations.push(makeProvenanceViolation(util, "utilization assumption"));
    }
  }

  // ── Generic durations (e.g., "12-month", "five-year", "5 years") ──
  // Uses the shared DURATION_RE so space-separated forms ("5 years") are
  // detected identically to hyphenated forms ("5-year"). Catches standalone
  // duration mentions not covered by pilot/horizon/reassess patterns.
  const pilotMatches = extractAll(result, PILOT_DURATION_RE);
  const horizonMatches = extractAll(result, PLANNING_HORIZON_RE);
  const reassessMatches = extractAll(result, REASSESS_RE);
  for (const dur of extractAll(result, DURATION_RE)) {
    const lowerDur = dur.toLowerCase();
    // Skip if already caught by a more specific pattern
    if (pilotMatches.some(p => p.toLowerCase().includes(lowerDur))) continue;
    if (horizonMatches.some(p => p.toLowerCase().includes(lowerDur))) continue;
    if (reassessMatches.some(p => p.toLowerCase().includes(lowerDur))) continue;
    const norm = normalizeSpec(dur);
    if (!hasAuthorizedProvenance(norm, rawNumbers, provenance)) {
      violations.push(makeProvenanceViolation(dur, "duration/time horizon"));
    }
  }

  // ── Future windows ──
  for (const fw of extractAll(result, FUTURE_WINDOW_RE)) {
    const norm = normalizeSpec(fw);
    if (!hasAuthorizedProvenance(norm, rawNumbers, provenance)) {
      violations.push(makeProvenanceViolation(fw, "future window"));
    }
  }

  // ── Project life ──
  for (const pl of extractAll(result, PROJECT_LIFE_RE)) {
    const norm = normalizeSpec(pl);
    if (!hasAuthorizedProvenance(norm, rawNumbers, provenance)) {
      violations.push(makeProvenanceViolation(pl, "project life"));
    }
  }

  // ── Discount rates ──
  for (const dr of extractAll(result, DISCOUNT_RATE_RE)) {
    const norm = normalizeSpec(dr);
    if (!hasAuthorizedProvenance(norm, rawNumbers, provenance)) {
      violations.push(makeProvenanceViolation(dr, "discount/hurdle rate"));
    }
  }

  return violations;
}

function isPartOfSensitivity(result: string, pct: string): boolean {
  const lowerResult = result.toLowerCase();
  const idx = lowerResult.indexOf(pct.toLowerCase());
  if (idx === -1) return false;
  const context = lowerResult.slice(Math.max(0, idx - 60), idx + pct.length + 40);
  return /sensitiv|±|plus.?minus|scenario|case/.test(context);
}

function makeProvenanceViolation(value: string, valueType: string): Violation {
  return {
    category: "grounding_provenance",
    severity: "material",
    description: `The engineered prompt introduces an unsupported ${valueType} "${value}" that is not present in the user's request, CONFIG, template, or authoritative context. Replace it with an instruction for the destination model to determine, verify, calculate, or scenario-test the applicable value. Do not invent or fabricate values — a labeled unsupported value is still unsupported.`,
    evidence: value,
  };
}

// ════════════════════════════════════════════════════════════════════
// DOMAIN-FACT VALIDATION
// ════════════════════════════════════════════════════════════════════

// Named regulatory/safety agencies and standards — system-instantiating specific
// authorities when applicability has not been established is a domain-fact violation.
// Specific named authorities — always flagged when user did not supply them.
// These are concrete agencies/standards whose applicability must be determined
// by the destination AI, not assumed by PromptStudios.
const SPECIFIC_AGENCY_RE = /\b(?:ASME|DOT|EPA|NFPA|OSHA)\b(?!\s+(?:or|and|,|\/|requirements|standards?|codes?|regulations?|approvals?|inspections?|compliance|permitting)\b)/gi;

// Generic regulatory/safety categories — flagged ONLY when used in an ASSERTING
// context (e.g., "comply with fire codes"). Exempted when used in an
// INSTRUCTIONAL context (e.g., "identify applicable fire codes") because the
// engineered prompt is directing the destination AI to investigate the
// category, not asserting that a specific authority governs.
const GENERIC_CATEGORY_RE = /\b(?:fire\s+codes?|building\s+codes?|safety\s+codes?|environmental\s+regulations?|permitting\s+requirements?)\b/gi;
const FINANCIAL_MECHANISM_RE = /\b(?:accelerated\s+depreciation|MACRS|bonus\s+depreciation|Section\s+179|Opportunity\s+Zones?|1031\s+exchange|cost\s+segregation)\b/gi;

// Asserting verbs that indicate a financial mechanism is being APPLIED or
// ASSUMED rather than investigated. When these appear in the same clause as a
// financial-mechanism match, it is an assertion violation.
const ASSERTING_VERB_RE = /\b(?:apply|use|assume|include|adopt|employ|implement|utilize|leverage|rely\s+on)\b/i;

function detectDomainFactViolations(
  result: string,
  provenance: ProvenanceSet,
  rawInput: string,
): Violation[] {
  const violations: Violation[] = [];
  const lowerInput = rawInput.toLowerCase();

  for (const st of extractAll(result, STATUTE_RE)) {
    if (!hasAuthorizedProvenance(normalizeSpec(st), "", provenance)) {
      violations.push({
        category: "domain_fact_insertion",
        severity: "material",
        description: `The engineered prompt introduces a specific statutory identifier "${st}" not present in authoritative context. Replace with a descriptive instruction such as "identify and verify the applicable current federal incentive" rather than guessing a provision.`,
        evidence: st,
      });
    }
  }

  for (const cr of extractAll(result, TAX_CREDIT_RE)) {
    if (!hasAuthorizedProvenance(normalizeSpec(cr), "", provenance)) {
      violations.push({
        category: "domain_fact_insertion",
        severity: "material",
        description: `The engineered prompt introduces a specific tax-credit provision "${cr}" not supplied by the user. Replace with an instruction to identify and verify the applicable current incentive.`,
        evidence: cr,
      });
    }
  }

  for (const pg of extractAll(result, PROGRAM_RE)) {
    if (!hasAuthorizedProvenance(normalizeSpec(pg), "", provenance)) {
      violations.push({
        category: "domain_fact_insertion",
        severity: "material",
        description: `The engineered prompt introduces a specific named program "${pg}" not present in authoritative context. Replace with a descriptive instruction to identify applicable current programs.`,
        evidence: pg,
      });
    }
  }

  // ── Specific named agencies/standards (ASME, DOT, EPA, NFPA, OSHA) ──
  // These are always flagged when user did not supply them — the engineered
  //  prompt must not assume a specific authority governs.
  for (const ag of extractAll(result, SPECIFIC_AGENCY_RE)) {
    const agNorm = ag.toLowerCase().trim();
    if (lowerInput.includes(agNorm)) continue;
    violations.push({
      category: "domain_fact_insertion",
      severity: "material",
      description: `The engineered prompt system-instantiates a specific regulatory/safety authority "${ag}" not supplied by the user. Do not assume a specific agency, code, or standard applies before the destination AI determines relevance. Replace with a descriptive instruction such as "identify and verify applicable federal, state, local, safety, permitting, and technical requirements."`,
      evidence: ag,
    });
  }

  // ── Generic regulatory categories (fire codes, building codes, etc.) ──
  // Flagged ONLY when used in an ASSERTING context ("comply with fire codes").
  // Exempted when in an INSTRUCTIONAL context ("identify applicable fire codes")
  //  because the prompt is directing investigation, not asserting authority.
  for (const gc of extractAll(result, GENERIC_CATEGORY_RE)) {
    const gcNorm = gc.toLowerCase().trim();
    if (lowerInput.includes(gcNorm)) continue;
    // Find the match index for sentence extraction
    const gcRe = new RegExp(GENERIC_CATEGORY_RE.source, "gi");
    let gcMatch: RegExpExecArray | null;
    let gcIdx = -1;
    while ((gcMatch = gcRe.exec(result)) !== null) {
      if (gcMatch[0] === gc) { gcIdx = gcMatch.index; break; }
      if (gcRe.lastIndex === gcMatch.index) gcRe.lastIndex++;
    }
    if (gcIdx >= 0 && isInstructionalClause(result, gcIdx)) continue;
    violations.push({
      category: "domain_fact_insertion",
      severity: "material",
      description: `The engineered prompt asserts a specific regulatory category "${gc}" as governing without user provenance. If this is an identification/verification instruction (e.g., "identify applicable fire codes"), frame it as such. Do not assert that a specific category applies.`,
      evidence: gc,
    });
  }

  // ── Specific financial mechanisms (accelerated depreciation, MACRS, etc.) ──
  // Flagged when used in an ASSERTING context ("apply bonus depreciation").
  // Exempted when in a RESEARCH/DETERMINATION context ("determine whether bonus
  //  depreciation applies") — the prompt is directing investigation.
  const fmRe = new RegExp(FINANCIAL_MECHANISM_RE.source, "gi");
  let fmMatch: RegExpExecArray | null;
  while ((fmMatch = fmRe.exec(result)) !== null) {
    if (fmRe.lastIndex === fmMatch.index) fmRe.lastIndex++;
    const fm = fmMatch[0];
    const fmNorm = fm.toLowerCase().trim();
    if (lowerInput.includes(fmNorm)) continue;
    const matchStart = fmMatch.index;
    const sentence = extractSentence(result, matchStart);
    // Exempt if the clause contains an instructional verb (determine/verify/identify...)
    if (INSTRUCTIONAL_VERB_RE.test(sentence)) continue;
    violations.push({
      category: "domain_fact_insertion",
      severity: "material",
      description: `The engineered prompt introduces a specific financial mechanism "${fm}" not supplied by the user. Do not assume a specific mechanism applies before the destination AI determines relevance. Replace with a descriptive instruction such as "identify and verify applicable current tax treatment, depreciation, and incentive mechanisms" or "determine whether ${fm.toLowerCase()} is currently available and relevant."`,
      evidence: fm,
    });
  }

  return violations;
}

// ════════════════════════════════════════════════════════════════════
// DOMAIN-ASSERTION VALIDATION (comparative / directional claims)
// Detects PromptStudios-originated substantive domain conclusions that
// should instead be determined or verified by the destination AI.
// ════════════════════════════════════════════════════════════════════

// Instructional verbs that indicate the engineered prompt is directing the
// destination AI to determine/verify/assess — NOT asserting the fact itself.
const INSTRUCTIONAL_VERB_RE = /\b(?:assess|determine|verify|identify|evaluate|research|compare|establish|test|quantify|analyze|examine|investigate|provide|summarize|list|describe|outline|present|draft|generate|produce|deliver|enumerate|specify|detail|articulate|formulate|develop|construct|recommend|propose|suggest|prioritize|rank|organize|structure|include|establish whether|determine whether|verify whether|analyze whether|assess whether|evaluate whether|identify whether|examine whether)\b/i;

// Comparative / directional domain-assertion phrases grouped by class.
// Each entry is a regex matching the assertion language.
const DOMAIN_ASSERTION_PATTERNS: { class: string; re: RegExp }[] = [
  // A. COST / ECONOMIC COMPARISONS
  { class: "cost comparison", re: /\b(?:lowest\s+cost|highest\s+cost|higher\s+cost|lower\s+cost|more\s+expensive|less\s+expensive|cheaper|costs\s+more\s+than|costs\s+less\s+than|cost\s+(?:currently\s+)?(?:higher|lower)\s+than|cost\s+competitive|economically\s+superior|most\s+cost[- ]?effective|least\s+cost)\b/gi },
  // B. EMISSIONS / ENVIRONMENTAL ASSERTIONS
  { class: "emissions assertion", re: /\b(?:significant\s+emissions\s+reduction|material\s+emissions\s+reduction|zero\s+emissions|near[- ]?zero\s+emissions|lower\s+emissions|higher\s+emissions|cleaner\s+than|reduces\s+emissions\s+materially|near[- ]?zero\s+carbon)\b/gi },
  // C. SAFETY ASSERTIONS
  { class: "safety assertion", re: /\b(?:safe\s+if\s+properly\s+managed|safer\s+than|inherently\s+safe|lower\s+safety\s+risk|is\s+safe\b)\b/gi },
  // D. MATURITY / RELIABILITY / PERFORMANCE ASSERTIONS
  { class: "maturity assertion", re: /\b(?:more\s+mature|less\s+mature|proven\s+technology|unproven\s+technology|higher\s+efficiency|lower\s+efficiency|more\s+reliable|less\s+reliable|greater\s+efficiency|superior\s+efficiency)\b/gi },
];

/** Extract the sentence (or clause bounded by newline / period / semicolon)
 *  containing the match start index. Used to classify instruction vs assertion. */
function extractSentence(text: string, matchStart: number): string {
  // Walk backward to find sentence start
  let start = matchStart;
  while (start > 0) {
    const ch = text[start - 1];
    if (ch === "." || ch === "\n" || ch === ";" || ch === ":") break;
    start--;
  }
  // Walk forward to find sentence end
  let end = matchStart;
  while (end < text.length) {
    const ch = text[end];
    if (ch === "." || ch === "\n" || ch === ";") break;
    end++;
  }
  return text.slice(start, end).trim();
}

/** Determine whether the clause containing a matched assertion phrase is an
 *  INSTRUCTION (permissible — directing the destination AI to determine/verify)
 *  or an ASSERTION (violation — PromptStudios stating the fact itself).
 *
 *  Conservative: if an instructional verb appears in the same clause, treat as
 *  instruction and do NOT flag. Otherwise treat as an assertion violation. */
function isInstructionalClause(text: string, matchStart: number): boolean {
  const sentence = extractSentence(text, matchStart);
  return INSTRUCTIONAL_VERB_RE.test(sentence);
}

function detectDomainAssertionViolations(
  result: string,
  rawInput: string,
): Violation[] {
  const violations: Violation[] = [];
  const seen = new Set<string>();
  for (const { class: cls, re } of DOMAIN_ASSERTION_PATTERNS) {
    const source = new RegExp(re.source, re.flags);
    let m: RegExpExecArray | null;
    let lastIndex = 0;
    while ((m = source.exec(result)) !== null) {
      if (source.lastIndex === m.index) source.lastIndex++;
      const phrase = m[0];
      const matchStart = m.index;
      // Deduplicate within this detector by normalized phrase
      const normKey = `${cls}|${phrase.toLowerCase().trim()}`;
      if (seen.has(normKey)) continue;
      seen.add(normKey);
      // Instruction-vs-assertion classification
      if (isInstructionalClause(result, matchStart)) continue;
      // Provenance: if the user explicitly supplied this exact assertion, allow it
      const lowerInput = rawInput.toLowerCase();
      if (lowerInput.includes(phrase.toLowerCase())) continue;
      violations.push({
        category: "domain_assertion",
        severity: "material",
        description: `The engineered prompt originates a substantive ${cls} ("${phrase}") that should be determined or verified by the destination AI rather than asserted by PromptStudios. Replace the declarative conclusion with an instruction for the destination model to assess, determine, or verify the applicable value under current conditions. For example, replace "Green hydrogen is higher cost" with "Determine and verify the current relative cost of green hydrogen under the relevant supply conditions."`,
        evidence: phrase,
      });
    }
    lastIndex = source.lastIndex;
  }
  return violations;
}

// ════════════════════════════════════════════════════════════════════
// QUALITATIVE RATING VALIDATION (pre-populated assessment labels)
// ════════════════════════════════════════════════════════════════════

// Qualitative rating labels that represent substantive assessments.
const RATING_LABEL_RE = /\b(?:very\s+low|low\s+to\s+moderate|low[- ]?to[- ]?moderate|moderate\s+to\s+high|moderate[- ]?to[- ]?high|moderate|low|high|very\s+high)\b/gi;

// Contexts in which a qualitative label is a substantive rating (not a scale).
const RATING_CONTEXT_RE = /\b(?:risk|likelihood|impact|confidence|maturity|feasibility|severity|probability|readiness)\b/i;

// Pattern: "<Context>: <Label>" or "<Context> <Label>" — pre-populated rating.
const RATING_ASSIGNMENT_RE = /\b((?:regulatory|operational|financial|technical|market|strategic|compliance|cyber|legal|safety|implementation|technology)\s+(?:&\s+)?(?:incentive\s+)?(?:risk|likelihood|impact|confidence|maturity|feasibility|severity|probability|readiness))\s*[:\u2013-]\s*(very\s+low|low\s+to\s+moderate|low[- ]?to[- ]?moderate|moderate\s+to\s+high|moderate[- ]?to[- ]?high|moderate|low|high|very\s+high)\b/gi;
// Also catch bare "<Context>: <Label>" without a qualifier prefix.
const BARE_RATING_ASSIGNMENT_RE = /\b(risk|likelihood|impact|confidence|maturity|feasibility|severity|probability|readiness)\s*[:\u2013-]\s*(very\s+low|low\s+to\s+moderate|low[- ]?to[- ]?moderate|moderate\s+to\s+high|moderate[- ]?to[- ]?high|moderate|low|high|very\s+high)\b/gi;

/** Distinguish a REQUESTED RATING SCALE (permissible) from a pre-populated
 *  RATING RESULT (violation). If the clause contains instructional verbs or
 *  scale-listing language ("low, moderate, or high"), treat as requested scale. */
function isRequestedRatingScale(text: string, matchStart: number): boolean {
  const sentence = extractSentence(text, matchStart);
  if (INSTRUCTIONAL_VERB_RE.test(sentence)) return true;
  // Listing a scale of options: "low, moderate, or high" / "low/moderate/high"
  if (/,\s*(?:or\s+)?(?:low|moderate|high|very\s+low|very\s+high)\b/i.test(sentence)) return true;
  if (/\b(?:assign|rate|justify|based\s+on)\b/i.test(sentence)) return true;
  return false;
}

function detectQualitativeRatingViolations(
  result: string,
  rawInput: string,
): Violation[] {
  const violations: Violation[] = [];
  const seen = new Set<string>();
  const lowerInput = rawInput.toLowerCase();

  // Check both assignment patterns
  const patterns = [RATING_ASSIGNMENT_RE, BARE_RATING_ASSIGNMENT_RE];
  for (const pattern of patterns) {
    const source = new RegExp(pattern.source, pattern.flags);
    let m: RegExpExecArray | null;
    while ((m = source.exec(result)) !== null) {
      if (source.lastIndex === m.index) source.lastIndex++;
      const fullMatch = m[0];
      const label = m[2];
      const matchStart = m.index;
      // Deduplicate by normalized full match
      const normKey = fullMatch.toLowerCase().trim();
      if (seen.has(normKey)) continue;
      seen.add(normKey);
      // If the user explicitly supplied this rating, allow it
      if (lowerInput.includes(normKey)) continue;
      // If this is a requested scale (instructional / listing), allow it
      if (isRequestedRatingScale(result, matchStart)) continue;
      violations.push({
        category: "qualitative_rating",
        severity: "material",
        description: `The engineered prompt pre-populates a qualitative assessment ("${fullMatch.trim()}") rather than instructing the destination AI to determine and justify the rating. Replace with an instruction such as "Assess ${m[1].trim()} and assign a justified likelihood/impact rating based on verified evidence."`,
        evidence: fullMatch.trim(),
      });
    }
  }
  return violations;
}

// ════════════════════════════════════════════════════════════════════
// CONFIG INDEPENDENCE VALIDATION
// ════════════════════════════════════════════════════════════════════

function detectConfigViolations(ctx: ValidationContext): Violation[] {
  const violations: Violation[] = [];
  const lowerInput = ctx.rawInput.toLowerCase();

  if (!ctx.inclExamples) {
    const exampleMatches = extractAll(ctx.result, EXAMPLES_METHOD_RE);
    if (exampleMatches.length > 0) {
      if (!/\bexample\b|\bdemonstrat|\bfew-shot|\bsample\b/.test(lowerInput)) {
        violations.push({
          category: "config_independence",
          severity: "material",
          description: `Include Examples is OFF, but the engineered prompt introduces dedicated example-generation methodology ("${exampleMatches[0]}"). This config feature must not activate unless the user enabled it or explicitly requested examples.`,
          evidence: exampleMatches[0],
        });
      }
    }
  }

  if (!ctx.inclConstraints) {
    const constraintMatches = extractAll(ctx.result, CONSTRAINTS_METHOD_RE);
    if (constraintMatches.length > 0) {
      violations.push({
        category: "config_independence",
        severity: "material",
        description: `Add Constraints is OFF, but the engineered prompt introduces a dedicated constraints methodology block ("${constraintMatches[0]}"). Indispensable boundaries may be retained, but the optional Add Constraints feature must not activate.`,
        evidence: constraintMatches[0],
      });
    }
  }

  return violations;
}

// ════════════════════════════════════════════════════════════════════
// SELF-COMPRESSION VALIDATION (Level 3+)
// ════════════════════════════════════════════════════════════════════

function detectSelfCompression(result: string, detailLevel: number): Violation[] {
  const violations: Violation[] = [];
  for (const pattern of SELF_COMPRESSION_PATTERNS) {
    const re = new RegExp(pattern.source, pattern.flags || "i");
    const m = re.exec(result);
    if (m) {
      violations.push({
        category: "self_compression",
        severity: "material",
        description: `The engineered prompt contains self-compression language "${m[0].trim()}" that conflicts with Detail Level ${detailLevel}. The prompt must not instruct the destination model to prioritize brevity or focus over the requested specification depth.`,
        evidence: m[0].trim(),
      });
    }
  }
  return violations;
}

// ════════════════════════════════════════════════════════════════════
// TRUTH TELLING INVARIANT VALIDATION
// ════════════════════════════════════════════════════════════════════

function detectTruthTellingInvariantLoss(result: string): Violation[] {
  const violations: Violation[] = [];
  const lower = result.toLowerCase();
  const missing: string[] = [];
  const names = ["premise testing", "material counterpoint", "uncertainty acknowledgment", "highest defensible conclusion"];

  for (let i = 0; i < TRUTH_TELLING_INVARIANTS.length; i++) {
    const re = new RegExp(TRUTH_TELLING_INVARIANTS[i].source, "i");
    if (!re.test(lower)) missing.push(names[i]);
  }

  if (missing.length >= 2) {
    violations.push({
      category: "mode_invariant",
      severity: "material",
      description: `Truth Telling mode invariants are missing: ${missing.join(", ")}. These must be retained at every Detail Level — Level 1 may be concise but must preserve premise testing, material counterpoint, uncertainty acknowledgment, and the highest defensible conclusion.`,
      evidence: `Missing: ${missing.join(", ")}`,
    });
  }

  return violations;
}

// ════════════════════════════════════════════════════════════════════
// MAIN VALIDATION ENTRY POINT
// ════════════════════════════════════════════════════════════════════

export function validateEngineeredResult(ctx: ValidationContext): Violation[] {
  const violations: Violation[] = [];

  // 0. TRUNCATION CHECK — a result cut off at max_tokens is NEVER a valid
  //    complete engineered prompt, regardless of its structural content.
  if (ctx.stopReason === "max_tokens") {
    violations.push({
      category: "detail_level_calibration",
      severity: "material",
      description: `The engineered prompt was truncated by the API token ceiling (stop_reason=max_tokens). The output is incomplete and must not be returned as a successful result. The corrective generation will use the same token budget — if truncation recurs, the session should be retried with a higher budget or a more concise Level specification.`,
      evidence: "stop_reason: max_tokens",
    });
    return violations; // No further checks on an incomplete artifact
  }

  const provenance = extractProvenance(ctx.rawInput, ctx.currentDate);

  // 1. DETAIL LEVEL CALIBRATION (Level 1 structural over-scaffolding)
  //    Primary: direct output-form enforcement (runs inside detectLevel1OverScaffold).
  //    Secondary: weighted structural score (backstop when direct check doesn't fire).
  if (ctx.detailLevel <= 1) {
    violations.push(...detectLevel1OverScaffold(ctx.result, ctx.rawInput));
  }

  // 2. GROUNDING / PROVENANCE (all levels)
  violations.push(...detectGroundingViolations(ctx.result, provenance, ctx.rawInput, ctx.detailLevel));

  // 3. DOMAIN-FACT INSERTION (all levels)
  violations.push(...detectDomainFactViolations(ctx.result, provenance, ctx.rawInput));

  // 3b. DOMAIN-ASSERTION (comparative/directional conclusions)
  violations.push(...detectDomainAssertionViolations(ctx.result, ctx.rawInput));

  // 3c. QUALITATIVE RATING (pre-populated assessment labels)
  violations.push(...detectQualitativeRatingViolations(ctx.result, ctx.rawInput));

  // 4. CONFIG INDEPENDENCE
  violations.push(...detectConfigViolations(ctx));

  // 5. MODE-SPECIFIC INVARIANTS
  if (ctx.mode === "truth") {
    violations.push(...detectTruthTellingInvariantLoss(ctx.result));
  }

  // 6. SELF-COMPRESSION (Level 3+)
  if (ctx.detailLevel >= 3) {
    violations.push(...detectSelfCompression(ctx.result, ctx.detailLevel));
  }

  // 7. DEDUPLICATION — remove exact (category + normalized evidence)
  //    duplicates so the correction prompt never receives redundant identical
  //    violations. Diagnostic raw counts are preserved by the orchestration
  //    layer's computeViolationCounts which operates on the pre-dedup list.
  return deduplicateViolations(violations);
}

/** Deduplicate violations by (category + normalized evidence). Identical
 *  category+evidence pairs represent the same contract failure detected by
 *  overlapping regexes — keep only one. Distinct categories for the same
 *  evidence remain distinct (they represent separate defects). */
function deduplicateViolations(violations: Violation[]): Violation[] {
  const seen = new Set<string>();
  const out: Violation[] = [];
  for (const v of violations) {
    const key = `${v.category}|${(v.evidence ?? "").trim().replace(/\s+/g, " ").toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(v);
  }
  return out;
}

// ════════════════════════════════════════════════════════════════════
// CORRECTIVE REGENERATION INSTRUCTION BUILDER (DEFECT 6)
// ════════════════════════════════════════════════════════════════════

export function buildCorrectiveInstruction(
  violations: Violation[],
  ctx: ValidationContext,
): string {
  const levelLabel = ctx.detailLevel <= 1 ? "Minimal"
    : ctx.detailLevel === 2 ? "Focused"
    : ctx.detailLevel === 3 ? "Thorough"
    : ctx.detailLevel === 4 ? "Advanced"
    : "Comprehensive";

  const isLevel1StructuralViolation = ctx.detailLevel <= 1
    && violations.some((v) => v.category === "detail_level_calibration");

  const detailDesc = ctx.detailLevel <= 1
    ? "Minimal specification depth — only the highest-value specification necessary for reliable execution. User-requested analytical dimensions define WHAT must be covered; they do NOT authorize separate frameworks, methodologies, or deep sub-decomposition for each dimension. Compress user-requested dimensions into the minimum useful specification rather than recursively expanding each into a consulting diligence framework. Collapse system-added sections, eliminate nested decomposition, merge methodological instructions into compact directives, and retain only indispensable grounding/non-fabrication requirements. Omit optional scaffolding (Success Criteria, Evidence Framework, Completion Condition, methodology, risk taxonomy, scenario architecture, deliverable structure) unless the user explicitly requested it."
    : ctx.detailLevel >= 5
    ? "Comprehensive specification depth — maximum useful specification completeness. Do NOT self-compress. Do NOT prioritize brevity or focus over comprehensive specification. Unknown quantitative variables must be identified for determination/verification rather than fabricated. Removing unsupported instantiated content does NOT reduce Level 5 completeness — replacing an unsupported value with an equally or more explicit determination instruction MAINTAINS or INCREASES specification quality. Where unsupported specificity represented a legitimate analytical requirement, convert it into an equally rich instruction telling the destination AI what to determine, verify, calculate, research, compare, or establish. This is how Level 5 remains comprehensive."
    : `${levelLabel} specification depth.`;

  // Evidence-explicit correction checklist. Each violation is serialized with
  // CATEGORY / SEVERITY / EVIDENCE / REQUIRED CORRECTION as discrete fields so
  // the corrective model can identify the literal offending evidence without
  // relying on it being incidentally embedded inside the description prose.
  const violationList = violations
    .map((v, i) => {
      const evidenceLine = v.evidence
        ? `Evidence: "${v.evidence}"`
        : `Evidence: (see description)`;
      return `Violation ${i + 1}
Category: ${v.category}
Severity: ${v.severity}
${evidenceLine}
Required correction: ${v.description}`;
    })
    .join("\n\n");

  // Level 1 structural violation: explicit compact-prose correction path
  const level1CompactGuidance = isLevel1StructuralViolation ? `
LEVEL 1 COMPACT-PROSE CORRECTION (PRIMARY REQUIREMENT):
The previous prompt was structurally over-scaffolded. The corrected prompt MUST:
1. Use compact prose as the output form — normally ONE short paragraph; a second paragraph only if indispensable.
2. Preserve every dimension the user explicitly requested (e.g., "economics", "operational requirements", "infrastructure needs", "risks", "advantages") — but express them as COVERAGE ITEMS within prose, NOT as headings, sections, bullets, or numbered items.
3. Omit ALL of the following system-added structure: markdown headings, numbered analytical frameworks, bullet-list decomposition, dedicated methodology sections, success-criteria blocks, evidence-framework sections, completion-condition sections, output-format architecture, risk-taxonomy sections.
4. Include ONE compact grounding instruction (e.g., "Use current, verifiable information for material claims; do not invent company-specific data.") — do NOT expand it into a multi-bullet methodology.
5. Include a clear recommendation directive aligned with the user's decision need.
6. Do NOT fix by renaming headings to synonyms — actually remove the structural architecture.
7. Do NOT replace one invented value with another; descriptive placeholders are correct.
` : "";

  return `The previous engineered prompt violates the active ${levelLabel} (Detail Level ${ctx.detailLevel}) output contract. Regenerate the engineered prompt correcting the following violations.

MANDATORY CORRECTION CHECKLIST — AUTHORITATIVE:
The violation list below is a mandatory correction checklist. Every listed material violation MUST be eliminated from the corrected artifact. Before producing your final output, internally verify that each listed violation has been addressed. Do NOT request or expose chain-of-thought or hidden reasoning — the output must remain only the corrected engineered prompt.

VIOLATIONS TO CORRECT:
${violationList}
${level1CompactGuidance}
GLOBAL ELIMINATION RULE (NON-NEGOTIABLE):
Every listed material violation must be eliminated from the corrected artifact. Do not retain, repeat, preserve, paraphrase into an equivalent unsupported assertion, or reintroduce any flagged unsupported value, range, duration, threshold, percentage, date, monetary amount, qualitative rating, statute, regulatory identifier, authority, standard, financial mechanism, or domain conclusion unless it is independently authorized by the user's original request, CONFIG, template, or authoritative context. The previous engineered prompt is supplied separately as INVALID reference material — it is NOT a source of authorized specificity. If a value appears in the previous artifact but is not authorized by the user's original request or authoritative context, it must be removed or converted into destination-AI determination language.

TRANSFORMATION PRINCIPLE (CRITICAL):
Correction should TRANSFORM unsupported specificity into supported analytical instruction, not merely delete detail. Where an unsupported value represented a legitimate analytical requirement, replace it with an equally or more explicit instruction telling the destination AI what to determine, verify, calculate, research, compare, or establish. Removing unsupported instantiated content does NOT reduce specification completeness — replacing an invented value with a determination instruction MAINTAINS or INCREASES specification quality.
BAD: "Use an 8-12% discount rate."
CORRECTED: "Determine and justify an appropriate discount rate based on the company's hurdle rate, capital structure, financing assumptions, and other relevant financial inputs."
BAD: "Evaluate over a 10-15 year horizon."
CORRECTED: "Determine an appropriate evaluation horizon based on asset life, capital planning, technology risk, contractual commitments, and decision context."
BAD: "Comply with NFPA."
CORRECTED: "Identify and verify the applicable fire, safety, engineering, and permitting standards."

VALUE-SUBSTITUTION PROHIBITION:
Do not replace one invented value with another invented value. Do not transform "3 years" into "5 years", "1-2" into "2-3", or "10%" into "15%". Where a flagged value lacks provenance, convert the requirement into destination-AI determination language that instructs the destination model to determine, verify, calculate, or scenario-test the applicable value from company-specific or authoritative evidence. BAD: "Evaluate the investment over a 3-year horizon." CORRECTED: "Determine and justify an appropriate evaluation horizon using company-specific requirements and verified relevant evidence."

CORRECTION GUIDANCE — re-evaluate against the COMPLETE active contract:
- Target specification depth: ${detailDesc}
- Mode: ${ctx.mode}
- Preserve the user's objective and all explicitly user-requested requirements (named sections, requested frameworks, requested structures).
- Do not preserve structure that was not user-requested and is not required by the active Detail Level.
- Do not introduce new unsupported specifics, statutes, numeric ranges, percentages, durations, horizons, thresholds, or domain identifiers.
- Do not retain, repeat, or reintroduce any unsupported specificity flagged in the violation list above — even in paraphrased or reworded form.
- For grounding violations: remove the unsupported value or replace it with an instruction for the destination model to determine, verify, calculate, or scenario-test the applicable value. Do not replace one invented value with another.
- For domain-fact violations: replace specific statutory identifiers or named programs with descriptive instructions (e.g., "identify and verify the applicable current federal incentive").
- For domain-assertion violations: replace unsupported declarative conclusions with destination-AI determination instructions. BAD: "Green hydrogen is higher cost." CORRECTED: "Determine and verify the current relative cost of green hydrogen under the relevant supply conditions." BAD: "Hydrogen is safe if properly managed." CORRECTED: "Assess hydrogen safety risks and identify applicable controls."
- For qualitative-rating violations: replace pre-populated assessment labels with instructions for the destination AI to assess and justify the rating. BAD: "Regulatory risk: Moderate to high." CORRECTED: "Assess regulatory risk, assign a justified likelihood/impact rating, and explain the supporting evidence."
- For duration/range violations: replace invented time horizons or ranges with determination instructions. BAD: "Use a 10 to 25 year equipment horizon." CORRECTED: "Determine an appropriate equipment-life horizon from company-specific and verified technical data."
- For self-compression violations: remove any language that prioritizes brevity, focus, or conciseness over the requested specification depth.
- For Level 1 structural violations: see LEVEL 1 COMPACT-PROSE CORRECTION above. Collapse system-added sections, eliminate nested decomposition, merge all methodological instructions into one compact directive, retain only indispensable grounding/non-fabrication. Do not system-instantiate specific agencies, codes, standards, or financial mechanisms.
- For config violations: remove the config-gated methodology that was not enabled.
- For output-cardinality ranges (e.g., "identify 3-5 principal risks", "provide 2-3 alternative strategies"): these define the SHAPE of the requested output, not a factual claim about the world. Retain as output-cardinality guidance or convert to count-neutral language ("identify the principal risks", "provide alternative strategies"). Do NOT treat as factual provenance failures.
- For generic regulatory categories (e.g., "fire codes", "safety codes", "building codes"): retain the generic category when framed as an identification/verification instruction ("identify applicable fire codes"). Remove only if it asserts a specific authority governs ("comply with [specific standard]").
- For general financial concepts in research context (e.g., "determine whether bonus depreciation applies"): retain the concept name when it appears in a determination/verification instruction. Remove only if it asserts the mechanism as established fact ("use bonus depreciation", "apply MACRS").

Regenerate the complete engineered prompt now, ensuring full compliance with the active Detail Level contract and the mandatory correction checklist above.`;
}

// ════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════

function extractAll(text: string, pattern: RegExp | string): string[] {
  const source = typeof pattern === "string" ? pattern : pattern.source;
  const re = new RegExp(source, "gi");
  const results: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    results.push(m[0]);
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  return results;
}

function normalizeSpec(s: string): string {
  return s.replace(/[,\s$%±–-]/g, "").toLowerCase();
}
