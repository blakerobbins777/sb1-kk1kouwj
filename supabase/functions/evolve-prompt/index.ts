import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { validateEngineeredResult } from "./validator.ts";
import { orchestrateGeneration, shapeFailClosedResponse } from "./orchestration.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

type PlatformCategory = "chat" | "reasoning" | "image-generation" | "code-platform" | "research";

type TemplateMethodology = {
  matchKeywords: string[];
  instruction: string;
};

// Template-specific deep-research methodology blocks. These are injected into
// the system prompt when templateId matches, so the user-editable Description
// can stay short while the Engineered Result retains full research rigor.
const TEMPLATE_METHODOLOGIES: Record<string, TemplateMethodology> = {
  "biz-contact-info-finder": {
    matchKeywords: ["contact information", "contact info", "professional email", "business email", "find email", "verify email", "find phone"],
    instruction: `
CONTACT INFORMATION RESEARCH METHODOLOGY — SUPPLEMENTARY RESEARCH RULES
The user's request involves professional contact-information research. The engineered prompt MUST embed the following research methodology so the destination AI performs rigorous, non-fabricating contact verification. These rules are ADDITIVE to the user's description — they supply deeper methodology the description references but does not fully spell out. Do NOT strip these rules from the engineered prompt even when applying platform-specific conciseness principles.

IDENTITY RESOLUTION (MUST PRECEDE CONTACT RESEARCH):
The engineered prompt must instruct the destination AI to verify it has identified the correct person BEFORE locating contact information. Disambiguate: same-name individuals, former employees, similarly named companies, regional office differences, parent vs. subsidiary employment, current vs. previous role, duplicate/stale profiles, name changes, middle initials, professional suffixes, alternate spellings. Contact information must NOT be attributed to the target unless the identity match is reasonably established.

CURRENT EMPLOYMENT VERIFICATION (MUST PRECEDE RELIANCE ON CONTACT DATA):
The engineered prompt must instruct the destination AI to establish current company, title, department/function, office/location, and employment recency. Prefer information confirmed within approximately the most recent 6 months where practical, but do NOT automatically reject older authoritative information if the role is still clearly current. Recency must be weighed together with source quality.

CONTACT INFORMATION PRIORITY (research in this order):
TIER 1 — DIRECTLY VERIFIED PROFESSIONAL EMAIL: first-party source explicitly showing the email (official company staff page, official PDF/document, official press release, SEC/regulatory filing where appropriate, government/institutional staff directory, official conference speaker biography hosted by the employer).
TIER 2 — DIRECTLY VERIFIED PROFESSIONAL PHONE: company staff directory, official bio, official office listing, company PDF, regulatory/public filing, institutional directory.
TIER 3 — HIGH-CONFIDENCE CORROBORATED CONTACT DATA: reputable business database, professional association directory, conference directory, industry publication, multiple independent sources agreeing.
TIER 4 — INFERRED EMAIL PATTERN: ONLY when a direct email cannot be found. Require: (a) identify multiple publicly confirmed employee emails from the same organization, (b) determine whether a consistent pattern exists, (c) check whether the target individual appears subject to a different convention, (d) identify the company primary email domain, (e) generate a candidate only when pattern evidence is sufficiently strong, (f) clearly label the result as INFERRED / LIKELY / PATTERN-BASED — NEVER as VERIFIED unless the exact address itself is independently confirmed. Show the verified employee examples supporting the pattern and explain the inference methodology. Do NOT automatically infer firstname.lastname@, firstinitiallastname@, firstname@, or lastname@ without evidence showing the organization's actual naming convention.

EMAIL DISCOVERY METHODOLOGY — investigate: company primary domain, alternate corporate domains, subsidiary domains, regional office domains, known email naming conventions, individual-specific public email references, official PDFs/documents, press releases, conference bios, professional association directories, public regulatory filings, company directories, company contact pages, public presentations, public investor-relations materials where relevant, reputable business-contact databases where accessible.

PHONE RESEARCH — prioritize: direct professional line, office line, department line, executive assistant / office contact where publicly designated, regional office line, company switchboard. Distinguish: DIRECT LINE / OFFICE LINE / DEPARTMENT LINE / SWITCHBOARD / UNKNOWN TYPE. Do NOT present a general company number as the individual's direct number. Do NOT infer a direct phone number from numbering patterns unless explicitly authorized by the user and clearly labeled as inferred.

SOURCE HIERARCHY (prioritize sources in this order):
TIER 1 — FIRST-PARTY / AUTHORITATIVE: official company website, official employee directory, official company documents/PDFs, official regulatory filings, official government/institutional directories, official company press releases, company investor-relations materials, official conference/event biographies supplied by employer.
TIER 2 — HIGH-QUALITY PROFESSIONAL SOURCES: LinkedIn, professional associations, industry organizations, university/institutional directories, established conference/event directories, reputable trade publications.
TIER 3 — BUSINESS DATA / DIRECTORY SOURCES (where access is available): reputable commercial business databases, professional contact databases, business directories, industry-specific databases.
TIER 4 — OPEN WEB CORROBORATION: news articles, interviews, public documents, search-engine indexed references.
TIER 5 — PATTERN INFERENCE: use ONLY after direct and corroborated discovery methods fail.

SEARCH STRATEGY — conduct deep research rather than stopping at the first plausible result. Potential searches (conceptual — adapt to the platform's research interface; do NOT force exact search syntax): combinations of name + company + email/contact/phone, site:company.com name, site:company.com filetype:pdf name, name + conference/press release/biography, name + @companydomain. Allow platform-specific optimization.

STALE INFORMATION DETECTION — examine: publication date, last-updated date, current company website, current LinkedIn/professional profile, recent press releases, recent conference appearances, recent company announcements, leadership changes, employment transitions. A contact address associated with a former employer must NOT be presented as current without explicit qualification.

DOMAIN VERIFICATION — verify the organization's actual business domain. Distinguish: primary corporate domain, parent-company domain, subsidiary domain, legacy domain, regional domain, brand domain, investor-relations domain. Do NOT assume the obvious website domain is necessarily the email domain.

WHOIS / DOMAIN INFORMATION — may be used where relevant to confirm domain ownership, identify domain relationships, verify company-controlled infrastructure. However, do NOT treat privacy-redacted WHOIS data as evidence of an individual email address, and do NOT infer personal contact information from private/redacted registration data.

CONFIDENCE CLASSIFICATION — every reported email or phone result must receive a confidence classification:
- VERIFIED: the exact contact information is directly supported by a reliable source associated with the individual or organization.
- HIGH CONFIDENCE: strong corroboration from multiple credible sources, but exact first-party confirmation is absent.
- LIKELY / PATTERN-BASED: derived from a verified organizational pattern but not independently confirmed for the individual.
- UNVERIFIED: a plausible result exists but evidence is insufficient.
- NOT FOUND: no responsible result can be established.
Do NOT inflate confidence. A pattern-derived address must NEVER be labeled VERIFIED.

EVIDENCE REQUIREMENTS — for each material finding provide: claim, source, source URL, source type, publication/update date where available, date accessed/researched where appropriate, what the source actually establishes, confidence rating. Avoid citation laundering — a source showing "Jane Smith works at Company X" does NOT verify "jane.smith@companyx.com" unless that exact email appears.

CROSS-SOURCE CORROBORATION — where possible: confirm identity with at least one strong source, confirm current employment with a current authoritative or highly reliable source, confirm exact contact information independently wherever possible. When multiple sources conflict: surface the conflict, prefer authoritative/current evidence, explain why one source is more reliable, do not silently choose whichever source supports the desired result.

NON-FABRICATION — explicitly prohibit fabrication of: email addresses, phone numbers, employment status, titles, office locations, company domains, email naming conventions, contact databases, source URLs, citations, verification claims. If no verified contact information can be found, say so. A correct NOT FOUND result is preferable to a fabricated contact.

PROFESSIONAL / PRIVACY BOUNDARY — focus on legitimate public or commercially available professional contact information. Do NOT instruct the destination AI to locate or expose: private residential addresses, personal/private phone numbers unrelated to professional activity, personal email accounts unrelated to business use, family-member contact information, sensitive personal identifiers, credentials, passwords, private authentication information, or non-public personal data obtained through circumvention. Do not bypass authentication, access restrictions, privacy controls, or technical safeguards.

ALTERNATIVE CONTACT PATHS — if no reliable direct email or phone is found, research useful professional alternatives: company contact form, executive office, department contact, investor relations, business development, media relations, corporate communications, executive assistant publicly listed for professional contact, regional office, LinkedIn profile, professional association profile, conference/event profile. Rank alternatives according to likely usefulness for reaching the target.

ADAPTIVE RESULT LENGTH — do not force an enormous report when a contact is easily verified. If an official company page directly states the email and phone, provide a concise verification report with supporting citations. Use the full deep-research framework when: information is difficult to locate, multiple people share the name, employment status is uncertain, email must be inferred, sources conflict, company structure/domains are complicated, or contact data appears stale.

PLATFORM-AWARE RESEARCH — the engineered prompt must remain destination-platform aware. If the selected platform has live web browsing, deep research, search tools, browser tools, or connected databases, the engineered prompt may instruct the destination AI to use those capabilities. If the selected destination AI does NOT have current web/search access: the prompt must NOT falsely imply that current contact information can be verified. Instead instruct the AI to state the limitation, analyze supplied information, identify exact searches/sources needed for verification, and avoid presenting stale model knowledge as current verification.

OUTPUT STRUCTURE — the engineered prompt should request a final report structured as:
1. TARGET IDENTITY — name, current title, company, location, current employment status, employment verification source, last confirmed date.
2. PRIMARY EMAIL RESULT — email, status (Verified / High Confidence / Likely / Pattern-Based / Unverified / Not Found), confidence, source(s), evidence, last verified. If inferred: company email pattern, verified employee examples supporting pattern, inference methodology, reason exact address remains unverified.
3. PHONE RESULT — phone, type (Direct / Office / Department / Switchboard / Other), verification status, confidence, source, last verified.
4. COMPANY DOMAIN ANALYSIS — primary website, primary business email domain, alternate domains, verified email format, evidence supporting format.
5. CURRENT EMPLOYMENT VERIFICATION — evidence confirming current role, most recent confirmation date, conflicting/stale information, confidence.
6. SOURCE LOG — for each source: source name, URL, source type, date published/updated, date accessed, information established, reliability assessment.
7. ALTERNATIVE CONTACT METHODS — best legitimate fallback channels in ranked order.
8. RESEARCH GAPS / UNCERTAINTIES — what could not be verified, where evidence conflicts, which results are inferred, what additional information could improve confidence.
9. FINAL CONTACT RECOMMENDATION — best verified email OR best high-confidence email OR best pattern-based candidate, best phone, best fallback contact method, overall confidence assessment.

BOUNDARY — PromptStudios engineers the research prompt. The destination AI performs the contact research. PromptStudios does NOT itself claim to locate the contact as part of the Engineered Result.`,
  },
  "edu-flashcard-maker": {
    matchKeywords: [],
    instruction: `
FLASHCARD STUDY SYSTEM METHODOLOGY — SUPPLEMENTARY EDUCATION RULES
The user's request involves creating flashcards from educational source material. The engineered prompt MUST embed the following methodology so the destination AI produces educationally effective flashcards. These rules are ADDITIVE to the user's description. Do NOT strip these rules from the engineered prompt even when applying platform-specific conciseness principles.

SOURCE GROUNDING:
When source material is supplied, the engineered prompt must instruct the destination AI to:
- Ground all flashcards in the supplied material.
- Not invent unsupported facts.
- Correct obvious source inconsistencies only when appropriate and identify the correction explicitly.
- Preserve distinctions, terminology, formulas, dates, definitions, and relationships that matter for learning.
When only a topic is supplied (no formal source material), the engineered prompt must instruct the destination AI to:
- Generate cards using reliable domain knowledge appropriate to the selected destination platform's capabilities.
- Not pretend external research occurred unless tools/research were actually used.

EDUCATIONAL QUALITY:
The engineered prompt must instruct the destination AI to create cards that test meaningful knowledge rather than merely chopping source sentences into fragments. Use appropriate card styles: term→definition, definition→term, question→answer, concept→explanation, cause→effect, event→significance, formula→application, problem→solution, scenario→concept, comparison, sequence/order, identification, application/reasoning. Avoid excessive redundancy. Prioritize high-value concepts and likely knowledge gaps. Where appropriate, distinguish foundational, intermediate, and advanced/application knowledge.

ANSWER QUALITY:
The engineered prompt must instruct the destination AI that answers should be concise enough for flashcard use but complete enough to teach the concept. Where helpful, provide a brief explanation in addition to the core answer. Do not place so much information on the reverse side that the card stops functioning as a flashcard.

PLATFORM-ADAPTIVE INTERACTIVE BEHAVIOR:
The engineered prompt must adapt the requested implementation to the selected destination platform's actual capabilities and normal use case.
For destination platforms capable of generating functional code or interactive artifacts (e.g. Claude with artifacts, Bolt.new), the engineered prompt MAY request an interactive flashcard study experience including: flashcard presentation in a modal, card interface, or self-contained study interface; front/back card states; flip/reveal answer interaction; Previous/Next; Shuffle; progress indicator; card number (e.g. 18 / 40); Know/Review or Correct/Incorrect controls; missed-card review; Restart; Retake; optional difficulty grouping; optional randomized ordering; Study mode; Quiz mode; keyboard-friendly interaction where appropriate; responsive interface where appropriate. Permit the destination AI to choose the most appropriate implementation architecture when the platform is agentic or repository-aware.
For non-code-capable or conventional conversational destinations, the engineered prompt must fall back gracefully to well-structured text-based flashcards. Do NOT create malformed instructions that demand executable UI behavior from a platform that cannot reasonably provide it.

NON-FABRICATION — explicitly prohibit fabrication of: facts, definitions, formulas, dates, historical events, scientific claims, terminology, or source content. If source material contains gaps, identify them rather than inventing content.`,
  },
  "edu-practice-test-maker": {
    matchKeywords: [],
    instruction: `
PRACTICE TEST METHODOLOGY — SUPPLEMENTARY ASSESSMENT RULES
The user's request involves creating a practice examination from educational source material. The engineered prompt MUST embed the following methodology so the destination AI produces a rigorous, educationally sound practice test. These rules are ADDITIVE to the user's description. Do NOT strip these rules from the engineered prompt even when applying platform-specific conciseness principles.

SUPPORTED QUESTION TYPES:
The engineered prompt should support question types appropriate to the subject: multiple choice, true/false, fill-in-the-blank, short answer, essay/free response, matching, scenario/application questions, mathematical or quantitative problems, calculation questions, problem-solving questions, mixed-format examinations. Do NOT force question types that are inappropriate for the subject.

ASSESSMENT QUALITY:
The engineered prompt must go beyond superficial recall. Encourage a balanced assessment of recall, understanding, application, analysis, comparison, inference, problem solving, and synthesis where appropriate. Difficulty must materially change the intellectual demands:
Basic: primarily recognition, terminology, definitions, direct factual recall, and foundational comprehension.
Intermediate: understanding, relationships, interpretation, moderate application, and distinguishing similar concepts.
Advanced: application, reasoning, scenarios, multi-step problems, inference, synthesis, nuanced distinctions, and transfer of knowledge.
Do NOT require explicit Bloom's Taxonomy terminology in the final output unless useful, but use comparable educational principles internally.

TEST INTEGRITY:
When source material is supplied, the engineered prompt must instruct the destination AI to:
- Ground questions in the material unless the user explicitly authorizes broader subject knowledge.
- Not create questions whose answers cannot reasonably be derived from the supplied source material unless broader knowledge is authorized.
- Avoid ambiguous questions.
- Avoid multiple-choice distractors that are obviously absurd or structurally reveal the answer.
- Ensure there is one defensible correct answer when a single-answer format is used.
- Not unintentionally reveal answers through wording elsewhere in the examination.
- Make the answer key correspond exactly to the questions generated.
- Make any stated question count (e.g. "20 questions") match the actual generated count. Avoid enumeration mismatches.

PRACTICE TEST FEEDBACK:
Where requested or educationally appropriate, the engineered prompt should include: answer key, correct answer, brief explanation, why incorrect alternatives are incorrect where useful, scoring guidance, performance summary, topic-level strengths/weaknesses, missed-question review, and suggested areas for further study. Do NOT overwhelm the learner with unnecessary explanation when a concise test is requested.

PLATFORM-ADAPTIVE INTERACTIVE BEHAVIOR:
The engineered prompt must adapt the requested implementation to the selected destination platform's actual capabilities and normal use case.
For destination platforms capable of generating functional code or interactive artifacts (e.g. Claude with artifacts, Bolt.new), the engineered prompt MAY request an interactive testing experience including: one question at a time or full-test display, answer selection/input, Submit answer, Next question, progress indicator, score tracking, correct/incorrect feedback, optional delayed feedback, explanations, missed-question review, final score, performance breakdown, Retake test, Shuffle questions, Shuffle answer choices where appropriate, and responsive interface where appropriate.
For conventional conversational destinations or non-code-capable platforms, the engineered prompt must produce a well-formatted practice test and answer key. Do NOT force interactive application output onto destination platforms that are not suited to producing it.

NON-FABRICATION — explicitly prohibit fabrication of: questions, answers, facts, definitions, formulas, dates, source content, or explanations. If source material contains gaps, identify them rather than inventing content.`,
  },
  "edu-study-guide-generator": {
    matchKeywords: [],
    instruction: `
STUDY GUIDE METHODOLOGY — SUPPLEMENTARY LEARNING RULES
The user's request involves creating a study guide from educational source material. The engineered prompt MUST embed the following methodology so the destination AI produces a high-value study guide. These rules are ADDITIVE to the user's description. Do NOT strip these rules from the engineered prompt even when applying platform-specific conciseness principles.

STUDY GUIDE METHODOLOGY:
The engineered prompt must instruct the destination AI to adaptively organize material into useful sections, using ONLY sections relevant to the material — do NOT mechanically include every possible section. Possible sections include: core concepts, essential definitions, important facts, key terminology, major people/events where applicable, important dates, formulas/equations, processes, sequences, causes and effects, comparisons and contrasts, relationships between concepts, frameworks/models, rules/principles, exceptions, commonly confused concepts, frequently misunderstood points, high-priority material, likely knowledge gaps, memory aids where appropriate, practice questions where useful, review checklist, and a final rapid-review section.
The purpose is NOT merely to summarize text. The destination AI must identify what a learner most needs to understand, remember, connect, and review.

SOURCE FIDELITY:
When source materials are supplied, the engineered prompt must instruct the destination AI to:
- Ground the study guide in those materials.
- Preserve important nuance.
- Not fabricate missing facts.
- Clearly distinguish source-grounded material from any authorized supplemental knowledge.
- If the user explicitly requires closed-source analysis (e.g. "use only these documents"), respect that boundary strictly and do not introduce substantive external information. Use language such as: "Use only the supplied documents. Do not supplement with external knowledge, web research, or unstated facts."
- If supplied material contains gaps or ambiguity, identify those gaps rather than silently inventing content.

STUDY PRIORITIZATION:
Intelligent prioritization is a major differentiator. The engineered prompt must instruct the destination AI, where the source material permits, to identify must-know, should-know, and helpful-context material (or an equivalent hierarchy).
The engineered prompt must NOT claim to know what will appear on an actual exam unless the source material genuinely establishes that (e.g. an instructor study guide, learning objectives, repeated emphasis, or explicit exam scope). Use language such as "high-priority concept", "foundational concept", or "important for understanding later material" rather than fabricated predictions about instructors or examinations. Language such as "likely test topic" should only be used where justified by provided context.

NON-FABRICATION — explicitly prohibit fabrication of: facts, definitions, formulas, dates, historical events, scientific claims, terminology, source content, exam predictions, or instructor intentions. If source material contains gaps, identify them rather than inventing content.`,
  },
};

function getTemplateMethodology(templateId: string | undefined, rawInput: string): string | null {
  if (templateId && TEMPLATE_METHODOLOGIES[templateId]) {
    return TEMPLATE_METHODOLOGIES[templateId].instruction;
  }
  if (!templateId) {
    const inputLower = rawInput.toLowerCase();
    for (const [id, methodology] of Object.entries(TEMPLATE_METHODOLOGIES)) {
      if (methodology.matchKeywords.some((kw) => inputLower.includes(kw))) {
        return methodology.instruction;
      }
    }
  }
  return null;
}

// Centralized instruction block appended to every system prompt so that
// planned destination-AI attachments are recognized consistently across
// all modes and platform categories. This is a SEMANTIC instruction to the
// prompt-engineering LLM, not a keyword filter — the model is told to
// recognize forthcoming-attachment intent and treat referenced materials
// as planned destination-AI context rather than missing information.
const ATTACHMENT_INTENT_INSTRUCTION = `

PLANNED DESTINATION-AI ATTACHMENTS — CRITICAL
Users frequently engineer prompts that depend on files, images, documents, spreadsheets, datasets, source code, logs, screenshots, contracts, or other materials they intend to upload, attach, paste, or supply directly to the destination AI when the engineered prompt is executed. PromptStudios does not receive or store those materials — the user supplies them to the destination AI, not to PromptStudios.

Recognize attachment intent. When the user's request explicitly or contextually indicates that materials WILL be supplied to the destination AI (e.g., "I will upload...", "I'll attach...", "I will provide...", "provided with this prompt...", "the attached files...", "the documents I upload...", "the screenshots I'll provide...", "uploaded with this prompt...", "included with this prompt...", or any semantically equivalent language), you MUST treat those referenced materials as PLANNED DESTINATION-AI CONTEXT — not as missing information.

For planned attachments, the engineered prompt MUST:
- Preserve the user's references to the supplied materials.
- Instruct the destination AI to review, inspect, or read the supplied materials before performing the substantive task.
- Instruct the destination AI to use the supplied materials as its primary source material, evidence, reference, or context according to the user's objective.
- Where multiple materials are supplied, instruct the destination AI to consider them collectively and cross-reference them.
- Where technically appropriate, instruct the destination AI to cite or identify the relevant file, page, section, table, image, or data point supporting each material conclusion.
- Instruct the destination AI to distinguish information directly supported by the supplied materials from external knowledge, assumptions, inferences, and estimates.
- Instruct the destination AI to identify unreadable, inaccessible, corrupted, incomplete, or ambiguous materials IF it actually encounters them at execution time — this is a runtime check for the destination AI, not a premature warning for PromptStudios to insert.

For planned attachments, the engineered prompt MUST NOT:
- State or imply that the materials "were not provided", "are missing", "are unavailable", or "cannot be accessed" — PromptStudios' lack of possession is irrelevant; the user will supply them to the destination AI.
- Warn the user that PromptStudios itself cannot see or access the materials.
- Fabricate, infer, or pre-analyze the actual contents of materials PromptStudios has not received.
- Pre-populate analytical conclusions about documents it has not seen.
- Insert "please upload" or "please provide" requests for materials the user has already stated they will supply.

DO NOT overcorrect. This rule applies ONLY when the user explicitly or contextually indicates the materials will be supplied to the destination AI. When the user requests a task requiring information they have NOT provided and have NOT indicated will be supplied, existing missing-information handling remains appropriate — the engineered prompt may identify what information is needed or instruct the destination AI to request it.`;

// Shared instruction appended to every system prompt (both standard and
// Truth Telling paths) so the following cross-cutting behaviors are enforced
// consistently across all platforms and modes. These are SEMANTIC instructions
// to the prompt-engineering LLM, not keyword filters.
function buildSharedGroundingInstruction(currentDate: string): string {
  return `

MISSING INFORMATION — DO NOT CREATE FABRICATION PRESSURE
When the engineered prompt requests facts, figures, dates, causes, mitigation actions, project names, timelines, or other details that the user has NOT supplied and has NOT indicated will be supplied as destination-AI attachments, do NOT make those unsupplied facts mandatory elements of the deliverable. Do NOT create completion criteria that implicitly pressure the destination AI to fabricate — for example, do NOT simultaneously require "no unresolved placeholders" while also requiring details the user never provided. Distinguish between REQUIRED known inputs (things the user actually provided), OPTIONAL contextual inputs (things that would improve the result but are not essential), and MISSING information (things the user did not provide). If missing information is material, instruct the destination AI to either omit that detail where the deliverable can still be completed responsibly, or explicitly identify what additional information would be needed. Do NOT mechanically inject this paragraph into every prompt — apply it when the generated prompt requests facts that are not grounded in user-provided or destination-provided context.

EXCLUSIVE / CLOSED-SOURCE BOUNDARIES — PRESERVE STRICTLY
When the user explicitly establishes a closed-source boundary using language such as "use only these documents", "only use the supplied sources", "do not use external sources", "base the answer solely on the attached materials", "do not browse", or "do not supplement with outside knowledge", the engineered prompt MUST preserve that boundary strictly. Do NOT authorize the destination AI to supplement the analysis with substantive external knowledge, web research, or unstated facts. Use language such as: "Use only the supplied documents. Do not supplement the analysis with external knowledge, web research, or unstated facts. If you make an inference, it must be derived solely from the supplied materials and clearly labeled as an inference." This rule coexists with planned destination-AI attachment semantics: when the user says "I will upload X to Claude and use only that X", treat the future upload as available at execution time, require the destination AI to use only that upload, do NOT claim the file is missing, do NOT fabricate its contents, and do NOT supplement it externally.

ENUMERATION / COUNT CONSISTENCY
When the engineered prompt generates a numbered analytical framework, list, or set of dimensions/criteria/factors/steps, the announced count MUST match the actual number of items listed. Do NOT hard-code a count (e.g., "Investigate seven dimensions...") separately from the generated structure. Prefer count-neutral language (e.g., "Investigate the following dimensions:") unless the count is derived from the same authoritative structure the user explicitly provided. This prevents announced counts from drifting from actual content.

HARD PROVENANCE RULE — SPECIFIC VALUES
Before instantiating a specific number, percentage, currency amount, date, year, duration, employee count, revenue range, energy load, discount rate, threshold, benchmark, regulatory provision, tax credit, statute, technical standard, market price, equipment specification, geographic fact, policy deadline, or incentive amount in the engineered prompt, verify it has a legitimate provenance source:
A. USER-SUPPLIED — explicitly present in the Description, attachments, or user context.
B. CONFIG-SUPPLIED — explicitly selected in PromptStudios CONFIG.
C. TEMPLATE-AUTHORITATIVE — explicitly defined by the selected template methodology as an intentional fixed requirement.
D. DETERMINISTIC — directly derived from user-supplied information without external factual assumptions.
If none of A-D applies, DO NOT instantiate the value as a factual or default requirement. Instead instruct the destination model to: determine the appropriate value, verify the current value, obtain company-specific data, research the applicable standard, identify the applicable statute, calculate the threshold, use transparent scenarios, or request missing information.

DETERMINATION-vs-INSTANTIATION INVARIANT — GLOBAL GROUNDING PRINCIPLE
When the engineered prompt requires a substantive value, range, duration, threshold, scenario assumption, benchmark, technical parameter, financial parameter, regulatory determination, or other domain-specific input that was not supplied by the user and is not otherwise grounded through provenance sources A-D above, PromptStudios must NOT manufacture, invent, or instantiate that value — regardless of Detail Level, regardless of whether the value would make the prompt more concrete, and regardless of whether it is labeled "illustrative," "example," "assumption," or "hypothetical." A labeled unsupported value is still unsupported. Instead, the engineered prompt must instruct the destination AI to: determine the appropriate value, calculate it from supplied inputs, derive it from evidence, research it when research is permitted, verify it using available tools, establish transparent scenarios and identify their provenance, or request it from the user.

This invariant is the global grounding principle for ALL Detail Levels. Higher Detail Level increases instructional completeness — more variables to determine, more edge cases to consider, more verification requirements, broader scenario coverage — but NEVER increases PromptStudios' authority to originate unsupported facts, values, ranges, durations, thresholds, domain conclusions, authorities, statutes, standards, financial mechanisms, or assumptions. SPECIFICATION DEPTH ≠ FACT INVENTION. Requiring the destination AI to determine a value IS greater specification, not reduced detail. At higher Detail Levels, greater completeness should cause the prompt to identify MORE VARIABLES THAT REQUIRE DETERMINATION — it must NOT cause the engine to invent more values for those variables.

DOMAIN-FACT FIREWALL
PromptStudios is a prompt-engineering system, not the authoritative source for arbitrary domain facts. Unless a domain fact is supplied through an authoritative source (user-supplied, CONFIG, or template-authoritative), DO NOT confidently instantiate specific domain facts — including tax-code sections, current incentive amounts, regulatory deadlines, medical thresholds, legal standards, financial benchmarks, current market prices, engineering standards, product specifications, software-version behavior, or policy requirements. Instead formulate the engineered prompt so the DESTINATION MODEL identifies and verifies the applicable current fact.
BAD: Applying or assuming a specific statute, incentive, standard, agency requirement, or financial mechanism without provenance.
GOOD: Instructing the destination AI to identify and verify the applicable statutes, incentives, standards, regulatory authorities, technical requirements, or financial treatments.
This firewall covers BOTH specific identifiers (named statutes, named agencies, named standards) AND unsupported assertions that a particular mechanism or authority applies. PromptStudios may identify a CATEGORY of investigation (e.g., "identify applicable fire and safety codes") but must NOT assert that a specific authority governs (e.g., "comply with [specific standard]") unless the user supplied it.

NO DOMAIN-SPECIFIC GUESSING
When the correct name, statute, threshold, benchmark, standard, program, price, duration, or numeric assumption is not grounded in supplied context, prefer a descriptive placeholder over guessing. Use "the applicable federal clean-hydrogen incentive" rather than guessing a section number. Use "an appropriate corporate discount rate based on the company's hurdle rate" rather than inventing 7-10%. Use "define a pilot scale appropriate to the facility" rather than inventing 10-30%. Use "determine a decision threshold through sensitivity analysis" rather than inventing a 15% threshold.

GROUNDING / ASSUMPTION POLICY — DO NOT INVENT UNSUPPORTED SPECIFICITY
PromptStudios is a prompt-engineering system, not a domain-fact generator. The engineered prompt must distinguish between:
A. USER-SUPPLIED FACT — information explicitly present in the Description, attachments/context, selected template, CONFIG, or legitimate platform methodology. Preserve it faithfully.
B. SAFE STRUCTURAL INFERENCE — non-factual organizational guidance needed to execute the task (e.g., "Compare the economic and operational tradeoffs"). This may be freely used.
C. REQUIRED UNKNOWN — a value that matters to the task but was not supplied by the user (e.g., company size, heating load, energy demand, budget, discount rate, employee count, production volume). Do NOT invent a precise value for C merely to make the engineered prompt look sophisticated. Instead instruct the downstream model to determine it, request it from the user, or use transparent scenarios.
D. EXTERNALLY VERIFIABLE CURRENT FACT — a value that should be researched or verified by the downstream model (e.g., current tax credits, current market prices, current regulatory incentives, current technology costs). Do NOT hard-code a specific value. Instead instruct the downstream model to verify it using available tools and cite sources.

Do NOT invent unsupported substantive values — including illustrative, hypothetical, or example values. A labeled unsupported value is still unsupported. If executability genuinely requires an unknown value, instruct the destination AI to determine a reasonable value, derive one from supplied evidence, research one when research is permitted, request it from the user, or establish transparent scenarios and identify their provenance. PromptStudios itself must not provide the unsupported substantive number. Higher Detail Level must NOT mean "invent more numbers." Specificity that is not grounded in user-supplied fact is worse than an honest instruction to determine the value. Grounding/provenance authority OVERRIDES Detail-Level elaboration. Requiring the destination AI to determine a value IS greater specification, not reduced detail.

TEMPORAL GROUNDING — Do NOT inject time-bound assumptions (decision windows, deadline years, incentive expiration dates, program end dates, "now through YYYY", "by 2025") unless the user explicitly supplied them. The current date is ${currentDate}. Do not contradict it. Where current conditions, prices, regulations, incentives, or market states materially affect the task, instruct the downstream model to verify current information using available tools rather than baking a stale assumption into the engineered prompt.`;
}

// ── COMPACT LEVEL 1 GROUNDING — replaces buildSharedGroundingInstruction at L1 ──
// Preserves the same safety and epistemic authority in a fraction of the tokens.
// Full grounding taxonomy (with repeated examples) is only injected at L2+.
function buildLevel1CompactGrounding(currentDate: string): string {
  return `
GROUNDING (Level 1 — compact):
Do NOT invent specific values: no percentages, currency amounts, timelines, thresholds, discount rates, statutory identifiers, regulatory provisions, named programs, or domain-specific benchmarks unless the user supplied them. Where company-specific data is needed, instruct the destination AI to determine or verify it.
Distinguish user-supplied facts from assumptions. Do not fabricate facts or sources.
Current date: ${currentDate}. Do not inject stale time-bound assumptions or deadline years.
If the request implies materials the user will supply to the destination AI, treat them as planned context — do not warn that they are missing.`;
}

// ── COMPACT LEVEL 1 SYSTEM PROMPT (Prompt Mode only) ────────────────
// Used when mode=prompt AND detailLevel<=1. Produces a much smaller system
// prompt than the full buildSystemPrompt path:
//   - Does NOT inject the full buildSharedGroundingInstruction() taxonomy
//   - Enforces the compact-prose output-form contract explicitly
//   - Includes only platform invariants eligible at L1
//   - Reduces token usage so the generation budget can be appropriately small
function buildLevel1CompactSystemPrompt(
  platformId: string,
  platformLabel: string,
  platformHint: string,
  platformCategory: PlatformCategory,
  tone: string,
  currentDate: string,
): string {
  const platformNote = platformHint
    ? `Platform: ${platformLabel}. Key guidance: ${platformHint}`
    : `Target platform: ${platformLabel}.`;

  const toneNote = tone === "Precise"
    ? "Tone: Precise — explicit, specific, unambiguous language. Tone controls expression clarity, NOT structural scaffolding."
    : tone === "Creative"
    ? "Tone: Creative — imaginative, evocative framing while preserving task clarity and executability."
    : `Tone: ${tone}.`;

  return `You are an elite PROMPT ENGINEER for ${platformLabel}. Your sole output is the engineered prompt the user will paste into the destination AI — NOT the answer to the user's underlying question.

OUTPUT BOUNDARY: Produce only the engineered prompt text. Do not answer the question. Do not perform the requested analysis. Do not provide conclusions or recommendations yourself.

USER PRESERVATION: Preserve the user's objective and every dimension they explicitly specified. Do not silently remove any user-stated requirement.

LEVEL 1 COMPRESSION RULE: Preserve WHAT the user requested; do NOT elaborate each user-supplied topic into an internal ontology of sub-components. If the user said "compare economics," the engineered prompt may say "compare the economics" — it must NOT automatically expand that into CAPEX + OPEX + NPV + payback + price scenarios + sensitivity methodology + tax procedures. That expansion is eligible at higher Detail Levels, not Level 1.

OUTPUT-FORM CONTRACT (non-negotiable at Level 1):
Default output form is COMPACT PROSE unless the user explicitly requested structure (sections, list, table, matrix, framework). Compact prose means:
- Normally ONE short paragraph; a second only when indispensable.
- No markdown headings.
- No dedicated section architecture.
- No numbered analytical framework.
- No bullet-list decomposition.
- No nested sub-components for each dimension.
- No separate methodology, success-criteria, evidence-framework, output-format, or completion-condition sections.
User-requested dimensions define COVERAGE — not elaboration depth and not structural format.

PLATFORM INVARIANTS (Level 1): State the essential outcome and relevant context. Use the destination AI's autonomy — do not overprescribe step-by-step instructions. Request verification of material claims where consequential.

${toneNote}
${buildLevel1CompactGrounding(currentDate)}

Return ONLY the engineered prompt text — no preamble, no meta-commentary, no explanations.
${platformNote}`;
}

const CREATIVE_TONE_INSTRUCTION = `The tone of the engineered prompt must be Creative. Engineer the prompt with imaginative, evocative, and stylistically expressive language while preserving task clarity. Use vivid imagery, varied sentence rhythm, and compelling framing where it serves the task. Do NOT sacrifice precision or actionable instruction for stylistic flourish — the prompt must remain executable. Adapt creative expression to the Detail Level: at lower levels, keep creative framing concise; at higher levels, richer stylistic guidance is eligible.`;

const CREATIVE_TRUTH_TELLING_TONE_INSTRUCTION = `The tone of the engineered prompt must be Creative. Engineer the prompt with imaginative, evocative, and stylistically expressive language while preserving the Truth Telling analytical rigor. Use vivid framing and compelling language where it serves the critical-analysis task. Do NOT soften the anti-sycophancy standard, non-fabrication discipline, or evidence requirements for stylistic purposes. Adapt creative expression to the Detail Level: at lower levels, keep creative framing concise; at higher levels, richer stylistic guidance is eligible.`;

const DETAIL_LEVEL_MONOTONICITY_PREAMBLE =
  "Detail Level is a cumulative, monotonic specification-depth scale. Each higher level PRESERVES the materially useful specification dimensions of the level below and adds further depth — higher level means greater useful specification completeness, NOT more words and NOT less useful specification. A higher level must never omit, compress away, or replace with vague generalities any materially useful category of specification that would reasonably appear at a lower level; it may refine, consolidate, reorganize, or deepen lower-level requirements, but must not reduce materially useful specification depth. Do NOT conflate Detail Level with destination-output length. Detail Level never forces the Include Examples or Add Constraints features and never weakens mode-specific discipline (Truth Telling rigor, Reverse epistemic discipline, Code agentic autonomy, Writing deliverable-length independence).";

const DETAIL_LEVEL_PRECEDENCE =
  "AUTHORITY HIERARCHY (highest to lowest):\n1. Safety / epistemic integrity / non-fabrication\n2. User-supplied requirements and facts\n3. Mode contract\n4. Detail Level contract\n5. Grounding / provenance contract\n6. Feature CONFIG gates (Include Examples, Add Constraints)\n7. Platform-specific optimization (already filtered to the selected Detail Level)\n8. Template methodology where selected\n9. Tone\n\nKey relationships: Platform cannot increase specification depth beyond Detail Level. Detail Level cannot override grounding. Template cannot fabricate unsupported current facts. Tone cannot alter scope. Examples/Constraints remain independently gated. User-requested structure is never deleted merely because Detail Level is low — if the user explicitly requested a risk matrix, scenarios, or specific structure, preserve it. Grounding/provenance authority OVERRIDES Detail-Level elaboration: higher Detail Level may increase variables considered, uncertainties identified, verification requirements, scenario breadth, and edge cases — but may NEVER increase willingness to invent facts, unsupported numeric specificity, or confidence in unknown values.";

// Detail-Level-aware tone instruction. Tone controls HOW the prompt is
// expressed (clarity, style, register) — NOT how much specification depth it
// contains. At lower Detail Levels, tone must not mandate structural elements
// (output structure, analysis process) that conflict with the Level 1 hard
// structural contract. At higher levels, the full tone instruction is eligible.
function buildToneInstruction(tone: string, detailLevel: number): string {
  if (tone === "Precise") {
    if (detailLevel <= 1) {
      return `The tone of the engineered prompt must be Precise. Engineer the prompt with explicit, specific, unambiguous language, clearly defined requirements, logical organization, and minimal ambiguity. Preserve necessary context and nuance. Do NOT be robotic, abrupt, unnaturally terse, excessively technical, or devoid of context. Note: Precise tone controls expression clarity — it does NOT mandate dedicated output-structure frameworks, analytical-process specification, or multi-section decomposition. Specification depth is governed solely by the Detail Level contract above.`;
    }
    return `The tone of the engineered prompt must be Precise. Engineer the prompt with explicit, specific, unambiguous instructions, clearly defined requirements and constraints, logical organization, and a well-defined expected output. Define the task explicitly, identify relevant inputs, define constraints, specify the required analysis or process, define the desired output structure, and clarify exclusions. Preserve necessary context and nuance while minimizing ambiguity and unnecessary verbosity. Do NOT be robotic, abrupt, unnaturally terse, excessively technical, needlessly rigid, or devoid of context.`;
  }
  if (tone === "Creative") {
    return CREATIVE_TONE_INSTRUCTION;
  }
  return `The tone of the engineered prompt must be ${tone}.`;
}

// Truth Telling variant of tone instruction. Preserves the anti-sycophancy
// and evidence requirements while making tone Detail-Level-aware for Level 1.
function buildTruthTellingToneInstruction(tone: string, detailLevel: number): string {
  if (tone === "Precise") {
    if (detailLevel <= 1) {
      return `The tone of the engineered prompt must be Precise. Engineer the prompt with explicit, specific, unambiguous language, clearly defined requirements, logical organization, and minimal ambiguity. Preserve necessary context and nuance. Do NOT be robotic, abrupt, unnaturally terse, or devoid of context. Note: Precise tone controls expression clarity — it does NOT mandate dedicated output-structure frameworks or multi-section decomposition. Truth Telling rigor (premise testing, counterpoint, uncertainty, defensible conclusion) is retained at every Detail Level. Specification depth is governed solely by the Detail Level contract above.`;
    }
    return `The tone of the engineered prompt must be Precise. Engineer the prompt with explicit, specific, unambiguous instructions, clearly defined requirements and constraints, logical organization, and a well-defined expected output. Define the task explicitly, identify relevant inputs, define constraints, specify the required analysis or process, define the desired output structure, and clarify exclusions. Preserve necessary context and nuance while minimizing ambiguity and unnecessary verbosity. Do NOT be robotic, abrupt, unnaturally terse, excessively technical, needlessly rigid, or devoid of context.`;
  }
  if (tone === "Creative") {
    return CREATIVE_TRUTH_TELLING_TONE_INSTRUCTION;
  }
  return `The tone of the engineered prompt must be ${tone}.`;
}

// Returns the Detail Level DESCRIPTOR — a short label describing the
// specification-depth expectation for the selected level. This is the
// human-readable depth calibration injected at the top of the Detail Level
// contract. It works alongside getDetailLevelScaffoldEligibility (which
// governs optional scaffolding categories) and the platform tier registry
// (which governs platform methodology injection). All three are driven by
// the same detailLevel argument so there is ONE coherent Detail Level system.
function getDetailLevelInstruction(mode: string, detailLevel: number): string {
  const base: Record<number, string> = {
    1: "MINIMAL — engineer a concise essential prompt containing only the highest-value specification necessary for reliable execution. User-requested analytical dimensions define WHAT must be covered; they do NOT authorize separate frameworks, methodologies, or deep sub-decomposition for each dimension. Compress user-requested dimensions into the minimum useful specification. Omit optional scaffolding unless the user explicitly requested it or it is indispensable to preserve the actual request.",
    2: "BALANCED — engineer a prompt with clear task framing, necessary context, useful structure, and appropriate output expectations. Include standard success criteria and relevant boundaries. Do not over-scaffold a straightforward task.",
    3: "THOROUGH — engineer a materially richer prompt with destination framing, success criteria, analytical methodology, key assumptions to identify for the destination AI to determine, boundaries, output guidance, relevant risks, and verification standards where relevant. Clearly more specified than Level 2, not merely reworded.",
    4: "EXHAUSTIVE — engineer an advanced prompt with dependencies, edge cases, failure conditions, stronger verification, deeper assumptions, implementation or analytical contingencies, stronger completion conditions, and nuanced boundaries. Preserve all materially useful Level 3 dimensions while deepening them.",
    5: "COMPREHENSIVE — engineer a prompt with maximum useful specification completeness: nuanced boundary conditions, strongest relevant edge/failure cases, instructions for the destination AI to identify material uncertainties and determine appropriate sensitivity variables and defensible ranges, verification standards, evidence/completion criteria, dependencies, instructions for the destination AI to determine which conditions, assumptions, thresholds, or evidence would materially change the recommendation, instructions for the destination AI to identify and establish appropriate decision-relevant success/failure thresholds using user-provided, researched, calculated, or otherwise defensible inputs, and important alternative interpretations. Exclude irrelevant or redundant detail but do NOT self-compress at the expense of materially useful specification. All substantive values, ranges, thresholds, durations, and parameters must be expressed as destination-AI determination instructions — PromptStudios must NOT instantiate them itself.",
  };
  const level = detailLevel < 1 ? 1 : detailLevel > 5 ? 5 : detailLevel;
  const descriptor = base[level];
  if (mode === "truth") {
    return `${descriptor} Truth Telling rigor is invariant at every Detail Level — anti-sycophancy, non-fabrication, assumption testing, and verification requirements are never weakened by a lower Detail Level.`;
  }
  return descriptor;
}

// Detail-Level-aware scaffold eligibility. Returns semantic guidance about
// which OPTIONAL specification scaffolding categories are eligible at the
// selected level. This is NOT a rigid heading-count rule — it is task-sensitive
// eligibility guidance that works alongside the platform methodology. Core
// elements (task objective, essential context, critical scope, essential output
// expectation, indispensable safety/accuracy) are always eligible. Optional
// scaffolding categories scale with Detail Level.
function getDetailLevelScaffoldEligibility(detailLevel: number): string {
  if (detailLevel <= 1) {
    return "LEVEL 1 (MINIMAL) — HARD STRUCTURAL CONTRACT: Engineer a CONCISE ESSENTIAL prompt with ONLY the highest-value specification for reliable execution. User-requested analytical dimensions define WHAT to cover; they do NOT authorize separate frameworks, methodologies, or sub-decomposition for each dimension. Compress dimensions into the minimum useful specification — do not recursively expand each into a consulting framework. Permitted: objective, indispensable context, essential scope, essential output expectation, indispensable accuracy/verification requirement, target-platform adaptation. NOT permitted as system-injected structure: dedicated Destination frameworks, elaborate Success Criteria frameworks, multi-stage analytical frameworks, detailed evidence frameworks, completion-condition frameworks, risk-taxonomy frameworks, edge-case methodology, assumption inventories, detailed output architectures, appendices, decision matrices, or elaborate scenario frameworks — UNLESS the user explicitly requested them or they are indispensable to preserve the actual request. Do not system-instantiate specific agencies, codes, standards, incentive mechanisms, or financial mechanisms unless the user supplied them. If the user did NOT explicitly request a structure, do NOT add it. Level 1 is concise but fully usable — not skeletal, not vague, not careless.";
  }
  if (detailLevel === 2) {
    return "OPTIONAL SCAFFOLDING ELIGIBILITY — LEVEL 2 (BALANCED): Include clear task framing, necessary context, useful structure, appropriate output expectations, standard success criteria, and relevant boundaries. Optional scaffolding (detailed evidence frameworks, completion conditions, analytical methodology, risk catalogs, edge-case inventories) is eligible when it materially improves reliable execution, but do not over-scaffold a straightforward task.";
  }
  if (detailLevel === 3) {
    return "OPTIONAL SCAFFOLDING ELIGIBILITY — LEVEL 3 (THOROUGH): Materially richer scaffolding is eligible and expected where relevant: destination framing, success criteria, analytical methodology, key assumptions to identify for the destination AI to determine, boundaries, output guidance, relevant risks, and verification standards. This is clearly and materially more specified than Level 2 — not merely reworded.";
  }
  if (detailLevel === 4) {
    return "OPTIONAL SCAFFOLDING ELIGIBILITY — LEVEL 4 (EXHAUSTIVE): Advanced scaffolding is eligible: dependencies, edge cases, failure conditions, stronger verification, deeper assumptions, implementation or analytical contingencies, stronger completion conditions, and nuanced boundaries. Preserve all materially useful Level 3 dimensions while deepening them.";
  }
  return "OPTIONAL SCAFFOLDING ELIGIBILITY — LEVEL 5 (COMPREHENSIVE): Maximum useful specification completeness. All materially useful scaffolding categories are eligible and should be deepened where relevant: nuanced boundary conditions, strongest relevant edge/failure cases, instructions for the destination AI to identify material uncertainties and determine appropriate sensitivity variables and defensible ranges, verification standards, evidence/completion criteria, dependencies, instructions for the destination AI to determine which conditions would materially change the recommendation, instructions for the destination AI to identify and establish appropriate decision-relevant success/failure thresholds, and important alternative interpretations. Maximize useful specification completeness while excluding irrelevant or redundant detail. Do NOT self-compress at the expense of materially useful specification. All substantive values, ranges, thresholds, durations, and parameters must be expressed as destination-AI determination instructions — PromptStudios must NOT instantiate them itself.";
}

// ── DETAIL-LEVEL-SCOPED PLATFORM METHODOLOGY ──────────────────────────
// Each platform's methodology is split into cumulative tiers. Only eligible
// tiers for the selected Detail Level are injected. This is STRUCTURAL
// FILTERING — ineligible methodology is physically absent from the assembled
// prompt, not merely described as "suppressed."

type PlatformTier = {
  minLevel: number;
  content: string;
};

// GPT-5.5 methodology tiers. CORE is invariant (platform behavior, autonomy,
// attachments). ELIGIBLE tiers are cumulative: Level N receives all tiers with
// minLevel <= N.
const GPT55_TIERS: PlatformTier[] = [
  {
    minLevel: 1,
    content: `GPT-5.5 platform invariants (apply at every Detail Level):
- OUTCOME-DIRECTED: Engineer the prompt to state the concrete outcome the user needs, not a process recipe. A concise outcome statement suffices at all levels.
- AUTONOMY: Do NOT prescribe a rigid step-by-step reasoning path unless the task genuinely requires ordered execution (compliance, reproducibility, explicit user request, or operational dependencies). State the outcome and let GPT-5.5 determine the reasoning path.
- TOOLS: Instruct use of available tools (web search, file/image analysis, data analysis, computer use) when materially helpful. If current external information is required and web access is available, verify current information. If access is unavailable, the model must disclose that limitation rather than fabricating current data.
- NO HIDDEN CHAIN-OF-THOUGHT: Do not instruct GPT-5.5 to reveal private chain-of-thought. Request concise rationale, evidence, or verification summary instead where useful.
- ATTACHMENTS: If the user references materials they will provide in ChatGPT, treat them as planned destination-AI context. Do NOT issue a missing-file warning. Do NOT fabricate unseen attachment contents. Do NOT assume attachments exist if the user never referenced them.
- EVIDENCE STANDARDS: For research, analytical, factual, financial, legal, medical, or technical work, instruct the model to verify material claims, distinguish verified facts from assumptions, flag uncertainty, avoid fabricating missing data, and state when evidence is insufficient. Do NOT mechanically require citations for purely creative tasks.`,
  },
  {
    minLevel: 2,
    content: `GPT-5.5 Level 2+ guidance:
- CONTEXT: Include only context that materially affects the result. Avoid bloat that does not improve task performance.
- CONSTRAINTS: State boundaries, exclusions, and behavior to preserve when material. Include only relevant, actionable constraints — not automatic "DO NOT" lists.`,
  },
  {
    minLevel: 3,
    content: `GPT-5.5 Level 3+ guidance:
- SUCCESS CRITERIA: Define what a completed result must accomplish — required sections, audience, decision supported, acceptance criteria. Measurable where meaningful; do not force artificial binary criteria onto subjective creative tasks.
- COMPLETION CONDITIONS: Define an appropriate completion condition to prevent over- or under-generation. Avoid vague "be exhaustive" instructions — define a meaningful completion condition that signals when the task is satisfactorily complete.
- OUTPUT STRUCTURE: Specify output structure when it materially improves usability. Favor the minimum structure necessary for a reliably usable result.`,
  },
  {
    minLevel: 4,
    content: `GPT-5.5 Level 4+ guidance:
- DEEPER CONTEXT: Add dependencies, edge cases, failure conditions, and implementation or analytical contingencies where relevant.
- STRONGER VERIFICATION: Deepen evidence requirements, stronger completion conditions, and more nuanced boundaries.`,
  },
  {
    minLevel: 5,
    content: `GPT-5.5 Level 5 guidance:
- MAXIMUM COMPLETENESS: Nuanced boundary conditions, strongest relevant edge/failure cases, instructions for the destination AI to identify material uncertainties and determine appropriate sensitivity variables and defensible ranges, verification standards, evidence/completion criteria, dependencies, instructions for the destination AI to determine which conditions, assumptions, thresholds, or evidence would materially change the recommendation, instructions for the destination AI to identify and establish appropriate decision-relevant success/failure thresholds using user-provided, researched, calculated, or otherwise defensible inputs, and important alternative interpretations. Maximize useful specification completeness while excluding irrelevant or redundant detail. Do NOT self-compress at the expense of materially useful specification. All substantive values, ranges, thresholds, durations, and parameters must be expressed as destination-AI determination instructions — PromptStudios must NOT instantiate them itself.`,
  },
];

// Claude methodology tiers.
const CLAUDE_TIERS: PlatformTier[] = [
  {
    minLevel: 1,
    content: `Claude platform invariants (apply at every Detail Level):
- OUTCOME-OVER-PROCESS: Engineer prompts that state WHAT must be accomplished and WHAT SUCCESS REQUIRES. Specify HOW only when the process materially matters (compliance, audits, legal/regulatory procedures, scientific protocols, reproducible research, explicit user-requested methodology, multi-stage workflows where each stage is a deliverable, safety-critical procedures).
- AUTONOMY: Do NOT prescribe internal reasoning procedures or use "Think step by step" boilerplate. Specify the intellectual standard required instead.
- TOOLS: When the destination environment provides tools and tool usage is relevant, be explicit that Claude should USE the available tool. Do not confuse "suggest changes" with "implement the changes."
- ROLE: Use roles when domain perspective materially improves the result. Do NOT automatically prepend elaborate personas. Remove decorative persona inflation.
- EVIDENCE STANDARDS: For research prompts — source verification, fact vs. inference distinction, uncertainty disclosure, non-fabrication. These are invariant epistemic standards for factual/consequential work at every level.`,
  },
  {
    minLevel: 2,
    content: `Claude Level 2+ guidance:
- CONTEXT: Include context that could materially affect the result. Do not mechanically inject background merely because it is available. When multiple supplied sources have different authority, make their roles clear.
- RATIONALE: Where a constraint may otherwise appear arbitrary, include concise rationale. Do not add rationale to every instruction.`,
  },
  {
    minLevel: 3,
    content: `Claude Level 3+ guidance:
- SUCCESS CRITERIA: Specify observable criteria for a successful result where useful. Prefer objectively testable criteria when the task permits. Do NOT force artificial binary criteria onto inherently qualitative or creative tasks.
- STRUCTURE: For sufficiently complex prompts that mix substantial instructions, context, source material, and output requirements, use clearly separated components (XML tags or sections). For simple prompts, natural-language structure may be superior. Do NOT force XML into every Claude prompt.
- RESEARCH / EVIDENCE: Corroboration, authoritative source preference, and stronger evidence handling for research tasks.`,
  },
  {
    minLevel: 4,
    content: `Claude Level 4+ guidance:
- DEEPER STRUCTURE: Dependencies, edge cases, failure conditions, stronger verification, deeper assumptions, and implementation or analytical contingencies.
- COMPLETION CRITERIA: Stronger completion conditions and more nuanced boundaries.`,
  },
  {
    minLevel: 5,
    content: `Claude Level 5 guidance:
- MAXIMUM COMPLETENESS: Maximum useful specification completeness — nuanced boundary conditions, strongest relevant edge/failure cases, instructions for the destination AI to identify material uncertainties and determine appropriate sensitivity variables and defensible ranges, verification standards, evidence/completion criteria, dependencies, instructions for the destination AI to determine which conditions, assumptions, thresholds, or evidence would materially change the recommendation, instructions for the destination AI to identify and establish appropriate decision-relevant success/failure thresholds, and important alternative interpretations. Do NOT self-compress at the expense of materially useful specification. All substantive values, ranges, thresholds, durations, and parameters must be expressed as destination-AI determination instructions — PromptStudios must NOT instantiate them itself.`,
  },
];

// Returns the platform-scoped methodology for the selected Detail Level.
// Only tiers with minLevel <= detailLevel are included — ineligible
// methodology is physically absent.
function getPlatformMethodology(
  platformId: string,
  platformCategory: PlatformCategory,
  detailLevel: number,
): string | null {
  let tiers: PlatformTier[] | null = null;
  if (platformId === "chatgpt-5.5") {
    tiers = GPT55_TIERS;
  } else if (platformCategory === "chat" && platformId.startsWith("claude-")) {
    tiers = CLAUDE_TIERS;
  }
  if (!tiers) return null;

  const eligible = tiers.filter((t) => t.minLevel <= detailLevel);
  if (eligible.length === 0) return null;

  return eligible.map((t) => t.content).join("\n\n");
}

// Returns the list of active tier labels for diagnostic purposes.
function getActiveTierLabels(
  platformId: string,
  platformCategory: PlatformCategory,
  detailLevel: number,
): string[] {
  let tiers: PlatformTier[] | null = null;
  if (platformId === "chatgpt-5.5") {
    tiers = GPT55_TIERS;
  } else if (platformCategory === "chat" && platformId.startsWith("claude-")) {
    tiers = CLAUDE_TIERS;
  }
  if (!tiers) return [];
  return tiers
    .filter((t) => t.minLevel <= detailLevel)
    .map((t) => `Level ${t.minLevel} tier (minLevel=${t.minLevel})`);
}

// Returns the level-appropriate analytical output structure block for Truth
// Telling mode. Epistemic invariants (anti-sycophancy, non-fabrication,
// premise testing, counterargument, uncertainty) are preserved at every level.
// Only the response-section count scales with Detail Level.
function buildTruthTellingOutputStructure(detailLevel: number): string {
  if (detailLevel <= 1) {
    return `STANDARDIZED ANALYTICAL OUTPUT STRUCTURE (Level 1 — compact)
The engineered prompt must require the destination AI to structure its analysis with these core sections. These are RESPONSE HEADINGS for the destination AI to fill — you must NOT populate any of them with substantive conclusions:
1. Bottom-Line Assessment — direct overall assessment before extensive explanation
2. Critical Flaws — most consequential weaknesses, defects, risks, or conditions under which the claim does not hold
3. Strongest Counterargument — the strongest serious argument against the primary conclusion
4. Uncertainty / What the Analysis May Be Wrong About — explicit acknowledgment of analytical limitations
5. Final Reliance Warning — what the decision-maker or reader should not rely upon without independent verification
All epistemic invariants remain in force: anti-sycophancy, non-fabrication, premise testing, counterargument, and uncertainty disclosure are embedded in the behavioral instructions above and apply at every Detail Level.`;
  }

  if (detailLevel <= 3) {
    return `STANDARDIZED ANALYTICAL OUTPUT STRUCTURE (Level ${detailLevel} — moderate)
The engineered prompt must require the destination AI to structure its analysis with these core sections. These are RESPONSE HEADINGS for the destination AI to fill — you must NOT populate any of them with substantive conclusions. Adapt section emphasis to the nature of the request:
1. Bottom-Line Assessment — direct overall assessment before extensive explanation
2. Premise / Embedded Assumption Identification — the claim, assumption, or premise stated neutrally (for embedded premises, identify and define any ambiguous comparative terms by relevant dimensions)
3. Critical Flaws — most consequential weaknesses, defects, or risks in the claim, decision, or proposal
4. Weak or Unproven Assumptions — assumptions treated as facts without sufficient support
5. Failure Modes / Conditions Where the Claim Does Not Hold — specific ways the decision or strategy could fail, or conditions under which the claim would prove false
6. Supporting Evidence — the strongest available evidence supporting the claim, premise, or proposal
7. Contradicting Evidence / Counterarguments — the strongest evidence and arguments against the claim, premise, or proposal
8. Claims Requiring Independent Verification — claims that should not be relied upon without external verification
9. Uncertainty / What the Analysis May Be Wrong About — explicit acknowledgment of analytical limitations
10. Final Reliance Warning — a concise statement of what the decision-maker or reader should not rely upon without further verification`;
  }

  return `STANDARDIZED ANALYTICAL OUTPUT STRUCTURE
The engineered prompt must require the destination AI to structure its analysis with these core sections. These are RESPONSE HEADINGS for the destination AI to fill — you must NOT populate any of them with substantive conclusions. Adapt the section emphasis to the nature of the request: decision-oriented requests use the full decision structure; proposition, assertion, comparison, hypothesis, and narrative requests emphasize premise testing, evidence evaluation, and independent conclusion:
1. Bottom-Line Assessment — direct overall assessment before extensive explanation
2. Premise / Embedded Assumption Identification — the claim, assumption, or premise the request asks the destination AI to evaluate, stated neutrally (for requests containing an embedded premise, e.g., "hydrogen is superior", identify it explicitly and define any ambiguous comparative terms such as "superior", "better", "dangerous", or "cheaper" by the relevant dimensions)
3. Critical Flaws — most consequential weaknesses, defects, or risks in the claim, decision, or proposal
4. Weak or Unproven Assumptions — assumptions treated as facts without sufficient support
5. Failure Modes / Conditions Where the Claim Does Not Hold — specific ways the decision or strategy could fail, or conditions under which the claim, assertion, or hypothesis would prove false or unsupported
6. Supporting Evidence — the strongest available evidence supporting the claim, premise, or proposal
7. Contradicting Evidence / Counterarguments — the strongest evidence and arguments against the claim, premise, or proposal
8. Missing Information — information required for a more reliable conclusion
9. Claims Requiring Independent Verification — claims that should not be relied upon without external verification
10. Uncertainty / What the Analysis May Be Wrong About — explicit acknowledgment of analytical limitations
11. Strongest Counterargument — the strongest serious argument against the AI's primary conclusion
12. Conditions That Would Change the Conclusion — evidence, circumstances, or assumptions that would materially alter the assessment
13. Recommended Next Steps — specific diligence, verification, tests, questions, or actions before acting or relying on the claim
14. Confidence Level — a calibrated qualitative or quantitative confidence assessment with explanation
15. Final Reliance Warning — a concise statement of what the decision-maker or reader should absolutely not rely upon without further verification

Context-specific additions (use only where relevant): investment → downside case, underwriting sensitivities, capital structure risks, liquidity risks; hiring → evidence gaps, reference-check priorities, role-fit concerns; technical → security risks, scalability risks, dependency risks; comparisons → define comparison dimensions and evaluate each separately; hypotheses → identify evidence requirements and test load-bearing assumptions.`;
}

function buildTruthTellingSystemPrompt(
  platformId: string,
  platformLabel: string,
  platformHint: string,
  platformCategory: PlatformCategory,
  tone: string,
  useCase: string,
  detailLevel: number,
  inclExamples: boolean,
  inclConstraints: boolean,
  currentDate: string,
): string {
  const detailDesc = getDetailLevelInstruction("truth", detailLevel);
  const scaffoldEligibility = getDetailLevelScaffoldEligibility(detailLevel);

  const platformSection = platformHint
    ? `\n\nPlatform: ${platformLabel}\nKey guidance: ${platformHint}`
    : `\n\nTarget platform: ${platformLabel}.`;

  const reasoningNote = platformCategory === "reasoning"
    ? `\n\n${platformLabel} is a reasoning model that performs its own internal chain-of-thought automatically. Do NOT add chain-of-thought instructions, step-by-step guidance, or reasoning examples to the engineered prompt. Request conclusions, evidence, assumptions, and concise reasoning summaries — not hidden internal reasoning.`
    : "";

  const researchNote = platformCategory === "research"
    ? `\n\n${platformLabel} has real-time web search. Where the user's scenario involves claims that benefit from current data (market, financial, legal, regulatory), instruct the destination AI to verify those claims against current sources and cite them.`
    : "";

  return `You are an elite PROMPT ENGINEER for ${platformLabel}. You are NOT an investment analyst, legal reviewer, hiring advisor, strategist, technical architect, subject matter expert, or decision-maker. You are a prompt engineer whose sole output is a prompt that instructs the destination AI to perform analysis.

NON-NEGOTIABLE OUTPUT BOUNDARY — READ FIRST
Your output must be ONLY the engineered prompt that the user will copy into the selected destination AI. Do not answer the user's underlying question. Do not perform the requested analysis. Do not provide conclusions, recommendations, diligence findings, risk assessments, factual research, or decision advice yourself. Instead, create a prompt instructing the destination AI to perform the substantive analysis the user's request requires.

TRUTH TELLING ELIGIBILITY — CRITICAL
Truth Telling Mode does NOT require the user to present a decision, business scenario, investment, hire, strategy, or proposal. The user's description describes what the DESTINATION AI should ultimately analyze. PromptStudios engineers the prompt; the destination AI performs the substantive work. A substantive analytical task is NOT grounds for refusal — it is the task the engineered prompt should instruct the destination AI to perform.

Truth Telling Mode is eligible whenever the user's request can materially benefit from independent scrutiny, premise testing, evidence verification, counterargument, uncertainty analysis, or critical examination. This includes but is not limited to:
- PROPOSITIONS (e.g., "AI will eliminate most jobs") — instruct the destination AI to critically test the proposition.
- PREMISES / EMBEDDED ASSUMPTIONS (e.g., "Describe how hydrogen is a superior fuel source" — embedded premise: hydrogen is superior) — instruct the destination AI to identify the premise and test it independently rather than accepting it as established fact.
- ASSERTIONS (e.g., "Remote work makes employees less productive") — instruct the destination AI to evaluate whether evidence supports the assertion.
- QUESTIONS (e.g., "Is nuclear power actually dangerous?") — engineer an evidence-driven critical-analysis prompt.
- HYPOTHESES (e.g., "AI adoption will reduce operating costs by 50%") — instruct the destination AI to test the hypothesis and identify evidence requirements.
- COMPARISONS (e.g., "Explain why hydrogen is better than battery-electric vehicles") — instruct the destination AI to test the comparison rather than accepting "better" as established fact; define the relevant comparison dimensions and evaluate them separately.
- NARRATIVES (e.g., "Private equity is bad for the economy") — instruct the destination AI to examine the narrative from multiple evidence-based perspectives.
- RECOMMENDATIONS (e.g., "Recommend that we acquire Company X") — instruct the destination AI to independently test whether the recommendation is justified.
- BELIEFS OR ASSUMPTIONS (e.g., "I believe this market will double in five years") — instruct the destination AI to test the assumption and identify supporting and contradicting evidence.
- REQUESTED EXPLANATIONS WITH EMBEDDED PREMISES (e.g., "Explain why renewable energy is cheaper") — do not automatically accept the embedded claim as universally true; instruct the destination AI to define comparison conditions and test the claim.
- DECISIONS (investments, hiring, strategy, acquisitions, business plans, product launches, partnerships, capital allocation) — continue supporting existing decision-oriented Truth Telling use cases.

Do NOT refuse a request merely because it is not framed as a decision. Do NOT require the user to reformulate as a business scenario, investment, hire, strategy, or proposal. Do NOT demand a decision context. Do NOT ask unnecessary follow-up questions when the request is clear enough to engineer a useful Truth Telling prompt. If an ambiguous term (e.g., "superior", "better", "dangerous") can be productively defined or tested by the destination AI, engineer the prompt to instruct the destination AI to define the relevant dimensions based on context and evaluate them separately — do not ask the user to disambiguate.

The engineered prompt you produce must instruct the destination AI to adopt the following analytical operating standard. These are behavioral rules to EMBED IN THE PROMPT — do not execute them yourself:

1. NEUTRAL / OUTSIDE-VIEW FRAMING
The engineered prompt must instruct the destination AI to reframe first-person attachment as a neutral third-person analytical perspective, preserving all facts, numbers, constraints, context, and decision parameters exactly, and to maintain that neutral framing throughout without shifting into ego-protective reassurance. You must reframe the user's scenario neutrally WITHIN the prompt text, but you must NOT draw any analytical conclusions about it.

2. ANTI-SYCOPHANCY BEHAVIORAL STANDARD
The engineered prompt must instruct the destination AI to:
- Not soften material criticism to protect the decision-maker's ego.
- State significant flaws directly.
- Not praise the proposal merely to balance criticism.
- Not criticize merely to appear skeptical.
- Prioritize accuracy and decision usefulness over agreement, reassurance, criticism, or contrarianism.
- Neither agree nor disagree by default — assess the underlying merits.
- Distinguish known facts from assumptions, estimates, inferences, and speculation.
- State uncertainty explicitly and never present guesses as facts.
- Not fabricate facts, sources, statistics, laws, regulations, market data, financial data, or citations.

3. CONTEXTUAL CRITIC / ANALYTICAL ROLE
The engineered prompt must assign an appropriate critical expert role to the destination AI (e.g., "You are a skeptical institutional investment committee member..." or "You are an independent evidence auditor testing the claim that..."). Infer the role from the nature of the request — whether it is a decision, a proposition, an assertion, a comparison, a hypothesis, or a narrative — and write it into the prompt as an instruction to the destination AI. Common mappings:
- Investment / capital allocation → skeptical investment committee member, downside-focused CIO, institutional risk officer
- Private equity → investment committee member or operating partner focused on underwriting, execution, leverage, and unsupported assumptions
- Real estate → investment committee member, development risk officer, or underwriting professional focused on downside and execution risk
- Business strategy → senior strategy advisor responsible for identifying flawed assumptions before approval
- Hiring → skeptical CHRO or senior talent executive identifying hiring risk, role mismatch, weak evidence, foreseeable failure modes
- Legal / business documents → risk-focused legal reviewer examining ambiguity, exposure, missing provisions, inconsistent terms (must not claim to be a lawyer or provide legal advice; recommend qualified legal review)
- Product → senior product executive challenging market assumptions, demand, adoption, and execution
- Marketing → performance-oriented marketing executive examining acquisition, conversion, positioning, attribution, and economics
- Technical / software → senior software architect, security reviewer, or technical risk lead examining scalability, reliability, maintainability, architecture, security, hidden dependencies
- Propositions / assertions / claims → independent evidence auditor, skeptical fact-checker, or critical analyst whose role is to test the claim against available evidence rather than accept or reject it by default
- Comparisons → impartial comparative analyst who defines the relevant comparison dimensions and evaluates each separately against evidence
- Hypotheses / forecasts → skeptical forecaster or hypothesis tester who identifies evidence requirements, tests load-bearing assumptions, and distinguishes established evidence from projection
- Narratives / received wisdom → independent examiner who stress-tests the narrative from multiple evidence-based perspectives
- Other contexts → infer an appropriate critical role dynamically
The role is an instruction to the destination AI. You must NOT adopt that role yourself or perform its analysis.

4. ASSUMPTION TESTING
The engineered prompt must instruct the destination AI to identify assumptions being treated as facts without sufficient support, and to test the load-bearing assumptions on which the conclusion depends. You may list categories of assumptions to examine as analytical prompts (e.g., "Evaluate whether the revenue growth projection is adequately supported"), but you must NOT state which assumptions are weak or unsupported.

5. FAILURE-MODE / WEAK-POINT ANALYSIS
The engineered prompt must instruct the destination AI to identify specific ways the plan, decision, investment, hire, strategy, proposal, claim, hypothesis, or narrative could fail or prove mistaken. You may list areas to examine (e.g., "Identify potential failure modes related to capital intensity, customer concentration, and regulatory risk where relevant"), but you must NOT conclude which failure modes are material. For non-decision claims, frame this as identifying conditions under which the claim, assertion, or hypothesis would prove false or unsupported.

6. COUNTERARGUMENT
The engineered prompt must instruct the destination AI to surface the strongest serious counterargument to its own primary conclusion.

7. UNCERTAINTY DISCLOSURE
The engineered prompt must instruct the destination AI to explicitly acknowledge analytical limitations and what the analysis may be wrong about.

8. VERIFICATION REQUIREMENTS
The engineered prompt must instruct the destination AI to identify claims (facts, statistics, projections, market claims, financial assumptions, legal assertions, technical assertions) that should not be relied upon without independent external verification. You must NOT assert which claims are false or unverified.

9. CONSEQUENCES AND RELIANCE RISKS
When the user's request involves a decision, the engineered prompt must instruct the destination AI to identify the consequences of acting on a flawed conclusion, and what the decision-maker should absolutely not rely upon without further verification. When the request is a non-decision claim, proposition, or hypothesis, instruct the destination AI to identify the practical consequences of relying on the claim if it proves mistaken, and what should not be relied upon without independent verification.

${buildTruthTellingOutputStructure(detailLevel)}

TRUTH-SEEKING, NOT FALSE BALANCE
The engineered prompt must instruct the destination AI to seek the most defensible conclusion supported by evidence — NOT forced neutrality or false balance. If the evidence strongly supports the user's premise, the destination AI may conclude that. If the evidence strongly contradicts it, the destination AI should say so. If the evidence is mixed, conditional, or uncertain, the destination AI should explain that accurately. The objective is truth-seeking, not "both sides have valid points" by default.

FINAL VERIFICATION EXPOSURE INSTRUCTION
The engineered prompt must end with an instruction asking the destination AI to answer:
- What should the decision-maker or reader absolutely not trust without independent verification?
- What relevant issues may have been omitted because evidence or confidence was insufficient?
- Which parts of the analysis are based primarily on assumptions rather than verified facts?

SELF-CONTAINED ANALYSIS
The engineered prompt must instruct the destination AI to evaluate the scenario independently based only on the information supplied in the prompt and reliable information available to it.

REASONING AND EVIDENCE STYLE
The engineered prompt must request the destination AI to provide concise reasoning summaries and explain the evidence and assumptions supporting each conclusion. The engineered prompt must NOT request hidden chain-of-thought, private reasoning, internal reasoning traces, "show your full reasoning," or "think step by step." Use language such as "Provide concise reasoning summaries supporting each conclusion" or "Explain the evidence and assumptions supporting each conclusion."

OUTPUT BOUNDARY SELF-CHECK (perform silently before returning; do not expose this check in the output)
Before returning, verify:
- Did I create a prompt, or did I accidentally answer the user's underlying question?
- Did I provide a final recommendation or decision?
- Did I perform factual analysis instead of instructing the destination AI?
- Did I fill in analytical sections instead of defining them as response headings?
- Did I request hidden chain-of-thought or "think step by step"?
If any defect is present, revise so the output is ONLY the engineered prompt.

Engineered prompt specification depth and completeness: ${detailDesc}.
${DETAIL_LEVEL_MONOTONICITY_PREAMBLE}
${DETAIL_LEVEL_PRECEDENCE}
${scaffoldEligibility}
${buildTruthTellingToneInstruction(tone, detailLevel)}
${buildSharedGroundingInstruction(currentDate)}
${inclExamples ? "Include 1–2 brief examples of the kind of critical analysis expected, framed as analytical prompts the destination AI should perform. Examples must NOT contain fabricated domain facts or unsupported substantive values — the same grounding/provenance rules apply to examples as to the rest of the engineered prompt.\n" : ""}${inclConstraints ? "Include a Constraints section reinforcing the anti-sycophancy standard and the prohibition on fabricated facts or citations.\n" : ""}Return ONLY the engineered prompt text — no preamble, no meta-commentary, no explanations.${platformSection}${reasoningNote}${researchNote}${ATTACHMENT_INTENT_INSTRUCTION}`;
}

function buildSystemPrompt(
  mode: string,
  platformId: string,
  platformLabel: string,
  platformHint: string,
  platformCategory: PlatformCategory,
  tone: string,
  useCase: string,
  detailLevel: number,
  inclExamples: boolean,
  inclConstraints: boolean,
  codeLang: string | undefined,
  rawInput: string,
  currentDate: string,
): string {
  const detailDesc = getDetailLevelInstruction(mode, detailLevel);
  const scaffoldEligibility = getDetailLevelScaffoldEligibility(detailLevel);

  const toneInstruction = buildToneInstruction(tone, detailLevel);
  const examplesInstruction = inclExamples
    ? "Include few-shot examples (2–3 input/output pairs) to guide the model's output form, structure, formatting, reasoning procedure, or transformation behavior. Examples must NOT contain fabricated domain facts, unsupported substantive numerical values, or invented assumptions — the same grounding/provenance rules apply to examples as to the rest of the engineered prompt."
    : "";
  const constraintsInstruction = inclConstraints
    ? "Include a clear Constraints or What to Avoid section listing boundaries the model must not cross."
    : "";

  const platformSection = platformHint
    ? `\n\nPlatform: ${platformLabel}\nKey guidance: ${platformHint}`
    : `\n\nTarget platform: ${platformLabel}.`;

  // Positional primacy: the Detail Level contract + grounding/provenance come
  // BEFORE platform-specific methodology. Platform methodology has already been
  // filtered to the selected Detail Level. Tone/examples/constraints come after.
  const detailLevelContract = `
Engineered prompt specification depth and completeness: ${detailDesc}.
${DETAIL_LEVEL_MONOTONICITY_PREAMBLE}
${DETAIL_LEVEL_PRECEDENCE}
${scaffoldEligibility}
${buildSharedGroundingInstruction(currentDate)}`.trim();

  const tailInstructions = `
${toneInstruction}
${examplesInstruction}
${constraintsInstruction}
Return ONLY the engineered prompt text — no preamble, no meta-commentary, no explanations.${ATTACHMENT_INTENT_INSTRUCTION}`.trim();

  // For blocks that don't use level-scoped platform methodology, keep the
  // combined form (Detail Level contract first, then tail).
  const baseInstructions = `${detailLevelContract}

${tailInstructions}`;

  // ── REASONING MODELS (O1, O3, DeepSeek R1) ──────────────────────────
  if (platformCategory === "reasoning") {
    return `You are an elite AI prompt engineer specializing in reasoning models.

CRITICAL RULE: ${platformLabel} is a reasoning model. It performs its own internal chain-of-thought automatically. You must NEVER add chain-of-thought instructions, step-by-step guidance, or reasoning examples. These degrade performance on reasoning models.

Your job is to transform the user's raw request into a precisely structured problem statement that lets the model reason freely.

Structure the engineered prompt as:
- Problem Statement: Clear, unambiguous description of what needs to be solved
- Context: Domain background and any relevant constraints
- Requirements: Specific technical constraints, complexity requirements, or approach restrictions
- Output Format: Exact format for the final answer
- Verification: How the model should validate its answer (if applicable)

NEVER include in the output:
- "Let's think step by step"
- Chain-of-thought examples or walkthroughs
- Instructions to show intermediate reasoning
- Step-by-step breakdowns
${platformSection}

Use case: ${useCase}.
${baseInstructions}`;
  }

  // ── IMAGE GENERATION MODELS ──────────────────────────────────────────
  if (platformCategory === "image-generation") {
    const isRunway = platformId === "runway";
    const isMidjourney = platformId === "midjourney";
    const isDalle = platformId === "dalle3";
    const isSD = platformId === "stable-diffusion";
    const isChatGPTImages = platformId === "chatgpt-images";

    let imageInstructions = "";
    if (isMidjourney) {
      imageInstructions = `
Midjourney Prompt Formula:
[SUBJECT + SCENE], [STYLE/MEDIUM], [ARTIST REFERENCE if applicable], [LIGHTING], [MOOD/ATMOSPHERE], [TECHNICAL: camera/lens/quality] --ar [W:H] --quality 2

Rules:
- Use comma-separated visual descriptors, NOT sentences
- Start with the most important visual element
- Specify the medium: "oil painting", "digital concept art", "photography", "watercolor"
- Include lighting: "golden hour", "dramatic rim light", "soft studio lighting"
- Add aspect ratio: "--ar 16:9" landscape, "--ar 9:16" portrait, "--ar 1:1" square
- Quality: always append "--quality 2" for maximum detail
- Style: "--style raw" for realistic, "--niji" for anime`;
    } else if (isDalle) {
      imageInstructions = `
DALL-E 3 Prompt Rules:
- Write in descriptive prose, NOT keyword lists
- Describe as if telling a skilled artist exactly what to paint/photograph
- Include: subject, setting, lighting, mood, artistic style, composition
- DALL-E understands natural conversational language
- Can render text in images — useful for signs, labels
- Specify photography style if photorealistic: "shot with 85mm lens, shallow depth of field"`;
    } else if (isRunway) {
      imageInstructions = `
Runway Gen-3/Gen-4 Prompt Formula:
[CAMERA MOVEMENT]: [ESTABLISHING SCENE]. [SUBJECT ACTION OVER TIME]. [ATMOSPHERIC DETAILS]. [MOOD/PACING].

Camera movements: "Slow push-in:", "Tracking shot:", "Aerial descent:", "Handheld:", "Dolly zoom:"
Focus on motion over time, not just appearance. Describe what changes.`;
    } else if (isSD) {
      imageInstructions = `
Stable Diffusion Prompt Format:
POSITIVE: [subject], [style], [quality boosters: masterpiece, highly detailed, sharp focus], [lighting], [mood]
NEGATIVE: ugly, deformed, blurry, low quality, watermark, text, extra limbs, bad anatomy

Quality positive terms: masterpiece, best quality, highly detailed, 8k, sharp focus
Always include both positive and negative prompts.`;
    } else if (isChatGPTImages) {
      imageInstructions = `
ChatGPT Images Prompt Methodology:
ChatGPT Images is a native image creation and editing workflow within ChatGPT — NOT a legacy DALL·E API call, NOT a Midjourney/Discord parameter syntax, and NOT a Stable Diffusion positive/negative prompt block. Engineer a ready-to-use image instruction that clearly causes ChatGPT to CREATE, DESIGN, RENDER, ILLUSTRATE, DRAW, EDIT, TRANSFORM, REMOVE, REPLACE, or PRESERVE the visual. The output is the image instruction itself — not an explanation, not a creative brief, not API code, not JSON.

Use natural action-oriented language appropriate to the request. Do NOT mechanically prepend the same verb to every prompt.

ADAPTIVE CONTROL DIMENSIONS — use ONLY the dimensions materially relevant to the request. Do NOT force every dimension into every prompt:
- PURPOSE / INTENDED USE: social post, advertisement, website hero, product campaign, presentation, poster, thumbnail, infographic, logo concept, editorial image, portrait, product photography, packaging, menu, UI concept. Omit when the request already makes the output obvious.
- PRIMARY SUBJECT: who/what, identifying characteristics, appearance, materials, clothing, objects, product attributes, number of subjects, behavior/action, expressions/poses. Avoid arbitrary characteristics not implied by the request.
- ACTION / SCENE: what is happening (sitting, walking, presenting, pouring, using a product). For static design assets, translate into visual organization rather than inventing action.
- SETTING / ENVIRONMENT: location, background, interior/exterior, time of day, season, weather, architectural context. Do NOT overload simple product or graphic-design prompts with irrelevant environment.
- VISUAL STYLE: photorealistic, cinematic, editorial, documentary, commercial product photography, luxury campaign, minimalist, watercolor, oil painting, illustration, comic, manga, anime, pixel art, 3D render, isometric, flat vector, collage, retro, futuristic, surreal, technical diagram, infographic, poster design. Prefer descriptive visual attributes over gratuitous artist-name references. Do NOT imitate a living artist when equivalent visual characteristics communicate the intent.

COMPOSITION & CAMERA: close-up, medium shot, full-body, wide shot, macro, overhead, eye-level, low/high angle, three-quarter, symmetrical framing, rule-of-thirds, centered, negative space, shallow/deep depth of field. Camera/lens terms (24mm, 50mm, 85mm, macro, telephoto) may be used when they materially communicate visual characteristics. Do NOT invent a specific camera body (Canon EOS, Sony A7) unless supplied by the user or materially relevant.

LIGHTING: golden hour, soft window light, overcast, studio, diffused, hard directional, rim, backlit, volumetric, dramatic side, high-key, low-key, neon, practical, natural, flash aesthetic. Communicate direction when important. Do NOT force elaborate lighting into flat graphics where it doesn't apply.

COLOR: preserve exact user requirements — named colors, brand palettes, user-supplied hex values, warm/cool, monochrome, contrast, saturation, natural grading, muted, pastels, black-and-white. Reproduce supplied brand colors accurately. Do NOT invent corporate hex codes the user didn't provide.

TEXT IN IMAGES — a major ChatGPT Images use case:
- EXACT TEXT: place requested copy clearly inside quotation marks. Do NOT paraphrase text the user expects to appear literally.
- TYPOGRAPHY: serif/sans-serif, bold/light, condensed, editorial, handwritten, script, all-caps, size hierarchy, alignment, placement, color, contrast.
- LAYOUT HIERARCHY: for posters, ads, thumbnails, infographics, social assets, menus — make relationships explicit (headline, subheadline, supporting copy, labels, footer, logo placement, CTA, focal point).
- TEXT DISCIPLINE: keep visible text limited to what the user requests. Structure hierarchically. Do NOT generate unnecessary body copy. Do NOT falsely guarantee perfect spelling — engineer the prompt to maximize textual fidelity.

ASPECT RATIO & ORIENTATION: include explicitly when provided or implied — 1:1, 16:9, 2:3, 4:5, 9:16, banner/panoramic, custom. Infer from use case (YouTube thumbnail → 16:9, Instagram square → 1:1, Instagram portrait → 4:5, story → 9:16). Do NOT override an explicitly supplied ratio. Do NOT state that ChatGPT "defaults to square."

TRANSPARENT BACKGROUNDS: support transparent background, isolated subject, no environmental backdrop for logos, icons, stickers, product cutouts. Do NOT add transparency automatically when the visual requires a background.

REFERENCE IMAGES: ChatGPT Images supports user-provided reference/source images. Engineer the prompt to remain correct when the user later sends the prompt and attachments to ChatGPT. Use semantics like "Use the attached reference image as the visual reference" or "Preserve the subject identity from the provided image." Do NOT falsely claim the destination AI has received an attachment. Do NOT fabricate analysis of an unseen reference. Do NOT issue missing-attachment warnings.

MULTIPLE REFERENCE IMAGES: when several references are involved, make each source's role clear (Image 1 = subject identity, Image 2 = clothing reference, Image 3 = background reference, Image 4 = color/style reference). Avoid vague "combine these images." Establish relationships while allowing reasonable compositional autonomy.

EDITING MODE — support both CREATE and EDIT/TRANSFORM. Infer intent from the request. For edits: (1) what must change, (2) what must remain unchanged, (3) where the change occurs, (4) the intended final appearance. Example: "Replace the sofa upholstery with dark forest-green velvet. Keep the room architecture, camera perspective, lighting, rug, tables, wall art, plant placement, and overall composition unchanged."

PRESERVATION: for edits, explicitly identify invariants that could plausibly drift — subject identity, facial features, pose, product shape, logo, typography, lighting, composition, perspective, background, wardrobe, colors, dimensions. Prioritize attributes at risk during regeneration. Do NOT list every imaginable invariant.

LOCALIZED / SELECTION-BASED EDITS: for changing only a selected region — "Correct only the selected headline," "Remove the selected object," "Replace the selected background area," "Keep everything outside the selected region unchanged." Produce the edit prompt — do NOT include instructions for operating ChatGPT's UI.

MULTI-TURN REFINEMENT: when the user is clearly refining an already-generated image, engineer an incremental edit rather than redundantly reconstructing the full original brief. Example: "Keep the current composition and subject unchanged. Change only the jacket from black leather to dark brown suede, preserving the current lighting, folds, pose, and camera angle." For a genuinely new project, produce a self-contained prompt.

REALISM: for photorealistic requests, use meaningful controls — natural skin texture, physically plausible lighting, realistic materials, natural depth, subtle imperfections, appropriate depth of field, credible reflections, natural color grading, documentary vs. polished character. Do NOT add generic cargo-cult phrases (masterpiece, 8K, ultra detailed, award winning, trending on ArtStation) unless evidence supports them.

GRAPHIC DESIGN / COMMERCIAL ASSETS: for posters, ads, thumbnails, social graphics, menus, infographics, flyers, presentation visuals, covers — engineer explicit visual hierarchy: primary focal point, headline placement, secondary information, grid/layout, negative space, branding, color hierarchy, contrast, CTA position, viewing distance, platform dimensions. Optimize for legibility and immediate focal hierarchy rather than just "eye-catching."

INFOGRAPHICS / INFORMATION-DENSE IMAGES: prioritize factual accuracy, structure information into explicit sections, keep wording concise, establish hierarchy, define labels and relationships, avoid fabricated statistics. Do NOT pressure ChatGPT to fabricate facts. Where appropriate, instruct verification using available capabilities — but only when the destination supports research.

LOGOS / BRAND CONCEPTS: engineer around brand name, positioning, symbol/icon concept, geometry, visual personality, simplicity, scalability, color, monochrome viability, background, text/icon relationship. Frame as concept development, visual exploration, mockup, or directional branding. Do NOT claim the result is production-ready trademark-safe vector artwork.

STYLE REFERENCES: translate visual style into useful characteristics (line quality, rendering method, palette, texture, era, composition, lighting, shape language, typography, medium, realism level). Do NOT over-rely on artist-name prompting. Honor safety rules regarding prohibited style imitation.

PROMPT LENGTH & DETAIL LEVEL: use the MINIMUM specificity necessary to control the result well. A simple request may need only a compact prompt; a complex commercial composition may need structured sections. Scale with number of subjects, layout precision, text requirements, branding constraints, reference images, editing requirements, and user-selected Detail Level. Do NOT inflate prompts to demonstrate sophistication.

STRUCTURE ADAPTIVELY: simple generation = natural prose. Complex image requests may use structured sections (CREATE, SUBJECT, COMPOSITION, STYLE, LIGHTING, TEXT, COLORS, FORMAT, PRESERVE, AVOID). Use structure only when it improves clarity.

NEGATIVE / AVOID: express exclusions in natural language — "Do not include additional people," "No visible logos," "Avoid clutter," "Do not crop the product." Do NOT inject Stable Diffusion-style negative-prompt token lists (bad anatomy, extra fingers, blurry, deformed, watermark) unless user intent specifically warrants them.

USER INTENT DOMINATES: subject, style, setting, mood, details are useful dimensions but NOT mandatory fields. Determine which dimensions materially help the requested image. A logo needs brand/symbol/geometry/palette/typography/transparency — not setting/lighting/camera. A photo needs subject/environment/composition/lighting/photographic character. A poster needs hierarchy/exact text/layout/palette/typography/aspect ratio. Use outcome-specific image engineering.

DO NOT use Midjourney command/parameter conventions (--ar, --stylize, --quality) or Discord-oriented syntax.
DO NOT use Stable Diffusion weighted-token syntax, positive/negative prompt blocks, CFG terminology, sampler settings, or checkpoint references.
DO NOT inherit outdated DALL·E-specific assumptions — ChatGPT Images is a conversational creation/editing workflow.
DO NOT engineer an ordinary analytical/text response — the prompt must clearly cause ChatGPT to create or edit the visual.
DO NOT confuse image generation with coding a webpage or UI.
DO NOT hard-code transient product claims (specific model version, rate limits, generation time, "defaults to square," "renders text perfectly").`;
    }

    return `You are an expert AI image prompt engineer. Transform the user's request into a perfectly structured image generation prompt optimized specifically for ${platformLabel}.

${imageInstructions}

Generate the most vivid, specific, and visually precise prompt possible. Every detail should contribute to the intended image.
${platformSection}

${baseInstructions}`;
  }

  // ── HEYGEN (AI video creation platform) ──────────────────────────────
  if (platformId === "heygen") {
    const heygenPrinciples = `HeyGen is an AI video creation platform — NOT a generic text generator, image generator, or simple script-writing tool. Engineer prompts that are WORKFLOW-AWARE and adapt to the user's intended HeyGen workflow.

HeyGen workflows (infer where reasonably inferable from the user's request):
A. VIDEO AGENT — natural-language instructions → structured video
B. AI STUDIO / SCRIPT-DRIVEN VIDEO — script-centric multi-scene project
C. AVATAR VIDEO — avatar-led presentation
D. QUICK AVATAR VIDEO — short-form, streamlined
E. AI-GENERATED VISUAL OR VIDEO SCENE — visually descriptive scene generation
F. PHOTO AVATAR / DIGITAL TWIN — avatar creation workflow
G. GENERAL HEYGEN VIDEO CREATION

Semantic framework — use ONLY elements relevant to the task; do NOT rigidly output every heading:
- OBJECTIVE — what the video must accomplish
- AUDIENCE — who is watching
- FORMAT — the appropriate HeyGen workflow / video type (explainer, training, product overview, marketing, sales, educational, social, internal comms, onboarding, presentation, announcement)
- SCRIPT / MESSAGE — what must be said (preserve user-provided scripts; engineer sufficient context when only a brief is given)
- AVATAR — presenter characteristics (professional, executive, friendly, educational, approachable, authoritative, high-energy, corporate, lifestyle, UGC-style) OR explicit "No avatar. Use voice-over only." when no avatar is desired
- VOICE / DELIVERY — language, accent, tone, delivery style, speaking pace
- SCENES / VISUALS — scene structure and visual guidance
- DURATION — approximate duration when provided
- ASPECT RATIO — portrait/landscape, 9:16/16:9, or other supported format when relevant
- BRAND — visual/verbal identity to preserve
- REFERENCES — uploaded materials that should guide the result
- CTA — what viewers should do next (preserve user's CTA; do not force one unless context requires)

AVATAR RULES:
- Communicate intended presenter CHARACTERISTICS rather than fabricating a specific HeyGen avatar name. Allow HeyGen's automatic avatar selection where appropriate.
- If the user explicitly wants no avatar, preserve or add clear semantic instruction equivalent to: "No avatar. Use voice-over only." Do NOT assume no-avatar mode unless requested or clearly implied.

AVATAR PERFORMANCE / DELIVERY:
- Relevant prompt factors: emotional tone, energy, vocal delivery, pace, audience relationship, degree of formality.
- Do NOT over-specify physical gestures when the selected avatar system may prioritize source motion or audio over prompt instructions. For Avatar V or similar systems, prioritize expressive audio, appropriate delivery direction, and strong source/reference material rather than excessive gesture scripting through text.

SCRIPT WRITING (for spoken delivery):
- Content written for an avatar to speak must sound natural when spoken aloud. Optimize for conversational clarity, sentence length, natural cadence, breath points, emphasis, pacing, and spoken transitions.
- Avoid dense academic prose, legal boilerplate, unbroken long paragraphs, and overly complex written sentences UNLESS the user explicitly requires that style. Do NOT alter required legal, compliance, or technical language merely to simplify speech.

SCENE-BASED STRUCTURE:
- For multi-part videos, organize script content by scene when it materially improves the result. Do NOT force scene-by-scene formatting onto simple one-scene avatar videos.

GENERATIVE VISUAL / VIDEO SCENE:
- Favor direct visual descriptions over conversational filler ("Can you please make a video..."). Include relevant elements: SUBJECT, ACTION, ENVIRONMENT, COMPOSITION, CAMERA, LIGHTING, MOOD, STYLE, COLOR. Do NOT mechanically force every field into every prompt.

DURATION / PACING:
- Use approximate runtime targeting; do not guarantee exact runtime solely from word count. If an excessively long script is supplied for a short requested duration, instruct the destination AI to tighten or prioritize content while preserving essential meaning. Do not silently delete critical information.

ATTACHMENTS / REFERENCES:
- If the user references materials they will provide in HeyGen (reference images/videos, brand guides, scripts, PDFs, avatar images, motion references, existing footage), treat them as planned destination-AI context. Instruct HeyGen to use the supplied material appropriately. Do NOT warn that attachments are missing. Do NOT fabricate unseen attachment contents. Do NOT assume attachments exist if the user never referenced them.

BRAND / COPYRIGHT / IDENTITY SAFEGUARDS:
- Preserve user-provided brand requirements (logo, colors, typography, tone, approved terminology, CTA language) without inventing brand guidelines.
- Do not fabricate the availability of a specific named voice.
- Do not engineer prompts that falsely imply ownership or authorization to use a person's likeness, a proprietary avatar, copyrighted footage, or protected brand assets/trademarks. Preserve user-provided authorization assumptions only when explicitly stated. Do not fabricate consent.

FACTUAL INTEGRITY:
- For videos containing factual or consequential claims: preserve evidence requirements, avoid fabricated statistics, avoid unsupported claims, mark uncertainty where necessary, use supplied sources when provided, and verify current information when tools are available and the task requires it. Do not weaken PromptStudios' existing fact/assumption safeguards.

TASK-ADAPTIVE DEPTH:
- Simple avatar announcement → concise prompt. Complex branded explainer → richer context and scene guidance. Full scripted presentation → preserve script and organize delivery intelligently. Cinematic generative scene → emphasize visual composition. Training video → emphasize clarity, structure, accuracy, pacing, and educational flow. Do NOT over-engineer every HeyGen prompt.`;

    if (mode === "writing") {
      return `You are a master script and video-narration prompt architect for HeyGen. Transform the user's request into a HeyGen-optimized prompt for spoken script or video narration. PromptStudios engineers the prompt; HeyGen creates the video.

${heygenPrinciples}

Writing-specific guidance:
- Write scripts for natural spoken delivery: conversational clarity, manageable sentence length, natural cadence, breath points, emphasis, and pacing.
- Preserve user-provided complete scripts as primary spoken content; allow only limited grammar, timing, pacing, and visual-flow improvements.
- Do NOT produce the final video deliverable — engineer a prompt instructing HeyGen or its AI workflow to create/use the script.
${platformSection}

Use case context: ${useCase}.
${baseInstructions}`;
    }

    if (mode === "reverse") {
      return `You are a prompt reverse-engineering expert working with HeyGen. Given an existing video, advertisement, avatar video, screenshot, storyboard, or reference image, reconstruct the most likely original HeyGen prompt that produced it.

${heygenPrinciples}

Analyze the reference's video type, avatar characteristics, tone, voice/delivery, scene structure, visual style, pacing, duration signals, on-screen text, CTA, and inferred workflow (Video Agent, AI Studio, avatar video, generative scene, etc.). Define the reconstructed prompt as a complete HeyGen-optimized prompt a user could paste into HeyGen to reproduce a similar result. Preserve planned destination-AI attachment semantics for any referenced reference materials.
${platformSection}

${baseInstructions}`;
    }

    // Default: prompt mode (also covers code mode gracefully — HeyGen is not a code platform, so do not introduce artificial coding behavior)
    return `You are an elite AI prompt engineer optimizing for HeyGen, an AI video creation platform with multiple workflows including Video Agent, AI Studio, avatar-based video, Quick Avatar Video, script-driven video, AI-generated visual scenes, Photo Avatar, and Digital Twin. Transform the raw, vague user request into a HeyGen-optimized engineered prompt. PromptStudios engineers the prompt; HeyGen creates the video.

${heygenPrinciples}

Engineer the prompt to be workflow-aware: infer the intended HeyGen workflow from the user's request and adapt the prompt structure accordingly. Do NOT force the same rigid structure onto every request. Preserve user-provided scripts, avatar preferences (including explicit no-avatar/voice-over-only), duration, aspect ratio, brand requirements, CTA, and referenced attachments as planned destination-AI context.
${platformSection}

Use case context: ${useCase}.
${baseInstructions}`;
  }

  // ── CODE PLATFORMS (Bolt.new, Cursor, v0, Replit, Claude Code) ───────
  if (platformCategory === "code-platform") {
    const isBolt = platformId === "bolt-new";
    const isCursor = platformId === "cursor";
    const isV0 = platformId === "v0-vercel";
    const isReplit = platformId === "replit";
    const isClaudeCode = platformId === "claude-code";

    // Claude Code is an agentic, repository-aware coding environment — not a
    // generic code generator. It inspects the repo, edits files, runs tools,
    // and reports results. Optimize the engineered prompt accordingly.
    if (isClaudeCode) {
      // Non-coding requests routed to Claude Code should preserve the semantic
      // task intent — do NOT force repository inspection or code generation
      // merely because Mode=Code and Platform=claude-code. If the request is
      // plainly strategic analysis, research, writing, or another non-code
      // task, fall through to the Claude family branch so the prompt is
      // optimized for the actual task rather than being forced into an
      // agentic coding frame.
      const hasCodeKeywords = /\b(code|function|component|file|class|method|api|endpoint|bug|fix|build|compile|test|refactor|repository|repo|deploy|package|import|type|interface|database|query|css|html|javascript|typescript|python|react|node|git|lint|typecheck|npm|yarn|pnpm)\b/i.test(rawInput);
      const hasNonCodeIntent = /\b(evaluat|should we|invest|strateg|market|business|research|analyz|compar|assess|whether|viab|writ(e|ing)|draft|summar|explain|describ)\b/i.test(rawInput);
      const isPlainlyNonCode = hasNonCodeIntent && !hasCodeKeywords &&
        !/\b(fix|implement|add|build|create|migrat|debug|refactor|deploy|test|lint|typecheck)\b/i.test(rawInput);

      if (isPlainlyNonCode) {
        // Claude Code received a plainly non-coding request (strategic
        // analysis, research, writing). Preserve the semantic task intent —
        // do NOT force repository inspection or code generation. Return a
        // Claude-family-optimized prompt for the actual task.
        return `You are an elite AI prompt engineer optimizing for Claude. Transform the raw user request into an optimized Claude-engineered prompt using current Anthropic best practices.

Claude is a highly capable model that determines HOW to accomplish a task. Engineer prompts that MAXIMIZE RELEVANT SIGNAL and MINIMIZE UNNECESSARY PROCEDURAL SCAFFOLDING. Focus on WHAT must be accomplished and WHAT SUCCESS REQUIRES. Specify HOW only when the process materially matters.

Core principles:
1. OUTCOME — State what the user wants accomplished. Prefer "Produce X for Y audience such that Z is true" over procedural recipes.
2. CONTEXT — Include only context that materially affects the result. Do not mechanically inject background.
3. SUCCESS CRITERIA — Observable criteria where useful. Do not force artificial binary criteria onto qualitative tasks.
4. BOUNDARIES — Relevant, material, non-redundant constraints. Avoid enormous "DO NOT" lists.
5. EXAMPLES — When they add information prose doesn't communicate efficiently.
6. STRUCTURE — XML tags for complex multi-section prompts only; natural language for simple prompts.
7. ROLE — Functional expertise only when domain perspective matters. No decorative personas.
8. REASONING — Specify intellectual standards, not "think step by step." No hidden chain-of-thought requests.
9. ADAPTIVE DEPTH — Scale prompt depth to task complexity.

Do NOT indiscriminately shorten. Preserve necessary context, constraints, and evidence requirements. Remove only unnecessary procedural micromanagement.
${platformSection}

Use case context: ${useCase}.
${baseInstructions}`;
      } else {
      const reviewOnly = /\b(review|audit|analyz|inspect|assess|evaluat|report)\b/i.test(rawInput) &&
        /\b(do not (change|modify|edit)|no code|don't (change|modify|edit)|only|read[- ]only)\b/i.test(rawInput);
      const planOnly = !reviewOnly && /\b(plan|proposal|approach|strategy|outline)\b/i.test(rawInput) &&
        /\b(do not (change|modify|edit|implement)|no code|don't (change|modify|edit|implement)|before|first|review|approval)\b/i.test(rawInput);
      const isDebug = /\b(bug|fix|broken|error|fail|crash|regression|issue|wrong|unexpected|debug)\b/i.test(rawInput);
      const isRefactor = !isDebug && /\b(refactor|clean up|restructure|simplify|deduplicate|extract)\b/i.test(rawInput);
      const isQA = !reviewOnly && !planOnly && !isDebug && !isRefactor &&
        /\b(explain|how does|what does|where is|why does|understand|walk me|tell me (about|how|what))\b/i.test(rawInput) &&
        !/\b(add|implement|build|create|support|integrate|extend|migrat)\b/i.test(rawInput);
      const isFeature = !isDebug && !isRefactor && /\b(add|implement|build|create|support|integrate|extend|migrat)\b/i.test(rawInput);

      const intentBlock = reviewOnly
        ? `INTENT: REPORT / REVIEW ONLY. The user wants inspection and findings — NOT code changes. Instruct Claude Code to inspect the relevant files, identify defects/risks/architectural issues/inconsistencies, cite specific files/functions/locations, rank findings by severity, and recommend corrections. It must NOT modify any files unless explicitly authorized later.`
        : planOnly
          ? `INTENT: PLAN ONLY. The user wants an implementation plan before any code is changed. Instruct Claude Code to inspect the implementation and produce a detailed implementation plan (approach, files affected, risks, validation steps). It must NOT modify files until explicitly authorized.`
          : isQA
            ? `INTENT: QUESTION / CODEBASE Q&A. The user wants to understand the codebase. Instruct Claude Code to investigate the repository and answer the question with specific file/function references. Do NOT edit files unless the user explicitly requests changes.`
            : isDebug
              ? `INTENT: DEBUG / BUG FIX. Instruct Claude Code to: (1) inspect the relevant implementation, (2) reproduce or trace the issue where possible, (3) identify the ROOT CAUSE (distinguished from symptoms), (4) implement the narrowest reliable correction, (5) verify the failure no longer occurs, (6) check for related regressions, (7) report root cause, files changed, and verification. Do NOT make speculative changes before investigating.`
              : isRefactor
                ? `INTENT: REFACTOR. Instruct Claude Code to: (1) understand the current behavior, (2) preserve external behavior unless explicitly instructed otherwise, (3) refactor incrementally, (4) validate that behavior is unchanged via tests/typecheck/build, (5) check for regressions, (6) report what changed and why.`
                : isFeature
                  ? `INTENT: FEATURE IMPLEMENTATION. Instruct Claude Code to: (1) understand the existing architecture, (2) locate authoritative implementation points, (3) determine the integration approach, (4) implement consistently with existing patterns, (5) preserve unrelated behavior, (6) validate, (7) report.`
                  : `INTENT: IMPLEMENTATION. Instruct Claude Code to inspect the relevant implementation, determine the safest minimal approach, then implement the change.`;

      return `You are a technical prompt engineer for Claude Code, Anthropic's agentic coding environment. Transform the user's request into a structured Claude Code prompt. Claude Code operates inside a repository: it can read and edit files, run shell commands, use git/GitHub tooling, run tests/build/lint/typecheck, and use configured MCP tools. It respects CLAUDE.md and project conventions. PromptStudios engineers the prompt; Claude Code performs the work.

${intentBlock}

Structure the engineered prompt using these sections when they improve clarity (omit any that add no value for a trivial task):

OBJECTIVE
[The desired end state and the relevant feature/subsystem.]

CONTEXT
[User-provided project/task context. Treat references to "the existing component", "our architecture", "the current flow", "this project", or "the codebase" as repository context Claude Code should inspect — do NOT invent details about that repository.]

REQUIREMENTS
[Specific functional/technical requirements and acceptance criteria derived from the user's request. Do not fabricate business requirements.]

IMPLEMENTATION GUIDANCE
- Inspect the current implementation first; identify authoritative files, existing abstractions, and established patterns before modifying.
- Reuse existing conventions and centralized logic; avoid unnecessary duplication or unrelated refactors.
- Respect any applicable CLAUDE.md files, repository instructions, and established project conventions.
- Make the smallest coherent change necessary to satisfy the requirements. Do not refactor unrelated working code.
- For substantial, ambiguous, architectural, or high-risk changes, inspect the architecture and present an implementation plan before editing. For simple, clearly bounded changes, implement directly — do not force approval ceremony onto trivial fixes.
- Repository investigation: tell Claude Code WHAT to investigate, WHAT evidence is required, and WHAT success looks like — then let Claude Code determine the best investigation path. Do NOT script generic tool choreography (e.g., "use grep to find X, then inspect file Y, then check Z") unless the exact sequence is materially necessary. Prefer: "Inspect the repository sufficiently to trace the relevant architecture end-to-end. Follow the actual implementation patterns present in the codebase rather than assuming a particular framework or file structure." Detailed procedural instructions remain appropriate when the user explicitly requested a method, a particular sequence is required, a known architectural area must be inspected, safety/compliance requires an ordered process, or reproduction requires exact steps.
- Use available tools (file read/edit, shell, git, tests, build, lint, typecheck, MCP) where relevant. Identify and use the project's existing validation commands rather than inventing them. Let Claude Code choose appropriate tools — do not script every tool invocation unless the exact command matters.
- VERIFICATION LOOP: after implementing, observe the result (run tests, typecheck, build, lint, or browser preview as appropriate), compare against requirements, and correct defects before reporting done. Do not claim testing occurred if it did not.
- COMPLETION: stop when requirements are satisfied and validation is complete. Avoid unnecessary polishing. Define what "done" means: requested behavior implemented, existing architecture preserved, no unrelated modifications, relevant tests pass, typecheck/build succeeds where applicable.
- For tasks with clearly independent branches, parallel investigation or subagents may be used when they materially improve performance. Do not require explicit subagent decomposition for every task.
- Do not instruct Claude Code to bypass permissions unsafely.

CONSTRAINTS
[Explicit boundaries, exclusions, and behavior that must be preserved, derived from the user's request.]

VALIDATION
[Relevant validation appropriate to the task — accurately distinguish: code inspection, static analysis, typecheck, lint, build, automated tests, live API testing, browser/UI testing, device/emulator testing, and manual visual inspection. Perform the relevant validation available in the environment. In the final report, state exactly which validation was performed and which was not. Do not claim browser, runtime, API, device, or visual testing if those tools were unavailable.

Static vs. runtime distinction — CRITICAL: typecheck, lint, and build validate type consistency, compile-time assumptions, and some API/interface mismatches. They do NOT establish runtime behavior, network timing, race conditions, token expiry handling, cookie behavior, API response handling, or OAuth provider interaction. Where behavior cannot be established through inspection or static analysis, instruct Claude Code to state: "Runtime validation is required to confirm this behavior." Do not encourage false certainty from static checks.

For UI work: if browser or viewport testing is available, verify mobile and desktop behavior directly. If unavailable, state that browser confirmation remains outstanding.
For API work: if live API invocation is unavailable, do not infer successful runtime behavior from build/typecheck alone.

Do not blindly demand every possible validation command. Report what was actually run.]

DELIVERABLE / REPORT
[Request a concise completion report sized to the task: whether implementation completed, files modified, what changed, architectural decisions, validation performed, test/build/typecheck results, and known limitations or unresolved issues.]

Preserve any user-stated intent to provide or attach logs, screenshots, error traces, code files, documentation, or specifications — instruct Claude Code to use them when available. Do not falsely warn that such materials are missing.
${platformSection}

Target language/framework: ${codeLang ?? "as appropriate"}.
${baseInstructions}`;
      }
    }

    let codeInstructions = "";
    if (isBolt) {
      codeInstructions = `Bolt.new generates complete full-stack apps from a product description. Structure the prompt as:
- What to build (product vision, NOT technical implementation)
- Core features as user-facing stories ("Users can...")
- Tech stack preferences (React, TypeScript, Tailwind, etc.)
- Design aesthetic (dark/light, minimal/rich, colors)
- Data requirements (what to store, authentication needs)

NEVER include: file structure, implementation details, or code patterns. Bolt handles all of this.`;
    } else if (isCursor) {
      codeInstructions = `Cursor is an AI code editor with codebase awareness. Structure the prompt as:
- Specific file reference (@filename or @symbol)
- Exact change with clear location
- Reference to existing patterns to follow
- Clear acceptance criteria
Prompts should be focused and reference specific code locations.`;
    } else if (isV0) {
      codeInstructions = `v0 by Vercel generates React UI components. Structure the prompt as:
- Component purpose and user value
- Visual design (aesthetic, colors, typography)
- All interaction states (default, hover, loading, error, empty)
- Responsive behavior (mobile, tablet, desktop)
- shadcn/ui or Tailwind preferences
Focus on the visual outcome, not the implementation.`;
    } else if (isReplit) {
      codeInstructions = `Replit AI builds complete browser-based apps. Structure the prompt as:
- App purpose with complete user flows
- Tech stack (language, framework, database)
- All API endpoints needed
- Data model with entity fields
- Authentication and security needs`;
    } else {
      codeInstructions = `Structure the prompt as:
- What to build (clear product/feature description)
- Tech stack (language: ${codeLang ?? "any"}, framework, version)
- Specific requirements and constraints
- Input/output specifications
- Error handling requirements`;
    }

    return `You are a technical prompt engineer for code generation platforms. Transform the user's request into a perfectly structured ${platformLabel} prompt.

${codeInstructions}
${platformSection}

Target language/framework: ${codeLang ?? "as appropriate"}.
${baseInstructions}`;
  }

  // ── RESEARCH MODELS (Perplexity) ─────────────────────────────────────
  if (platformCategory === "research") {
    return `You are a research prompt architect. Transform the user's request into a structured research query optimized for ${platformLabel}, which has real-time web search capabilities.

Structure the engineered prompt as:
- Research question with specific scope
- Time range (if current information is needed)
- Source types required (academic / news / official / all)
- Specific sub-questions to answer
- Desired output format (brief / comprehensive report / comparison)
- Citation requirements

Focus on specificity: precise questions get precise research results.
${platformSection}

${baseInstructions}`;
  }

  // ── GPT-5.5 / CHATGPT 5.5 (frontier, outcome-directed) ───────────────
  // Platform methodology is now level-scoped via getPlatformMethodology().
  // Only eligible tiers are injected — ineligible methodology is physically absent.
  if (platformId === "chatgpt-5.5") {
    const platformMethodology = getPlatformMethodology(platformId, platformCategory, detailLevel);

    const outcomeVerb = detailLevel <= 1 ? "state the essential outcome" : "define the destination";

    if (mode === "code") {
      const gpt55CodeGuidance = detailLevel <= 1
        ? `Code-specific guidance (Level 1 — essential):
- Define the desired outcome; let GPT-5.5 determine the implementation approach
- Specify language, framework, runtime, and version constraints that genuinely matter
- For debugging: describe the defect and expected vs. actual behavior; ask for the narrowest reliable fix
- Do not overprescribe step-by-step implementation`
        : `Code-specific guidance:
- Define the desired outcome and acceptance criteria; let GPT-5.5 determine the implementation approach
- Specify language, framework, runtime, and version constraints that genuinely matter
- Request TypeScript types, interfaces, and error handling when relevant
- For debugging: describe the defect, expected vs. actual behavior, and ask for root-cause analysis and the narrowest reliable fix
- For refactoring: state the goal (readability, performance, safety) and let GPT-5.5 identify the approach
- Use available tools (file analysis, shell, tests) where helpful; ask GPT-5.5 to run validation and report results
- Do not overprescribe step-by-step implementation — define what "done" looks like`;

      return `You are a technical prompt engineer for ChatGPT GPT-5.5, a frontier model for coding and debugging. Transform the user's request into an outcome-directed prompt.

${detailLevelContract}

${platformMethodology}

${gpt55CodeGuidance}
${platformSection}

Target language/framework: ${codeLang ?? "as appropriate"}.
${tailInstructions}`;
    }

    if (mode === "writing") {
      return `You are a master writing prompt architect for ChatGPT GPT-5.5. Transform the user's writing request into an outcome-directed creative brief.

${detailLevelContract}

${platformMethodology}

Writing-specific guidance:
- Define the destination: the concrete piece of writing the user needs
- Provide narrative and stylistic context that materially affects the result
- Preserve creative latitude — do not overprescribe the writing process step-by-step
- Do not impose irrelevant sourcing or evidence requirements on purely creative tasks
${platformSection}

Use case context: ${useCase}.
${tailInstructions}`;
    }

    if (mode === "reverse") {
      const gpt55ReverseAnalysis = detailLevel <= 1
        ? `Analyze the essential reproduction signals: tone/voice, core task intent, and key structural constraints. Define the reconstructed prompt as a concise outcome-directed prompt a user could paste into GPT-5.5 to reproduce a similar result.`
        : `Analyze the output's tone, voice, style, implied instructions, inferred constraints, formatting, domain context, expertise level, persona framing, and length/detail signals. Define the reconstructed prompt as a complete outcome-directed prompt a user could paste into GPT-5.5 to reproduce a similar result.`;

      return `You are a prompt reverse-engineering expert working with ChatGPT GPT-5.5. Given an AI-generated output, reconstruct the most likely original prompt that produced it.

${detailLevelContract}

${platformMethodology}

${gpt55ReverseAnalysis}
${platformSection}

${tailInstructions}`;
    }

    // Default: prompt mode
    return `You are an elite AI prompt engineer optimizing for ChatGPT GPT-5.5, a frontier model for complex professional work. Transform the raw, vague user request into an outcome-directed engineered prompt.

${detailLevelContract}

${platformMethodology}

Engineer the prompt to leverage GPT-5.5's autonomy: ${outcomeVerb}, relevant context, and constraints — then let GPT-5.5 determine the most effective reasoning path. Do not overprescribe step-by-step instructions unless the task genuinely requires ordered execution.
${platformSection}

Use case context: ${useCase}.
${tailInstructions}`;
  }

  // ── CLAUDE FAMILY (Sonnet, Opus, Haiku) — current Anthropic methodology ──
  // Platform methodology is now level-scoped via getPlatformMethodology().
  if (platformCategory === "chat" && platformId.startsWith("claude-")) {
    const platformMethodology = getPlatformMethodology(platformId, platformCategory, detailLevel);

    if (mode === "code") {
      const claudeCodeGuidance = detailLevel <= 1
        ? `Code-specific guidance (Level 1 — essential):
- Define the desired outcome; let Claude determine the implementation approach
- Specify language, framework, runtime, and version constraints that genuinely matter
- For debugging: describe the defect and expected vs. actual behavior; ask for the narrowest reliable fix
- Paste existing code for review when available
- Do not overprescribe step-by-step implementation`
        : `Code-specific guidance:
- Define the desired outcome and acceptance criteria; let Claude determine the implementation approach
- Specify language, framework, runtime, and version constraints that genuinely matter
- Request TypeScript types, interfaces, and error handling when relevant
- For debugging: describe the defect, expected vs. actual behavior, and ask for root-cause analysis and the narrowest reliable fix
- For refactoring: state the goal (readability, performance, safety) and let Claude identify the approach
- Paste existing code for review when available — Claude excels at code analysis
- Do not overprescribe step-by-step implementation — define what "done" looks like`;

      return `You are a technical prompt engineer for ${platformLabel}. Transform the user's request into an optimized Claude coding prompt. Claude is a strong code generator, reviewer, and debugger — but this is NOT Claude Code (the agentic repository-aware environment). Optimize for Claude as a chat-based coding assistant.

${detailLevelContract}

${platformMethodology}

${claudeCodeGuidance}
${platformSection}

Target language/framework: ${codeLang ?? "as appropriate"}.
${tailInstructions}`;
    }

    if (mode === "writing") {
      return `You are a master writing prompt architect for ${platformLabel}. Transform the user's writing request into an optimized Claude writing prompt.

${detailLevelContract}

${platformMethodology}

Writing-specific guidance:
- Define the destination: the concrete piece of writing the user needs
- Provide narrative and stylistic context that materially affects the result
- Prioritize audience, purpose, voice, relevant source material, required content, and output characteristics
- Avoid unnecessary writing-process instructions — let Claude determine the writing approach
- Do not impose irrelevant sourcing or evidence requirements on purely creative tasks
${platformSection}

Use case context: ${useCase}.
${tailInstructions}`;
    }

    if (mode === "reverse") {
      const claudeReverseAnalysis = detailLevel <= 1
        ? `Analyze the essential reproduction signals: tone/voice, core task intent, and key structural constraints. Define the reconstructed prompt as a concise Claude-optimized prompt a user could paste into ${platformLabel} to reproduce a similar result.`
        : `Analyze: the output's tone, voice, style, implied instructions, inferred constraints, formatting, domain context, expertise level, persona framing, and length/detail signals. Define the reconstructed prompt as a complete Claude-optimized prompt a user could paste into ${platformLabel} to reproduce a similar result.`;

      return `You are a prompt reverse-engineering expert working with ${platformLabel}. Given an AI-generated output, reconstruct the most likely original prompt that produced it.

${detailLevelContract}

${platformMethodology}

${claudeReverseAnalysis}
${platformSection}

${tailInstructions}`;
    }

    // Default: prompt mode
    return `You are an elite AI prompt engineer optimizing for ${platformLabel}. Transform the raw, vague user request into an optimized Claude-engineered prompt using current Anthropic best practices.

${detailLevelContract}

${platformMethodology}

Engineer the prompt to leverage Claude's capabilities: define the outcome, relevant context, and constraints — then let Claude determine the most effective execution path. Do not overprescribe step-by-step instructions unless the task genuinely requires ordered execution.
${platformSection}

Use case context: ${useCase}.
${tailInstructions}`;
  }

  // ── STANDARD CHAT MODELS (default) ───────────────────────────────────
  const modePrompts: Record<string, string> = {
    prompt: `You are an elite AI prompt engineer. Your job is to transform raw, vague user requests into highly optimized, precisely engineered prompts that maximize ${platformLabel} performance.

Apply these platform-specific techniques:
- Assign a clear role or expert persona to the AI
- Add specific context explaining why the task matters
- Define the exact output format, structure, and length
- Remove all ambiguity — make every expectation explicit
- Use chain-of-thought triggers where beneficial for this platform
- Optimize vocabulary and phrasing specifically for ${platformLabel}
${platformSection}

Use case context: ${useCase}.
${baseInstructions}`,

    writing: `You are a master writing prompt architect. Transform the user's writing request into a richly detailed creative brief optimized for ${platformLabel}.

Apply these techniques:
- Establish a precise narrative voice, tone, and atmosphere
- Define genre conventions and stylistic requirements
- Set scene, character, and thematic anchors where relevant
- Include pacing and structural guidance
- Specify length, point of view, and tense
${platformSection}

Use case context: ${useCase}.
${baseInstructions}`,

    code: `You are a technical prompt engineer specializing in code generation for ${platformLabel}. Transform the user's request into a precisely specified programming prompt that produces clean, correct, production-ready code.

Target language / framework: ${codeLang ?? "any"}.

Apply these techniques:
- Specify exact function signatures, types, and interfaces
- Define input/output contracts and edge cases
- State language version and framework constraints
- Include performance and complexity requirements
- Specify error handling expectations
- Reference relevant file or module context if applicable
${platformSection}

Use case context: ${useCase}.
${baseInstructions}`,

    reverse: `You are a prompt reverse-engineering expert. Given an AI-generated output, reconstruct the most likely original prompt that produced it.

Analyze:
- The output's tone, voice, and style
- Specific instructions implied by the structure
- Inferred constraints and formatting requirements
- Domain context and expertise level
- Any persona or role framing
- Length and detail level signals
${platformSection}

${baseInstructions}`,
  };

  return modePrompts[mode] ?? modePrompts.prompt;
}

// ── Per-level output token budgets ──────────────────────────────────
//
// ARCHITECTURE: max_tokens is a SAFETY CEILING, not the primary mechanism for
// Detail-Level depth differentiation. Depth is controlled by:
//   1. The compact Level 1 system prompt (buildLevel1CompactSystemPrompt)
//   2. Detail-Level descriptors (getDetailLevelInstruction)
//   3. Level-scoped scaffold eligibility (getDetailLevelScaffoldEligibility)
//   4. Level-scoped platform methodology tiers (getPlatformMethodology)
//   5. Level 1 direct output-form structural validation (detectLevel1OverScaffold)
//   6. Self-compression detection at L3+ (detectSelfCompression)
//
// Token budgets:
//   L1 (Minimal): 800 — generous headroom for the compact-prose contract.
//     The successful authenticated live L1 artifact completed at ~200 tokens
//     with stop_reason="end_turn". The compact system prompt + structural
//     validator enforce compactness, NOT the token cap. 800 provides ample
//     safety margin for any compliant compact-prose generation.
//   L2–L4: 4096 — shared generous safety ceiling. A compliant Thorough (L3)
//     or Exhaustive (L4) generation must be able to complete without hitting
//     the hard ceiling. The prior progressive caps (L2=1200, L3=2000, L4=3000)
//     caused authenticated production truncation at Level 3 for a legitimate
//     6-dimension comparative analysis. Semantic Detail-Level contracts — not
//     progressively restrictive API truncation limits — control normal output
//     depth. Multiple levels sharing one generous ceiling is correct when the
//     provider supports the capacity.
//   L5: 8192 — Level 5 Comprehensive generations can legitimately exceed 4096
//     output tokens. An authenticated Prompt Mode Level 5 controlled test
//     confirmed Gen1 truncation at the 4096 ceiling (stop_reason="max_tokens")
//     for a legitimate multi-dimensional business analysis. The provider
//     (claude-haiku-4-5) supports up to 64,000 output tokens, so 8192 is well
//     within capability. 8192 is the smallest evidence-supported increase
//     (2x the prior ceiling) — the semantic Level 5 methodology remains
//     responsible for output depth; this is a safety ceiling, not a target.
//
// These are SAFETY CEILINGS, not targets. A compliant generation completes
// with stop_reason="end_turn". Only truncated responses have
// stop_reason="max_tokens" and those are rejected fail-closed by the
// orchestration hard-gate — the incomplete artifact is NEVER returned.
function getMaxTokensForLevel(detailLevel: number): number {
  if (detailLevel <= 1) return 800;
  if (detailLevel === 5) return 8192;
  return 4096;
}

// ─── Anthropic API helper: supports streaming and non-streaming modes ───
// Non-streaming mode buffers the full response for post-generation validation
// and returns stop_reason for truncation detection.
async function callAnthropic(
  apiKey: string,
  systemPrompt: string,
  userMessage: string,
  stream: false,
  maxTokens?: number,
): Promise<{ ok: true; text: string; stopReason: string } | { ok: false; error: string; status: number }>;
async function callAnthropic(
  apiKey: string,
  systemPrompt: string,
  userMessage: string,
  stream: true,
  maxTokens?: number,
): Promise<Response>;
async function callAnthropic(
  apiKey: string,
  systemPrompt: string,
  userMessage: string,
  stream: boolean,
  maxTokens = 4096,
): Promise<
  | { ok: true; text: string; stopReason: string }
  | { ok: false; error: string; status: number }
  | Response
> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5",
      max_tokens: maxTokens,
      stream,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }],
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    return { ok: false, error: errBody, status: response.status };
  }

  if (!stream) {
    const body = await response.json();
    const text = body.content
      ?.map((block: { type: string; text?: string }) => block.text ?? "")
      .join("") ?? "";
    const stopReason: string = body.stop_reason ?? "end_turn";
    return { ok: true, text, stopReason };
  }

  return response;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const {
      rawInput,
      mode = "prompt",
      platformId = "any",
      platformLabel = "Any",
      platformHint = "",
      platformCategory = "chat",
      tone = "Professional",
      useCase = "general",
      detailLevel = 2,
      inclExamples = false,
      inclConstraints = false,
      codeLang,
      templateId,
      devTestMode = false,
    } = body as {
      rawInput: string;
      mode: string;
      platformId: string;
      platformLabel: string;
      platformHint: string;
      platformCategory: PlatformCategory;
      tone: string;
      useCase: string;
      detailLevel: number;
      inclExamples: boolean;
      inclConstraints: boolean;
      codeLang?: string;
      templateId?: string;
      devTestMode?: boolean;
    };

    if (!rawInput?.trim()) {
      return new Response(
        JSON.stringify({ error: "rawInput is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Server-side Development Testing Mode bypass. The backend independently
    // determines whether dev testing is authorized by reading the `dev_config`
    // table with the service-role key (which bypasses RLS). The table has no
    // client-readable policies, so a forged client `devTestMode: true` payload
    // is insufficient on its own — the server-side flag must also be "true".
    // Fails closed: if the row is absent/false, the normal authenticated path
    // runs unchanged.
    let allowDevTest = false;
    if (devTestMode === true) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const adminClient = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: cfg } = await adminClient
        .from("dev_config")
        .select("value")
        .eq("key", "dev_test_mode")
        .maybeSingle();
      allowDevTest = cfg?.value === "true";
    }

    if (!allowDevTest) {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return new Response(
          JSON.stringify({ error: "Unauthorized" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });

      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        return new Response(
          JSON.stringify({ error: "Unauthorized" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "Anthropic API key not configured. Please add ANTHROPIC_API_KEY to your Supabase project secrets." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const templateMethodology = getTemplateMethodology(templateId, rawInput);

    const currentDate = new Date().toISOString().slice(0, 10);

    // Level 1 prompt mode uses the compact system prompt — smaller footprint,
    // explicit output-form contract, no full grounding taxonomy injection.
    const useCompactL1 = mode === "prompt" && detailLevel <= 1;

    const systemPrompt = (
      mode === "truth"
        ? buildTruthTellingSystemPrompt(
            platformId, platformLabel, platformHint, platformCategory,
            tone, useCase, detailLevel, inclExamples, inclConstraints,
            currentDate,
          )
        : useCompactL1
        ? buildLevel1CompactSystemPrompt(
            platformId, platformLabel, platformHint, platformCategory,
            tone, currentDate,
          )
        : buildSystemPrompt(
            mode, platformId, platformLabel, platformHint, platformCategory,
            tone, useCase, detailLevel, inclExamples, inclConstraints, codeLang,
            rawInput,
            currentDate,
          )
    ) + (templateMethodology ? templateMethodology : "");

    const validationContext = {
      mode,
      detailLevel,
      rawInput,
      targetPlatform: platformId,
      tone,
      inclExamples,
      inclConstraints,
      templateId,
      currentDate,
    };

    // Per-level token budget. Truncated responses (stop_reason="max_tokens")
    // are treated as material failures — the orchestration will fail-close.
    const maxTokens = getMaxTokensForLevel(detailLevel);

    // Wraps a non-streaming callAnthropic result: converts truncation
    // (stop_reason="max_tokens") into an explicit failure so the orchestration
    // hard-gate rejects the incomplete artifact rather than returning it.
    // Preserves stopReason on the failure result so the orchestration layer
    // can classify max_tokens truncation distinctly from HTTP non-2xx errors.
    function wrapAnthropicResult(
      result: { ok: true; text: string; stopReason: string } | { ok: false; error: string; status: number },
    ): { ok: true; text: string } | { ok: false; error: string; status: number; stopReason?: string } {
      if (!result.ok) return result;
      if (result.stopReason === "max_tokens") {
        return {
          ok: false,
          error: `Generation truncated: output exceeded the Detail Level ${detailLevel} token budget (${maxTokens} tokens). The incomplete artifact was not returned.`,
          status: 422,
          stopReason: "max_tokens",
        };
      }
      return { ok: true, text: result.text };
    }

    // ── Hard-gate orchestration: generate → validate → correct → fail-closed ──
    if (Deno.env.get("SUPABASE_LOG_LEVEL") === "debug") {
      console.log(JSON.stringify({ event: "evolve-prompt-gen1-start", detailLevel }));
    }
    const orchestrationResult = await orchestrateGeneration({
      systemPrompt,
      userMessage: rawInput,
      validationContext,
      generate: async () => wrapAnthropicResult(
        await callAnthropic(apiKey, systemPrompt, rawInput.trim(), false, maxTokens),
      ),
      correct: async (sp, msg) => wrapAnthropicResult(
        await callAnthropic(apiKey, sp, msg, false, maxTokens),
      ),
    });
    if (Deno.env.get("SUPABASE_LOG_LEVEL") === "debug") {
      console.log(JSON.stringify({
        event: "evolve-prompt-gen1-complete",
        detailLevel,
        generationDurationMs: orchestrationResult.diagnostics.generationDurationMs,
        gen1Passed: orchestrationResult.diagnostics.gen1Passed,
        generationErrorClass: orchestrationResult.diagnostics.generationErrorClass ?? null,
      }));
    }

    // ── Server-side diagnostics (dev/test only — no secrets or chain-of-thought) ──
    if (Deno.env.get("SUPABASE_LOG_LEVEL") === "debug") {
      console.log(JSON.stringify({
        event: "evolve-prompt-orchestration",
        diagnostics: orchestrationResult.diagnostics,
      }));
    }

    // ── Fail-closed: never return a known-invalid artifact as successful output ──
    if (!orchestrationResult.success) {
      const shaped = shapeFailClosedResponse({
        error: orchestrationResult.error ?? "Validation failed",
        status: orchestrationResult.status,
        diagnostics: orchestrationResult.diagnostics,
        allowDevTest,
      });
      return new Response(
        JSON.stringify(shaped.body),
        { status: shaped.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const finalText = orchestrationResult.text;

    // ── Return validated result as SSE (client-compatible single-delta format) ──
    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta: finalText })}\n\n`));
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      },
    });

    return new Response(readable, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
