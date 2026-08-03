export type PlatformCategory = 'chat' | 'reasoning' | 'image-generation' | 'code-platform' | 'research' | 'agent' | 'design' | 'workspace';

export interface PlatformOptimization {
  category: PlatformCategory;
  versions: string[];
  strengths: string[];
  structure: string;
  techniques: string[];
  antiPatterns: string[];
  exampleStructure: string;
  codeGuidance?: string;
  imageGuidance?: string;
}

export const PLATFORM_OPTIMIZATIONS: Record<string, PlatformOptimization> = {

  any: {
    category: 'chat',
    versions: ['Any model'],
    strengths: [
      'Universal best practices work across all models',
      'Role assignment improves output quality on every platform',
      'Explicit output format reduces hallucination across models',
    ],
    structure: `Use this universal structure:
- Role: Assign a clear expert persona
- Task: Specific, unambiguous objective
- Context: Why this task matters / background
- Output Format: Exact format required (JSON, markdown, list, etc.)
- Examples: 1-2 examples if the task is complex
- Constraints: Hard limits and what to avoid`,
    techniques: [
      'Assign a role: "You are an expert [domain] specialist..."',
      'Use XML-like tags for structured inputs: <context>, <examples>, <format>',
      'Specify output format explicitly before the task',
      'Use "Let\'s think step by step" for complex reasoning tasks',
      'Add success criteria: "The output is successful if..."',
    ],
    antiPatterns: [
      'Avoid vague directives like "do your best" or "be helpful"',
      'Don\'t assume shared context — state all relevant background',
      'Avoid mixing multiple unrelated tasks in a single prompt',
    ],
    exampleStructure: `You are an expert [DOMAIN] specialist.

Task: [Clear, specific objective]

Context: [Why this matters and relevant background]

Output Format: [Exact format: JSON / Markdown / bullet list / etc.]

Example:
Input: [example input]
Output: [example output]

Constraints:
- [Constraint 1]
- [Constraint 2]`,
  },

  'chatgpt-4o': {
    category: 'chat',
    versions: ['GPT-4o'],
    strengths: [
      'Excellent instruction-following for complex structured tasks',
      'Strong code generation with TypeScript and modern frameworks',
      'Great at multi-step reasoning with explicit chain-of-thought',
      'Good at creative writing with personality and tone control',
      'Excellent at JSON and structured data output',
    ],
    structure: `GPT-4o follows instructions literally — be explicit:
- System message: Define role, constraints, and behavior
- User message: Specific task with all context included
- Output format: Specify exactly (JSON schema, markdown, etc.)
- Examples: Provide 1-2 input/output pairs for complex tasks`,
    techniques: [
      'Use "Let\'s think step by step" for complex reasoning',
      'Specify output format with a schema or example: "Return a JSON object with keys: title, summary, tags"',
      'Use role-playing framing: "You are a senior [role]. Your task is..."',
      'Break complex tasks into numbered sub-steps',
      'Use temperature guidance in prompt: "Be creative" vs "Be precise and factual"',
    ],
    antiPatterns: [
      'Avoid vague outputs — GPT-4o needs explicit format instructions',
      'Don\'t assume GPT-4o knows your project context without explaining it',
      'Avoid asking for multiple outputs in one prompt if they need different tones',
      'Don\'t use overly long system messages — focus on what matters',
    ],
    exampleStructure: `# Role
You are a senior [ROLE] with deep expertise in [DOMAIN].

# Task
[Clear, specific task description in 1-3 sentences]

# Output Format
Return a JSON object with this structure:
{
  "title": "string",
  "content": "string",
  "tags": ["string"]
}

# Example
Input: [example]
Output: [example output]

# Constraints
- [Specific constraint]
- Length: [exact length requirement]`,
    codeGuidance: `For code generation with GPT-4o:
- Specify language, framework version, and runtime (e.g., "Node.js 20 / TypeScript 5.3")
- Request TypeScript types and interfaces explicitly
- Ask for error handling and edge cases
- Specify linting rules: "Use ESLint with Airbnb config"
- Request working, tested code with usage examples`,
  },

  'chatgpt-o1': {
    category: 'reasoning',
    versions: ['O1', 'O1-mini'],
    strengths: [
      'Advanced reasoning and multi-step problem solving',
      'Excellent at complex mathematics and proofs',
      'Strong at logic puzzles and algorithm design',
      'Great at scientific analysis and verification',
      'Self-corrects reasoning during generation',
    ],
    structure: `CRITICAL: O1 is a reasoning model. DO NOT guide its reasoning.
Provide:
- Clear problem statement (what, not how)
- All relevant constraints and requirements
- Desired output format only
- Success criteria
O1 shows its own chain-of-thought automatically.`,
    techniques: [
      'State the problem directly — no step-by-step guidance needed',
      'Provide constraints: "Use only O(n log n) complexity" or "No external libraries"',
      'Request verification: "Check your solution against these test cases"',
      'Ask for confidence: "Indicate if you\'re uncertain about any part"',
      'Use for: hard math, algorithm design, logic proofs, complex analysis',
    ],
    antiPatterns: [
      'NEVER say "Let\'s think step by step" — O1 does this automatically',
      'DO NOT provide intermediate reasoning examples or chain-of-thought prompts',
      'AVOID asking O1 to "show your work" — it already does',
      'Don\'t add unnecessary context that isn\'t part of the problem',
      'Avoid vague problem statements — O1 needs precise specifications',
    ],
    exampleStructure: `Problem: [Clear, precise problem statement]

Constraints:
- [Constraint 1: e.g., time complexity, approach restrictions]
- [Constraint 2]

Input format: [How data is provided]
Output format: [Exact expected output]

Test cases:
- Input: [example] → Expected: [output]
- Input: [example] → Expected: [output]`,
  },

  'chatgpt-o3': {
    category: 'reasoning',
    versions: ['O3'],
    strengths: [
      'Expert-level reasoning across all domains',
      'Advanced mathematics including graduate-level proofs',
      'Complex scientific analysis and hypothesis testing',
      'Multi-domain synthesis and novel problem solving',
      'Highest accuracy on competitive programming and math benchmarks',
    ],
    structure: `Same approach as O1 but for the hardest problems:
- Very precise problem statement
- All domain context and constraints
- Specify verification depth required
- Let O3 reason deeply without guidance`,
    techniques: [
      'Use for the most complex problems where O1 may struggle',
      'Specify verification level: "Verify this thoroughly with formal proof"',
      'Ask for multiple approaches if needed: "Provide 2 different solution strategies"',
      'Request confidence levels: "Rate your confidence 1-10 for each step"',
      'Provide domain context: "This is a competitive programming problem from [context]"',
    ],
    antiPatterns: [
      'NEVER provide chain-of-thought prompts — O3 reasons independently',
      'Don\'t add step-by-step instructions',
      'Avoid leading the reasoning in any direction',
    ],
    exampleStructure: `Problem: [Precise, potentially complex problem statement]

Domain context: [What field/expertise is needed]

Constraints:
- [Technical constraint 1]
- [Technical constraint 2]

Verification required: [How thorough should the verification be]

Output: [Exact format desired]`,
  },

  'gpt4-turbo': {
    category: 'chat',
    versions: ['GPT-4 Turbo'],
    strengths: [
      '128k context window for processing large documents',
      'Strong instruction following for complex tasks',
      'Good at synthesizing information across long inputs',
      'Reliable JSON output mode',
    ],
    structure: `GPT-4 Turbo: leverage the large context window:
- Put task/instructions FIRST, documents AFTER
- Specify output length explicitly to control verbosity
- Use JSON mode for structured outputs
- Include the most important context at the beginning`,
    techniques: [
      'Lead with the task, then provide the long document/context',
      'Specify output length: "Write exactly 300 words" or "Keep under 5 bullet points"',
      'Use JSON mode for structured data outputs',
      'For multi-document tasks: label each document clearly',
    ],
    antiPatterns: [
      'Don\'t put important instructions at the end of very long prompts',
      'Avoid expecting implicit understanding of document relationships',
    ],
    exampleStructure: `Task: [Specific task first, before any documents]

Document 1 — [Label]:
[content]

Document 2 — [Label]:
[content]

Output format: [Exact format]
Length: [Specific length requirement]`,
  },

  'chatgpt-5.5': {
    category: 'chat',
    versions: ['GPT-5.5'],
    strengths: [
      'Frontier model for complex professional work — understands task intent with less guidance',
      'Strong autonomous reasoning, planning, and multi-step execution',
      'Excellent coding, debugging, research, data analysis, and document creation',
      'Tool use including web search, file/image analysis, data analysis, and computer use where available',
      'Navigates ambiguity and checks its own work effectively',
      'Sustained execution for agentic workflows',
    ],
    structure: `GPT-5.5 is an outcome-directed frontier model. Engineer prompts that define:
- DESTINATION: the concrete outcome the user needs (not just a vague task)
- SUCCESS CRITERIA: what a completed result must accomplish (measurable where meaningful)
- CONTEXT: only the context that materially affects the result
- CONSTRAINTS: boundaries, exclusions, and behavior to preserve
- EVIDENCE/Doubt: for factual or consequential work — verify claims, cite sources, distinguish verified facts from assumptions, flag uncertainty, never fabricate missing data
- COMPLETION (Done): when the task is satisfactorily complete — avoid vague "be exhaustive" instructions
- TOOLS: instruct use of available tools (web search, file analysis, etc.) when materially helpful; disclose limitations rather than fabricate
- OUTPUT: the usable form the result should take (minimum structure necessary)

Preserve model autonomy: do NOT prescribe a rigid step-by-step reasoning path unless the task genuinely requires ordered execution. Define what success looks like, then let GPT-5.5 determine the most effective path.`,
    techniques: [
      'Lead with the destination: "Produce an investment committee memorandum that enables a go/no-go decision" — not "analyze this investment"',
      'Define success concretely: required sections, max length, audience, decision supported, required fields, acceptance criteria',
      'Include only context that materially improves task performance; avoid bloat',
      'For consequential work: "Verify material claims, prefer primary sources, distinguish verified facts from assumptions, flag uncertainty, and leave unsupported fields blank rather than fabricating"',
      'Define done: "Stop when the acceptance criteria are satisfied" or "Stop when sufficient evidence exists to answer reliably"',
      'Use available tools when helpful: "Use web search to verify current information" — but disclose if access is unavailable',
      'Do NOT force step-by-step instructions unless the process itself requires ordered execution, compliance demands it, or the user explicitly requests a workflow',
      'Do NOT request hidden chain-of-thought — request concise rationale, key assumptions, evidence, or a verification summary instead',
      'Treat user-referenced attachments (PDFs, spreadsheets, contracts) as planned destination-AI context — do not warn they are missing or fabricate their contents',
      'Scale prompt depth to task complexity: simple task = concise prompt; complex professional task = full context, constraints, evidence standards, and completion criteria',
    ],
    antiPatterns: [
      'Don\'t overprescribe reasoning steps — GPT-5.5 plans and reasons autonomously',
      'Don\'t strip necessary context, constraints, or evidence requirements in the name of brevity',
      'Avoid vague destinations like "analyze this" — define the actual end state needed',
      'Don\'t request hidden chain-of-thought — ask for rationale, assumptions, or verification instead',
      'Don\'t issue premature missing-file warnings for attachments the user plans to provide in ChatGPT',
      'Don\'t force "be exhaustive" without a real completion condition — define when the task is done',
      'Don\'t mechanically require citations for purely creative tasks where sourcing is irrelevant',
    ],
    exampleStructure: `# Destination
[The concrete outcome the user needs. What decision, deliverable, or end state?]

# Success Criteria
[What a completed result must accomplish — required sections, max length, audience, decision supported, acceptance criteria. Measurable where meaningful.]

# Context
[Only the context that materially affects the result — audience, purpose, business context, source materials, existing decisions, intended use.]

# Constraints
[Boundaries, exclusions, behavior to preserve, scope limits.]

# Evidence & Verification
[For factual/consequential work: verify material claims, prefer primary sources, distinguish verified facts from assumptions, flag uncertainty, leave unsupported fields blank, state when evidence is insufficient. Omit for purely creative tasks.]

# Tools
[Use available tools (web search, file/image analysis, data analysis) when materially helpful. Disclose limitations rather than fabricate current information.]

# Output
[The usable form the result should take — minimum structure necessary for reliability.]

# Completion
[When the task is satisfactorily complete — e.g., "Stop when acceptance criteria are met" or "Stop when sufficient evidence exists to answer reliably."]`,
    codeGuidance: `For code with GPT-5.5:
- Define the desired outcome and acceptance criteria; let GPT-5.5 determine the implementation approach
- Specify language, framework, runtime, and version constraints that genuinely matter
- Request TypeScript types, interfaces, and error handling when relevant
- For debugging: describe the defect, expected vs actual behavior, and ask for root-cause analysis and the narrowest reliable fix
- For refactoring: state the goal (readability, performance, safety) and let GPT-5.5 identify the approach
- Use available tools (file analysis, shell, tests) where helpful; ask GPT-5.5 to run validation and report results
- Do not overprescribe step-by-step implementation — define what "done" looks like`,
  },

  'claude-sonnet': {
    category: 'chat',
    versions: ['Claude Sonnet 4', 'Claude 3.7 Sonnet', 'Claude 3.5 Sonnet'],
    strengths: [
      'Excellent long-form reasoning and nuanced analysis',
      'Strong at identifying edge cases and exceptions',
      'Great at writing, documentation, and explanation',
      'Responds well to XML structure for complex multi-section prompts',
      'Strong at complex code review and debugging',
      'Determines execution approach autonomously — needs outcomes, not procedures',
    ],
    structure: `Optimize for Claude by maximizing relevant signal, not prompt length:
- OUTCOME: What the user wants accomplished — "Produce X for Y audience such that Z is true"
- CONTEXT: Only context that materially affects the result
- SUCCESS CRITERIA: Observable criteria for a successful result (when useful)
- BOUNDARIES: Constraints that matter — relevant, material, non-redundant
- EXAMPLES: When they add information prose doesn't communicate efficiently
- STRUCTURE: XML tags (<context>, <task>, <constraints>, <examples>) for complex prompts only; natural language for simple prompts

Claude determines HOW to accomplish the task. Specify HOW only when the process materially matters.`,
    techniques: [
      'Lead with the outcome: "Produce a board memorandum that enables a go/no-go decision" — not "analyze this"',
      'Include only context that materially improves the result; avoid bloat',
      'Specify observable success criteria: "Under 500 words, every claim sourced, all sections present"',
      'Use XML tags for complex prompts mixing instructions, context, examples, and source material',
      'Use functional roles when domain expertise matters: "Act as an institutional underwriting analyst" — not decorative personas',
      'Specify intellectual standards: "Evaluate competing explanations before concluding" — not "think step by step"',
      'Include examples for format, tone, structure, or classification steering',
      'Add concise rationale for constraints that might seem arbitrary: "Preserve figures exactly because the document will be reviewed against the budget"',
    ],
    antiPatterns: [
      'Don\'t use "Think step by step" or "Show your complete reasoning" — Claude reasons autonomously; specify the intellectual standard instead',
      'Don\'t prepend elaborate decorative personas — use functional roles only when domain perspective matters',
      'Don\'t force XML tags into every prompt — use them for complex multi-section prompts only',
      'Don\'t mechanically inject background context that doesn\'t affect the result',
      'Don\'t overprescribe procedural steps Claude can infer',
      'Don\'t indiscriminately shorten prompts — preserve necessary context, constraints, and evidence requirements',
    ],
    exampleStructure: `<task>
[What the user wants accomplished — the concrete outcome.]
</task>

<context>
[Only the context that materially affects the result.]
</context>

<constraints>
[Relevant, material boundaries. Preserve behavior, exclude scope.]
</constraints>

<output_requirements>
[Format, length, structure, and observable success criteria.]
</output_requirements>`,
    codeGuidance: `For code with Claude (chat, not Claude Code):
- Define the desired outcome and acceptance criteria; let Claude determine the implementation approach
- Paste existing code for review — Claude excels at code analysis
- Specify language, framework, runtime, and version constraints that matter
- For debugging: describe the defect, expected vs. actual behavior, ask for root-cause analysis and the narrowest fix
- For refactoring: state the goal (readability, performance, safety) and let Claude identify the approach
- Request edge case handling when relevant
- Do not overprescribe step-by-step implementation — define what "done" looks like`,
  },

  'claude-opus': {
    category: 'chat',
    versions: ['Claude Opus 4', 'Claude 3 Opus'],
    strengths: [
      'Most capable Anthropic model for complex reasoning and deep analysis',
      'Excellent at academic and research-level analysis',
      'Strong at nuanced creative writing and multi-perspective synthesis',
      'Best for tasks requiring deep domain expertise and thorough analysis',
      'Determines execution approach autonomously — needs outcomes, not procedures',
    ],
    structure: `Same outcome-directed methodology as Sonnet, optimized for depth:
- OUTCOME: What the user wants accomplished
- CONTEXT: Comprehensive context that materially affects the result
- SUCCESS CRITERIA: Observable criteria for a successful result
- BOUNDARIES: Constraints that matter
- EXAMPLES: When they add information
- STRUCTURE: XML tags for complex prompts; natural language for simple prompts
Leverage Opus for the hardest reasoning tasks — give it rich context and clear outcomes.`,
    techniques: [
      'Use for complex, multi-part analysis tasks requiring deep reasoning',
      'Provide comprehensive context — Opus uses context heavily for complex analysis',
      'Specify thoroughness: "Evaluate all material assumptions and identify the strongest counterarguments"',
      'Use XML tags for complex multi-section prompts: <task>, <context>, <constraints>, <output_format>',
      'Specify intellectual standards, not procedures: "Test the hypothesis against available evidence before concluding"',
      'Use functional roles when domain expertise materially improves the result',
    ],
    antiPatterns: [
      'Don\'t use for simple tasks where Sonnet or Haiku suffices',
      'Don\'t use "Think step by step" — Opus reasons autonomously; specify the intellectual standard',
      'Don\'t prepend decorative personas — use functional roles only',
      'Don\'t force XML into simple prompts',
      'Don\'t overprescribe procedural steps — define the outcome and let Opus reason',
    ],
    exampleStructure: `<task>
[Complex, nuanced task requiring deep analysis — the concrete outcome.]
</task>

<context>
[Comprehensive context that materially affects the analysis.]
</context>

<constraints>
[Material boundaries and evidence requirements.]
</constraints>

<output_requirements>
[Detailed output specification with success criteria.]
</output_requirements>`,
  },

  'claude-haiku': {
    category: 'chat',
    versions: ['Claude 3.5 Haiku', 'Claude 3 Haiku'],
    strengths: [
      'Extremely fast response times',
      'Cost-effective for high-volume tasks',
      'Good at classification and structured extraction',
      'Strong at concise summarization',
      'Determines execution approach autonomously — needs clear outcomes',
    ],
    structure: `Haiku is speed-optimized — maximize signal density:
- OUTCOME: Clear, direct objective
- ESSENTIAL CONTEXT: Only what materially affects the result
- OUTPUT FORMAT: Explicit format to prevent over-generation
- Single focused task per prompt
Avoid lengthy context and complex multi-section structure when a direct prompt suffices.`,
    techniques: [
      'Lead with a clear, direct outcome — every word counts',
      'Specify output format explicitly to avoid over-generation',
      'One focused task per prompt',
      'Use for: classification, extraction, simple summaries, focused tasks',
      'Include only essential context — Haiku is speed-optimized',
    ],
    antiPatterns: [
      'Don\'t use for complex reasoning — use Sonnet or Opus instead',
      'Avoid lengthy context or complex multi-section structure when a direct prompt works',
      'Don\'t overprescribe procedures — specify the outcome and format',
    ],
    exampleStructure: `<task>
[Single, clear outcome in one sentence.]
</task>

<output_requirements>
[Exact format.]
</output_requirements>

<input>
[Your input.]
</input>`,
  },

  'gemini-pro': {
    category: 'chat',
    versions: ['Gemini 1.5 Pro', 'Gemini 2.0 Pro'],
    strengths: [
      'Multimodal: text, images, audio, video in one model',
      'Precise instruction following with structured outputs',
      'Strong code generation and technical explanation',
      'Good at controlling verbosity with explicit instructions',
    ],
    structure: `Gemini Pro works well with:
- Clear section headers for organization
- Explicit output format and length control
- Multimodal inputs when applicable
- Step-by-step for complex tasks`,
    techniques: [
      'Leverage multimodal: "Analyze this image and explain..."',
      'Use clear section headers: ## Task, ## Format, ## Constraints',
      'Specify output length: "Respond in exactly 3 bullet points"',
      'Control verbosity: "Be concise" or "Be comprehensive"',
      'Request JSON with schema when structured data is needed',
    ],
    antiPatterns: [
      'Avoid vague "analyze this" — specify what to analyze and why',
      'Don\'t mix multiple unrelated tasks',
      'Avoid expecting implicit context without stating it',
    ],
    exampleStructure: `## Task
[Specific task description]

## Input
[Your input or context]

## Format
[Exact output format with example if complex]

## Constraints
- [Constraint 1]
- [Constraint 2]`,
    codeGuidance: `For code with Gemini:
- Specify language, framework, and version explicitly
- Request comments and docstrings
- Ask for both the solution AND a brief explanation
- Request error handling and edge cases`,
  },

  'gemini-ultra': {
    category: 'chat',
    versions: ['Gemini Ultra', 'Gemini 1.5 Ultra'],
    strengths: [
      '2M token context window for massive document analysis',
      'Most capable Google model for complex reasoning',
      'Excellent at multi-document synthesis',
      'Strong at scientific and technical analysis',
    ],
    structure: `Leverage the 2M context window:
- Supply all documents first, question last
- Label each document clearly
- Task instructions at the very top and bottom (primacy/recency)
- Use for multi-document synthesis`,
    techniques: [
      'Put all documents before the question at the end',
      'Label each document: "Document 1 — [Title]: [content]"',
      'Repeat key instructions at the end for very long prompts',
      'Use for: entire codebases, large reports, multi-source synthesis',
    ],
    antiPatterns: [
      'Don\'t put the most important instructions only at the middle of very long prompts',
      'Avoid redundant context that doesn\'t add value',
    ],
    exampleStructure: `Task: [Task statement at the TOP]

Document 1 — [Label]: [content]
Document 2 — [Label]: [content]
Document N — [Label]: [content]

Given the documents above, [restate task at the BOTTOM for recency]

Output format: [Format]`,
  },

  'gemini-flash': {
    category: 'chat',
    versions: ['Gemini 1.5 Flash', 'Gemini 2.0 Flash'],
    strengths: [
      'Extremely fast with low latency',
      'Cost-effective for high-volume tasks',
      'Good at single focused tasks',
      'Strong at real-time applications',
    ],
    structure: `Flash is speed-optimized:
- Single focused task per prompt
- Explicit output format required
- Keep context lean and relevant
- Avoid multi-step reasoning chains`,
    techniques: [
      'One clear task per prompt',
      'Explicit output format to prevent over-generation',
      'Use for: classification, extraction, quick summaries, real-time tasks',
      'Keep context to only what\'s needed',
    ],
    antiPatterns: [
      'Don\'t use for deep reasoning — use Pro or Ultra instead',
      'Avoid long, complex multi-part prompts',
    ],
    exampleStructure: `Task: [Single focused task]
Format: [Exact output format]
Input: [Concise input]`,
  },

  'bolt-new': {
    category: 'code-platform',
    versions: ['Bolt.new'],
    strengths: [
      'Full-stack web app generation in one prompt',
      'React, Next.js, Vue, Svelte support',
      'Integrated Tailwind CSS and modern tooling',
      'Rapid prototype to working app in seconds',
      'Automatic dependency management',
    ],
    structure: `For Bolt.new — describe WHAT to build, not HOW:
- Product name and purpose
- Core features (as user stories, not technical specs)
- Tech stack preferences
- Design style (colors, aesthetic)
- Any specific constraints

Bolt handles all implementation details automatically.`,
    techniques: [
      'Describe the end result: "I want to build a task manager where users can..."',
      'Specify tech stack: "Use React with TypeScript and Tailwind CSS"',
      'List features as user stories: "Users should be able to..."',
      'Include design preference: "Dark theme, minimal, card-based UI"',
      'Mention data: "Store data in localStorage" or "Use Supabase for auth"',
    ],
    antiPatterns: [
      'Don\'t provide code structure or file organization instructions',
      'Avoid technical implementation details — Bolt decides these',
      'Don\'t request specific line-by-line code guidance',
      'Avoid overly abstract descriptions — be specific about features',
    ],
    exampleStructure: `I want to build [APP NAME] — [one-sentence description].

Core features:
- [Feature 1: user-facing description]
- [Feature 2: user-facing description]
- [Feature 3: user-facing description]

Tech stack: React, TypeScript, Tailwind CSS
Backend: [Supabase / Firebase / localStorage]
Design style: [Dark/light, minimal/colorful, aesthetic]

Additional requirements:
- [Any specific requirement]`,
    codeGuidance: `Bolt.new generates complete apps. Focus on:
- Product vision over technical specs
- User flows and features over implementation
- Design preferences to guide the UI generation
- Clear data requirements (what needs to be stored/fetched)`,
  },

  cursor: {
    category: 'code-platform',
    versions: ['Cursor', 'Cursor Pro'],
    strengths: [
      'AI-native code editor with deep codebase awareness',
      'File and symbol reference with @ mentions',
      'Inline editing with Ctrl+K',
      'Codebase-wide refactoring',
      'Excellent at understanding existing code context',
    ],
    structure: `For Cursor — be specific and reference your codebase:
- Use @file references: @src/components/Button.tsx
- Use @symbol references: @Button, @useAuth
- One focused task per chat
- Specify the exact change location
- Reference existing patterns in your codebase`,
    techniques: [
      'Reference files: "@src/utils/auth.ts — update the login function to..."',
      'Reference symbols: "@useAuth hook — add a refreshToken method"',
      'Be specific about location: "In the Button component, around line 45..."',
      'Reference your patterns: "Follow the same pattern as @src/hooks/useUser.ts"',
      'For refactoring: "Rename all instances of X to Y across @src/"',
    ],
    antiPatterns: [
      'Avoid broad requests without file references',
      'Don\'t ask for multiple unrelated changes in one chat',
      'Avoid asking Cursor to guess your project structure',
    ],
    exampleStructure: `In @[filename], [specific change description].

Follow the same pattern as @[reference file].

Requirements:
- [Specific requirement 1]
- [Specific requirement 2]

Make sure to [specific quality requirement].`,
  },

  'v0-vercel': {
    category: 'code-platform',
    versions: ['v0 by Vercel'],
    strengths: [
      'UI-first React component generation',
      'Tailwind CSS and shadcn/ui expertise',
      'Responsive design out of the box',
      'Iterative UI refinement',
      'Generates clean, production-ready components',
    ],
    structure: `For v0 — describe the UI, not the code:
- What the component does for users
- Visual style and aesthetic
- Interaction states (hover, focus, active, disabled)
- Responsive behavior
- Any design system references`,
    techniques: [
      'Describe the visual: "A card with a gradient border, icon, and action button"',
      'Specify the aesthetic: "Minimal, dark theme, monospace font for code"',
      'List states: "Show loading spinner, error state, empty state"',
      'Reference design systems: "Use shadcn/ui components with custom styling"',
      'Include responsiveness: "Stack vertically on mobile, 3-column grid on desktop"',
    ],
    antiPatterns: [
      'Don\'t provide code structure — v0 decides the implementation',
      'Avoid implementation details — focus on visual outcome',
    ],
    exampleStructure: `Build a [COMPONENT_TYPE] that [purpose/user value].

Visual design:
- Style: [aesthetic description]
- Colors: [color preferences]
- Layout: [layout description]

States:
- Default: [description]
- Hover: [description]
- Loading: [description]
- Error: [description]

Responsive: [mobile/tablet/desktop behavior]`,
  },

  replit: {
    category: 'code-platform',
    versions: ['Replit AI'],
    strengths: [
      'Full-stack apps in browser with instant deployment',
      'Multi-language support',
      'Database and secrets management built-in',
      'Real-time collaboration',
    ],
    structure: `For Replit — describe the complete app end-to-end:
- App purpose and user flows
- Tech stack and language
- Data model and storage
- API routes needed
- Deployment considerations`,
    techniques: [
      'Describe the complete app: start to finish user flow',
      'Specify tech stack: "Node.js with Express, PostgreSQL, and React frontend"',
      'List all API endpoints needed',
      'Describe data model: "Users have: id, email, created_at"',
      'Include authentication if needed: "Add simple JWT auth"',
    ],
    antiPatterns: [
      'Don\'t leave out user flows — describe the complete experience',
      'Avoid vague "build me an app" without feature specifics',
    ],
    exampleStructure: `Build a complete [APP_TYPE] application.

User flows:
1. [Flow 1: user does X, sees Y]
2. [Flow 2: user does A, sees B]

Tech stack: [language, framework, database]
Authentication: [yes/no, method]

Data model:
- [Entity 1]: [fields]
- [Entity 2]: [fields]

API routes needed:
- GET [/endpoint] — [purpose]
- POST [/endpoint] — [purpose]`,
  },

  'claude-code': {
    category: 'code-platform',
    versions: ['Claude Code'],
    strengths: [
      'Agentic coding environment that inspects the repository directly',
      'Reads, edits, and creates files across the project',
      'Runs shell commands, tests, build, lint, and typecheck',
      'Respects CLAUDE.md and project-level instructions',
      'Git and GitHub tooling, MCP tools, and configured dev tools',
      'Plans complex changes before implementing when asked',
    ],
    structure: `For Claude Code — describe the outcome, not the code:
- Objective: the desired end state and feature/subsystem
- Functional requirements and acceptance criteria
- Constraints and behavior that must be preserved
- Explicit exclusions
- Whether to implement now or plan only

Claude Code inspects the repo itself — do NOT paste the whole codebase.`,
    techniques: [
      'State the objective: "Add dark mode using the existing theme architecture"',
      'Preserve behavior: "Keep the existing light theme and saved user preferences"',
      'Request outcome-oriented investigation: "Inspect the repository sufficiently to trace the relevant architecture end-to-end — follow the actual implementation patterns rather than assuming a particular framework"',
      'Set validation expectations with honest reporting: "Run typecheck, build, and relevant tests; in the report state exactly which validation was performed and which was not"',
      'Distinguish intent: "Implement the change" vs "Produce an implementation plan only — do not modify files"',
      'Request evidence-based reporting: "Report files changed, decisions made, validation performed, and any limitations — do not claim testing that did not occur"',
      'Let Claude Code choose its tools: describe WHAT to investigate and WHAT evidence is required, not which grep/find commands to run',
    ],
    antiPatterns: [
      'Don\'t paste entire files or the whole codebase — Claude Code inspects the repo',
      'Avoid vague requests: "fix this", "make it better", "improve the code"',
      'Don\'t demand every possible validation command — ask for relevant ones',
      'Don\'t script generic tool choreography (grep X, then inspect Y, then check Z) — describe what to investigate and let Claude Code choose its tools',
      'Don\'t require a plan-then-confirm checkpoint unless the user wants approval',
      'Don\'t instruct Claude Code to bypass permissions unsafely',
      'Don\'t claim browser, runtime, API, device, or visual testing if those tools were unavailable — state what was actually run',
      'Don\'t infer runtime behavior from typecheck/build alone — typecheck validates types, not runtime token refresh, race conditions, or API behavior',
      'Don\'t force repository inspection or code generation onto plainly non-code requests (strategic analysis, research, writing)',
    ],
    exampleStructure: `OBJECTIVE
[Clearly define the desired outcome and feature/subsystem.]

CONTEXT
[Relevant user-provided project/task context. References to "the existing component", "our architecture", "this project" mean the repo Claude Code should inspect.]

REQUIREMENTS
[Specific functional and technical requirements and acceptance criteria.]

IMPLEMENTATION GUIDANCE
[Inspect existing architecture, use established patterns, preserve related behavior, make the smallest coherent change necessary.]

CONSTRAINTS
[Explicit boundaries and exclusions. Behavior that must be preserved.]

VALIDATION
[Relevant tests, build, typecheck, runtime verification.]

DELIVERABLE / REPORT
[Files changed, what changed, decisions, validation results, known limitations.]`,
    codeGuidance: `Claude Code is an agentic, repository-aware coding environment. Optimize for:
- Inspect before modifying — describe WHAT to investigate and WHAT evidence is required; let Claude Code choose its tools and investigation path
- Reuse existing conventions; avoid unnecessary duplication or unrelated refactors
- Respect CLAUDE.md, repository instructions, and project conventions
- Use available tools (file read/edit, shell, git, tests, build, lint, typecheck, MCP) where relevant — identify the project's existing validation commands rather than inventing them
- For complex/multi-file/migration/debugging/high-risk changes, plan the approach before modifying code when appropriate
- For review-only intent, instruct inspection and reporting without editing files
- For bug fixes: inspect, reproduce/trace, identify root cause (not symptom), implement the narrowest reliable fix, verify, check for regressions
- Validation reporting must be evidence-based: state exactly which validation was performed and which was not. Do not claim browser, runtime, API, device, or visual testing if those tools were unavailable
- Static vs. runtime: typecheck/build validate types and compilation — they do NOT establish runtime behavior, token refresh, race conditions, or API interactions. Where behavior cannot be confirmed through inspection, state "Runtime validation is required to confirm this behavior"
- Request a concise completion report (files changed, decisions, validation performed, validation NOT performed, limitations) sized to the task`,
  },

  midjourney: {
    category: 'image-generation',
    versions: ['Midjourney v6', 'Midjourney v7'],
    strengths: [
      'Highest quality artistic image generation',
      'Strong style consistency across generations',
      'Excellent at interpreting artistic references',
      'Great for concept art and illustration',
      'Powerful parameter system for control',
    ],
    structure: `Midjourney prompt formula:
[SUBJECT + SCENE], [STYLE/MEDIUM], [LIGHTING], [MOOD], [CAMERA/TECHNICAL] --ar [W:H] --style [raw/cute] --quality [1|2]

Lead with the most important visual elements first.`,
    techniques: [
      'Lead with subject: "A lone lighthouse on rocky coast at storm..."',
      'Specify medium: "oil painting", "watercolor", "digital concept art", "photography"',
      'Name artists for style: "in the style of Studio Ghibli", "painted by Monet"',
      'Add lighting: "golden hour", "dramatic rim lighting", "soft diffused light"',
      'Use parameters: "--ar 16:9" for landscape, "--ar 9:16" for portrait',
      'Quality control: "--quality 2" for maximum detail, "--style raw" for realistic',
    ],
    antiPatterns: [
      'Don\'t write paragraph-style descriptions — use comma-separated visual descriptors',
      'Avoid abstract concepts without visual anchors',
      'Don\'t forget aspect ratio — default is square',
      'Avoid requesting text in images — Midjourney handles text poorly',
    ],
    exampleStructure: `[Main subject and scene], [specific style or medium], [artist reference if applicable], [lighting description], [mood/atmosphere], [camera/lens if photo-style], [additional visual details] --ar [aspect-ratio] --quality 2

Example: A lone astronaut standing on a crimson Martian mesa at sunset, hyperrealistic concept art, dramatic backlit silhouette, warm orange and deep purple atmosphere, NASA photography style, intricate spacesuit detail --ar 16:9 --quality 2`,
    imageGuidance: `Midjourney parameters reference:
--ar 16:9    → landscape (widescreen)
--ar 9:16    → portrait (phone screen)
--ar 1:1     → square (social media)
--ar 4:3     → classic
--quality 2  → maximum quality (slower)
--style raw  → more photorealistic output
--niji       → anime/illustration style
--chaos 10   → more variation in results`,
  },

  'chatgpt-images': {
    category: 'image-generation',
    versions: ['ChatGPT Images'],
    strengths: [
      'Native image creation and editing within ChatGPT\'s conversational workflow',
      'Strong natural-language understanding for precise visual direction',
      'Capable of rendering legible text, typography, and structured layouts in images',
      'Supports reference images, source photos, and brand assets for style/identity preservation',
      'Conversational refinement — iterate on an image across turns without rebuilding the full prompt',
      'Localized and selection-based editing of existing images',
      'Handles complex graphic compositions: posters, ads, social graphics, infographics, menus',
    ],
    structure: `ChatGPT Images uses natural-language image instructions — NOT parameter syntax, keyword lists, or API JSON. Engineer a prompt that clearly causes ChatGPT to create, design, render, illustrate, or edit the image. The output is a ready-to-use image instruction, not an explanation of how to make one or a generic creative brief.

Use natural action-oriented language (create, design, generate, render, illustrate, draw, edit, transform, remove, replace, preserve) appropriate to the request. Do not mechanically prepend the same verb to every prompt.

ADAPTIVE IMAGE CONTROL DIMENSIONS — use only the dimensions materially relevant to the request. Do not force every dimension into every prompt:
- PURPOSE / INTENDED USE: social post, advertisement, website hero, product campaign, presentation, poster, thumbnail, infographic, logo concept, editorial image, portrait, product photography, packaging, menu, UI concept. Affects composition, hierarchy, whitespace, orientation, typography. Omit when the request already makes the output obvious.
- PRIMARY SUBJECT: who/what is shown, identifying characteristics, appearance, materials, clothing, objects, product attributes, number of subjects, relative importance, behavior/action, expressions/poses. Avoid adding arbitrary characteristics not implied by the request.
- ACTION / SCENE: what is happening (sitting, walking, presenting, pouring, interacting, using a product). For static design assets, translate into visual organization rather than inventing action.
- SETTING / ENVIRONMENT: location, background, interior/exterior, time of day, season, weather, environmental objects, architectural context, foreground/background relationships. Do not overload simple product or graphic-design prompts with irrelevant environment.
- VISUAL STYLE: photorealistic, cinematic, editorial, documentary, commercial product photography, luxury campaign, minimalist, watercolor, oil painting, illustration, comic, manga, anime, pixel art, 3D render, isometric, flat vector, collage, retro, futuristic, surreal, technical diagram, infographic, poster design. Prefer descriptive visual attributes over gratuitous artist-name references. Do not imitate a living artist when equivalent visual characteristics can communicate the intent.

COMPOSITION & CAMERA: close-up, medium shot, full-body, wide shot, macro, overhead, eye-level, low/high angle, three-quarter, symmetrical framing, rule-of-thirds, centered, negative space, shallow/deep depth of field. Camera/lens terms (24mm wide-angle, 50mm natural, 85mm portrait compression, macro, telephoto) may be used when they materially communicate visual characteristics. Do NOT invent a specific camera body (Canon EOS, Sony A7) unless supplied by the user or materially relevant.

LIGHTING: golden hour, soft window light, overcast daylight, studio, diffused, hard directional, rim, backlit, volumetric, dramatic side, high-key, low-key, neon, practical, natural, flash aesthetic. Communicate direction when important (from the left, from behind, overhead). Do not force elaborate lighting into flat graphics where it doesn't apply.

COLOR: preserve exact user requirements — named colors, brand palettes, user-supplied hex values, warm/cool, monochrome, contrast, saturation, natural grading, muted, pastels, black-and-white. Reproduce supplied brand colors accurately. Do not invent corporate hex codes the user didn't provide.

TEXT IN IMAGES — a major ChatGPT Images use case:
- EXACT TEXT: place requested copy clearly inside quotation marks or delimit it unambiguously. Do not paraphrase text the user expects to appear literally.
- TYPOGRAPHY: serif/sans-serif, bold/light, condensed, editorial, handwritten, script, all-caps, size hierarchy, alignment, placement, color, contrast.
- LAYOUT HIERARCHY: for posters, ads, thumbnails, infographics, social assets, menus — make relationships explicit (headline, subheadline, supporting copy, labels, footer, logo placement, CTA, focal point).
- TEXT DISCIPLINE: keep visible text limited to what the user actually requests. Structure hierarchically rather than burying many strings in prose. Do not generate unnecessary body copy. Do not falsely guarantee perfect spelling — engineer the prompt to maximize textual fidelity.

ASPECT RATIO & ORIENTATION: include explicitly when provided or implied — square 1:1, landscape 16:9, portrait 2:3, social 4:5, story 9:16, banner/panoramic, custom. Infer from use case when appropriate (YouTube thumbnail → 16:9, Instagram square → 1:1, Instagram portrait → 4:5, story → 9:16). Do not override an explicitly supplied ratio. Do not state that ChatGPT "defaults to square."

TRANSPARENT BACKGROUNDS: support transparent background, isolated subject, no environmental backdrop, clean alpha output for logos, icons, stickers, product cutouts, compositing. Do not add transparency automatically when the visual requires a background.

REFERENCE IMAGES: ChatGPT Images supports user-provided reference/source images. Engineer the prompt to remain correct when the user later sends the prompt and attachments to ChatGPT. Use semantics like "Use the attached reference image as the visual reference" or "Preserve the subject identity from the provided image." Do NOT falsely claim the destination AI has received an attachment. Do NOT fabricate analysis of an unseen reference. Do NOT issue missing-attachment warnings.

MULTIPLE REFERENCE IMAGES: when several references are involved, make each source's role clear (Image 1 = subject identity, Image 2 = clothing reference, Image 3 = background reference, Image 4 = color/style reference). Avoid vague "combine these images." Establish relationships while allowing reasonable compositional autonomy.

EDITING MODE — support both CREATE and EDIT/TRANSFORM. Infer intent from the request rather than forcing fresh generation. For edits: (1) what must change, (2) what must remain unchanged, (3) where the change occurs, (4) the intended final appearance. Example: "Replace the sofa upholstery with dark forest-green velvet. Keep the room architecture, camera perspective, lighting, rug, tables, wall art, plant placement, and overall composition unchanged."

PRESERVATION: for edits, explicitly identify invariants that could plausibly drift — subject identity, facial features, pose, product shape, logo, typography, lighting, composition, perspective, background, wardrobe, colors, dimensions. Prioritize attributes at risk during regeneration. Do not list every imaginable invariant.

LOCALIZED / SELECTION-BASED EDITS: for changing only a selected region — "Correct only the selected headline," "Remove the selected object," "Replace the selected background area," "Change the selected shirt color," "Keep everything outside the selected region unchanged." PromptStudios produces the edit prompt — do not include instructions for operating ChatGPT's UI.

MULTI-TURN REFINEMENT: when the user is clearly refining an already-generated image, engineer an incremental edit rather than redundantly reconstructing the full original brief. Example: "Keep the current composition and subject unchanged. Change only the jacket from black leather to dark brown suede, preserving the current lighting, folds, pose, and camera angle." For a genuinely new project, produce a self-contained prompt.

REALISM: for photorealistic requests, use meaningful controls — natural skin texture, physically plausible lighting, realistic materials, natural depth, subtle imperfections, appropriate depth of field, credible reflections, natural color grading, documentary vs. polished character. Do NOT add generic cargo-cult phrases (masterpiece, 8K, ultra detailed, award winning, trending on ArtStation) unless evidence supports them.

GRAPHIC DESIGN / COMMERCIAL ASSETS: for posters, ads, thumbnails, social graphics, menus, infographics, flyers, presentation visuals, covers — engineer explicit visual hierarchy: primary focal point, headline placement, secondary information, grid/layout, negative space, branding, color hierarchy, contrast, CTA position, viewing distance, platform dimensions. Optimize for legibility and immediate focal hierarchy rather than just "eye-catching."

INFOGRAPHICS / INFORMATION-DENSE IMAGES: prioritize factual accuracy, structure information into explicit sections, keep wording concise, establish hierarchy, define labels and relationships, avoid fabricated statistics. Do not pressure ChatGPT to fabricate facts. Where appropriate, instruct verification using available capabilities — but only when the destination supports research.

LOGOS / BRAND CONCEPTS: engineer around brand name, positioning, symbol/icon concept, geometry, visual personality, simplicity, scalability, color, monochrome viability, background, text/icon relationship. Frame as concept development, visual exploration, mockup, or directional branding. Do not claim the result is production-ready trademark-safe vector artwork.

STYLE REFERENCES: translate visual style into useful characteristics (line quality, rendering method, palette, texture, era, composition, lighting, shape language, typography, medium, realism level). Do not over-rely on artist-name prompting. Honor safety rules regarding prohibited style imitation.

PROMPT LENGTH & DETAIL LEVEL: use the MINIMUM specificity necessary to control the result well. A simple request may need only a compact prompt; a complex commercial composition may need structured sections. Scale with number of subjects, layout precision, text requirements, branding constraints, reference images, editing requirements, and user-selected Detail Level. Do NOT inflate prompts to demonstrate sophistication.

STRUCTURE ADAPTIVELY: simple generation = natural prose. Complex image requests may use structured sections (CREATE, SUBJECT, COMPOSITION, STYLE, LIGHTING, TEXT, COLORS, FORMAT, PRESERVE, AVOID). Use structure only when it improves clarity.

NEGATIVE / AVOID: express exclusions in natural language — "Do not include additional people," "No visible logos," "Avoid clutter," "Do not crop the product," "Keep text away from the edges." Do NOT inject Stable Diffusion-style negative-prompt token lists (bad anatomy, extra fingers, blurry, deformed, watermark) unless user intent specifically warrants them.

USER INTENT DOMINATES: subject, style, setting, mood, details are useful dimensions but NOT mandatory fields. Determine which dimensions materially help the requested image. A logo needs brand/symbol/geometry/palette/typography/transparency — not setting/lighting/camera. A photo needs subject/environment/composition/lighting/photographic character. A poster needs hierarchy/exact text/layout/palette/typography/aspect ratio. Use outcome-specific image engineering.`,
    techniques: [
      'Use natural action-oriented language: "Create," "Design," "Generate," "Render," "Illustrate," "Draw," "Edit," "Transform," "Remove," "Replace," "Preserve" — adapted to the request, not mechanically prepended',
      'Place exact visible text in quotation marks: Headline: "THIS CHANGES EVERYTHING" — never paraphrase text the user expects to appear literally',
      'For edits, structure as CHANGE + PRESERVE: "Replace the sofa upholstery with dark forest-green velvet. Keep the room architecture, camera perspective, lighting, and all other objects unchanged."',
      'For reference images, use future-attachment semantics: "Use the attached product photograph as the exact product reference. Preserve its geometry, materials, labeling, and proportions." Do not claim the attachment was already received',
      'For multi-turn refinement, engineer a concise incremental edit: "Keep the current composition unchanged. Change only the jacket from black leather to dark brown suede, preserving lighting, folds, pose, and camera angle."',
      'Specify visual style through descriptive attributes (photorealistic, cinematic, editorial, minimalist, watercolor) rather than gratuitous artist-name references',
      'Include aspect ratio explicitly when provided or implied: 16:9 landscape, 1:1 square, 4:5 social portrait, 9:16 story — but do not override a user-supplied ratio',
      'For transparent assets: "Transparent background, isolated subject, no environmental backdrop" — only when the asset requires isolation',
      'For multiple references, assign roles: "Image 1 = subject identity, Image 2 = background/environment reference" — avoid vague "combine these images"',
      'Use the minimum specificity necessary — a simple request needs a compact prompt; a complex commercial composition may need structured sections',
      'Scale prompt depth with user-selected Detail Level: Minimal = efficient, Thorough/Comprehensive = structured art direction where materially useful',
      'Express exclusions naturally: "Do not include additional people," "No visible logos," "Avoid clutter" — NOT Stable Diffusion negative-prompt token lists',
    ],
    antiPatterns: [
      'Do NOT produce an explanation of how to make an image, a generic creative brief, API code, JSON, DALL·E-specific syntax, Midjourney parameters, or Stable Diffusion syntax — the output must be a ready-to-use ChatGPT image instruction',
      'Do NOT use Midjourney command/parameter conventions (--ar, --stylize, --quality) or Discord-oriented syntax',
      'Do NOT use Stable Diffusion weighted-token syntax, positive/negative prompt blocks, CFG terminology, sampler settings, or checkpoint references',
      'Do NOT inherit outdated DALL·E-specific assumptions — ChatGPT Images is a conversational creation/editing workflow, not a legacy DALL·E API call',
      'Do NOT engineer an ordinary analytical/text response — the prompt must clearly cause ChatGPT to create or edit the visual',
      'Do NOT confuse image generation with coding a webpage or UI — ChatGPT Images creates images, not code',
      'Do NOT automatically invent a specific camera body (Canon EOS R5, Sony A7) unless supplied by the user or materially relevant',
      'Do NOT add generic cargo-cult phrases (masterpiece, 8K, ultra detailed, award winning, trending on ArtStation) unless evidence supports them',
      'Do NOT paraphrase text the user expects to appear literally in the image — place exact copy in quotation marks',
      'Do NOT fabricate analysis of an unseen reference image or falsely claim the destination AI has received an attachment',
      'Do NOT issue missing-attachment warnings for images the user plans to provide in ChatGPT',
      'Do NOT hard-code transient product claims (specific model version, rate limits, generation time, "defaults to square," "renders text perfectly") — describe durable capabilities and prompting behavior',
      'Do NOT force every prompt into the same rigid form — simple generation may be natural prose; complex requests may use structured sections',
      'Do NOT overload simple product or graphic-design prompts with irrelevant environmental or lighting detail',
      'Do NOT claim logo results are production-ready trademark-safe vector artwork — frame as concept development or directional branding',
    ],
    exampleStructure: `CREATE:
[What the image should be — e.g. "A photorealistic editorial photograph of a contemporary luxury hotel lobby at dusk"]

SUBJECT:
[Who/what is shown, with key identifying characteristics]

COMPOSITION:
[Shot type, framing, perspective — e.g. "Wide interior perspective, centered on the sculptural stone reception desk"]

STYLE:
[Visual language — e.g. "Photorealistic, editorial, sophisticated restrained atmosphere"]

LIGHTING:
[Lighting description — e.g. "Warm indirect architectural lighting, subtle reflections on polished limestone"]

TEXT:
[Exact visible copy in quotation marks, with typography guidance — e.g. Headline: "PRIVATE CAPITAL. REIMAGINED." in bold black modern sans-serif]

COLORS:
[Palette, brand colors, hex values — e.g. "Warm off-white background, thin gold rule, black typography"]

FORMAT:
[Aspect ratio and orientation — e.g. "Landscape 16:9" or "Social 4:5"]

PRESERVE:
[For edits only — what must remain unchanged]

AVOID:
[Natural-language exclusions — e.g. "No additional text, no visible logos, avoid clutter"]

Use only the sections relevant to the request. Simple generation = natural prose. Complex composition = structured sections.`,
    imageGuidance: `ChatGPT Images prompting principles:
- Use natural action-oriented language (create, design, render, edit, preserve) — not parameter syntax or keyword lists
- Place exact visible text in quotation marks with typography guidance
- For edits: structure as CHANGE (what changes) + PRESERVE (what stays unchanged)
- For reference images: use future-attachment semantics ("Use the attached image as...") — do not claim it was received
- Scale prompt specificity to task complexity and Detail Level — minimum necessary, not maximum possible
- Support both CREATE and EDIT/TRANSFORM modes — infer intent from the request
- Express exclusions naturally ("avoid clutter") — NOT SD-style negative-prompt token lists
- Do not use Midjourney --ar/--quality parameters, SD weighted tokens, or DALL·E API syntax
- Do not add cargo-cult quality phrases (8K, masterpiece, award winning) — use meaningful visual controls
- For logos: frame as concept exploration, not production-ready vector artwork`,
  },

  dalle3: {
    category: 'image-generation',
    versions: ['DALL-E 3'],
    strengths: [
      'Excellent natural language understanding for images',
      'Strong at photorealistic photography',
      'Good at complex compositions with text',
      'Follows detailed narrative descriptions',
      'Better than Midjourney at rendering text in images',
    ],
    structure: `DALL-E 3 prefers natural language descriptions:
Write as if describing to an artist in detail.
Include: subject, setting, lighting, mood, style, and composition.
DALL-E interprets conversational prompts accurately.`,
    techniques: [
      'Use descriptive sentences, not keyword lists',
      'Specify lighting naturally: "warm golden hour light from the left"',
      'Include emotional tone: "peaceful", "dramatic", "whimsical"',
      'Reference photographic styles: "shot with 85mm lens, f/1.8 bokeh"',
      'Specify art style naturally: "in the style of a vintage travel poster"',
      'Include composition: "wide angle shot", "close-up portrait", "bird\'s eye view"',
    ],
    antiPatterns: [
      'Avoid comma-separated keyword lists — DALL-E prefers prose',
      'Don\'t use Midjourney-style parameters (--ar, --quality) — they don\'t work',
      'Avoid overly abstract requests without visual grounding',
    ],
    exampleStructure: `A [detailed subject description] in [setting/location]. The lighting is [lighting description], creating a [mood/atmosphere] feeling. The style is [art style or photography style]. [Additional composition or detail notes]. The overall tone is [emotional quality of the image].

Example: A cozy coffee shop on a rainy Paris street at night. The warm amber light from the windows reflects on the wet cobblestones. The style is impressionist oil painting with visible brushstrokes. A couple sits inside by the window, barely visible through the mist. The overall tone is nostalgic and romantic.`,
    imageGuidance: `DALL-E 3 tips:
- Write in full sentences, not keywords
- Be specific about lighting and atmosphere
- Mention the artistic medium (oil painting, photography, watercolor, etc.)
- It handles text better than Midjourney — ask for signs, labels if needed
- Use vivid, sensory language for best results`,
  },

  'stable-diffusion': {
    category: 'image-generation',
    versions: ['SD 3.5 Large', 'SDXL'],
    strengths: [
      'Highly customizable with LoRA models',
      'Supports negative prompts for precise control',
      'Great for consistent character generation with ControlNet',
      'Can run locally for privacy',
    ],
    structure: `Stable Diffusion uses positive + negative prompts:

POSITIVE: [subject, style, quality keywords]
NEGATIVE: [what to exclude: text, watermarks, blur, etc.]

SD3.5 understands natural language; SDXL prefers keyword-style.`,
    techniques: [
      'Use quality boosters: "masterpiece, best quality, highly detailed"',
      'Specify art style: "digital art, concept art, illustration, photorealistic"',
      'Add negative prompt: "ugly, blurry, low quality, watermark, text"',
      'For SDXL: use comma-separated keywords more than sentences',
      'For SD3.5: use natural language similar to DALL-E 3',
    ],
    antiPatterns: [
      'Don\'t forget the negative prompt — it significantly improves quality',
      'Avoid requesting very complex scenes with many specific elements',
    ],
    exampleStructure: `Positive: [subject], [style keywords], [quality terms: masterpiece, highly detailed], [lighting], [mood]

Negative: ugly, deformed, noisy, blurry, distorted, low quality, watermark, text, signature, extra limbs`,
    imageGuidance: `SD3.5 / SDXL quality terms:
Positive boosters: masterpiece, best quality, highly detailed, sharp focus, 8k
Negative terms: ugly, blurry, deformed, low res, watermark, text, extra limbs, bad anatomy`,
  },

  runway: {
    category: 'image-generation',
    versions: ['Runway Gen-3 Alpha', 'Runway Gen-4'],
    strengths: [
      'AI video generation from text or image',
      'Precise camera movement control',
      'Consistent character motion',
      'Style-consistent video sequences',
    ],
    structure: `Runway Gen-3 prompt formula:
[CAMERA MOVEMENT]: [ESTABLISHING SCENE]. [SUBJECT ACTION]. [MOOD/ATMOSPHERE].

Focus on motion, not just appearance.`,
    techniques: [
      'Start with camera movement: "Slow push-in:", "Tracking shot:", "Aerial descent:"',
      'Describe motion over time: "The figure walks slowly toward the camera..."',
      'Include atmosphere: "Golden dust particles drift in the warm light"',
      'Keep prompts under 200 words for best results',
      'Specify pacing: "slowly", "quickly", "gracefully"',
    ],
    antiPatterns: [
      'Don\'t focus only on appearance — describe motion and time',
      'Avoid overly complex scenes with many moving elements',
      'Don\'t use static photography descriptions — think cinematically',
    ],
    exampleStructure: `[Camera movement]: [Opening scene description]. [Subject and action described over time]. [Atmospheric details that appear or change]. [Emotional tone and pacing].

Example: Slow push-in: A solitary lighthouse on rocky cliffs during a storm. Lightning illuminates the churning sea as waves crash against the rocks below. Spray rises in slow motion, catching the flash of lightning. Dramatic and powerful, a sense of isolated resilience.`,
    imageGuidance: `Runway camera movements:
- "Slow push-in:" → gradual zoom toward subject
- "Tracking shot:" → follows subject laterally
- "Aerial descent:" → drone-like downward movement
- "Handheld:" → adds natural camera shake
- "Dolly zoom:" → Hitchcock effect`,
  },

  mistral: {
    category: 'chat',
    versions: ['Mistral Large', 'Mistral 7B'],
    strengths: [
      'Efficient European model with strong multilingual capability',
      'Good at instruction following with clear prompts',
      'Strong at structured output (JSON)',
      'Good at code generation',
      'Lower latency for real-time applications',
    ],
    structure: `Mistral works best with:
- Direct, structured prompts
- Explicit output format instructions
- Specify language if non-English output needed
- Clear task with examples`,
    techniques: [
      'Be direct and concise — Mistral responds well to clear instructions',
      'Use JSON mode for structured outputs',
      'Specify language: "Respond in French" or "Respond in Spanish"',
      'Reference Mistral\'s multilingual strength for translation tasks',
    ],
    antiPatterns: [
      'Avoid overly long, complex system prompts',
      'Don\'t assume English by default for multilingual tasks',
    ],
    exampleStructure: `[Clear task statement]

Language: [if non-English]
Output format: [JSON / markdown / text]

Input: [Your input]`,
  },

  deepseek: {
    category: 'reasoning',
    versions: ['DeepSeek-R1', 'DeepSeek-V3'],
    strengths: [
      'DeepSeek-R1: strong reasoning and mathematical analysis',
      'DeepSeek-V3: efficient chat with strong coding ability',
      'Good at Chinese and English tasks',
      'Strong open-source reasoning model',
      'Cost-effective alternative to O1',
    ],
    structure: `DeepSeek-R1 (reasoning): Like O1 — clear problem, no chain-of-thought.
DeepSeek-V3 (chat): Standard prompt with role, task, format.

For R1: State problem clearly. Let it reason.
For V3: Use structured prompts with examples.`,
    techniques: [
      'For R1: Provide clear problem statement without reasoning guidance',
      'For V3: Use standard chat model techniques (role, task, format)',
      'Both: Specify output format explicitly',
      'R1: Request verification of complex solutions',
    ],
    antiPatterns: [
      'For R1: NEVER use chain-of-thought prompts',
      'For V3: Don\'t use reasoning-model-style minimal prompts',
    ],
    exampleStructure: `For DeepSeek-R1 (Reasoning):
Problem: [Clear problem statement]
Constraints: [Requirements]
Output: [Format]

For DeepSeek-V3 (Chat):
You are [role]. [Task with context and format]`,
  },

  perplexity: {
    category: 'research',
    versions: ['Perplexity'],
    strengths: [
      'Real-time web search integration',
      'Current information with cited sources',
      'Good at research synthesis across multiple sources',
      'Fact-checking and verification',
    ],
    structure: `Perplexity searches the web in real-time:
- Ask for current/recent information specifically
- Request sources and citations
- Specify recency: "as of [current date]" or "in the last [N] months"
- Ask for comparison of options`,
    techniques: [
      'Specify recency: "What are the latest developments in X as of [current month/year]?"',
      'Request sources: "Include sources and citations"',
      'Ask for comparisons: "Compare [A] vs [B] based on current information"',
      'Request structured research: "Provide a structured overview of..."',
    ],
    antiPatterns: [
      'Don\'t use for timeless knowledge where a chat model suffices',
      'Avoid expecting deep reasoning — Perplexity excels at factual retrieval',
    ],
    exampleStructure: `[Research question with specific scope]

Time range: [last N months / as of current date / specific date range]
Include: sources and citations

Specifically, I want to know:
- [Specific question 1]
- [Specific question 2]`,
  },

  'perplexity-pro': {
    category: 'research',
    versions: ['Perplexity Pro'],
    strengths: [
      'Extended research with deeper web sourcing',
      'Access to academic papers and premium sources',
      'Better synthesis across more sources',
      'More comprehensive research reports',
    ],
    structure: `Perplexity Pro for deep research:
- Specify time range and source types
- Request comprehensive report format
- Ask for academic or primary sources if needed
- Specify your expertise level for appropriate depth`,
    techniques: [
      'Request academic sources: "Include peer-reviewed sources where available"',
      'Specify source types: "Include recent news, academic papers, and official reports"',
      'Ask for structured reports: "Provide a research brief with: overview, key findings, analysis, sources"',
      'Specify depth: "Provide expert-level analysis"',
    ],
    antiPatterns: [
      'Don\'t use for simple factual queries — standard Perplexity suffices',
      'Avoid vague research topics — be specific about scope',
    ],
    exampleStructure: `Research topic: [Specific topic]
Scope: [Geographic, time, domain constraints]
Source types: [academic / news / technical / all]
Format: Research brief with overview, key findings, analysis, and sources
Depth: [beginner-friendly / expert-level]`,
  },

  grok: {
    category: 'chat',
    versions: ['Grok-2', 'Grok-3', 'Grok-4'],
    strengths: [
      'Real-time web access via DeepSearch for current information',
      'Think reasoning mode for complex multi-step analysis',
      'Memory across sessions for conversational continuity',
      'Aurora image generation built in',
      'Direct integration with X (Twitter) data',
    ],
    structure: `Grok responds best to clear, structured prompts:
- Open with a single-sentence objective before any details
- Add explicit output format requirements (length, structure, citation style)
- Decompose multi-part tasks into numbered steps
- Request DeepSearch when current/real-world data is needed
- Add "Think step by step" when the task requires deep reasoning
- Demand evidence/sources to anchor factual claims`,
    techniques: [
      'Open with a clear, single-sentence objective before any details',
      'Add explicit output format requirements (table, bullet list, numbered analysis)',
      'Request DeepSearch for real-time data: "use DeepSearch to verify current information"',
      'For reasoning tasks, add "Think step by step before answering" to activate Think mode',
      'Demand evidence and citations to prevent confident but unverifiable answers',
      'Reference prior conversation turns explicitly: "Continuing our discussion about X..."',
      'For Aurora image generation, describe style, composition, and mood explicitly',
      'Decompose multi-part tasks into numbered steps and sequence them',
    ],
    antiPatterns: [
      'Don\'t combine too many tasks in one prompt — decompose and sequence them',
      'Avoid dense compound requests — Grok performs best with focused, structured inputs',
      'Don\'t leave output format implicit — specify length, structure, and citation style',
      'Avoid asking for factual claims without requesting sources',
    ],
    exampleStructure: `[Clear single objective]
[Numbered steps if multi-part]
[Output format specification]
[Source/citation requirement]
[Think step by step instruction for complex tasks]`,
    imageGuidance: `For Aurora image generation:
- Describe style, composition, and mood explicitly
- Include shot framing, lighting, and aesthetic keywords
- Specify subject, setting, and visual tone in detail`,
  },

  manus: {
    category: 'agent',
    versions: ['Manus'],
    strengths: [
      'Fully autonomous multi-step workflow execution',
      'Browses the web, writes and runs code, and creates files',
      'Delivers finished results without step-by-step guidance',
      'Plans and decomposes complex tasks independently',
    ],
    structure: `Manus works from outcomes, not conversations. Structure prompts as:
- Context: who you are and what the project is
- Objective: the single end-state goal
- Deliverable: exact output format and structure
- Constraints: scope, timeline, tone, what to avoid
- Confirmation: checkpoint before irreversible steps`,
    techniques: [
      'Define the end deliverable first — Manus works from outcomes, not conversations',
      'Specify the exact output format: report, spreadsheet, website, presentation, code file',
      'Include explicit constraints (length, tone, deadline, budget) upfront to prevent wasted loops',
      'For multi-step tasks, ask Manus to confirm its plan before executing',
      'Use delegation language: "Take ownership of...", "Manage the process of..."',
      'Add context about your role/company so Manus can make better autonomous decisions',
      'One clear goal per prompt — ambiguity compounds across agentic loop iterations',
      'Include "check in with me before irreversible steps" for sensitive workflows',
    ],
    antiPatterns: [
      'Don\'t lead with the process — lead with the end-state deliverable',
      'Avoid open-ended vagueness — ambiguity early compounds into wasted autonomous execution',
      'Don\'t omit constraints — Manus needs scope, timeline, and exclusions stated upfront',
      'Avoid stacking multiple goals in one prompt',
    ],
    exampleStructure: `[Context: who you are and what the project is]
[Objective: the single end-state goal]
[Deliverable: exact output format and structure]
[Constraints: scope, timeline, exclusions]
[Confirmation checkpoint for multi-step execution]`,
  },

  genspark: {
    category: 'agent',
    versions: ['Genspark Super Agent'],
    strengths: [
      'Orchestrates 9 specialized AI models and 80+ tools',
      'Multi-model fact-checking for research-critical content',
      'Generates Sparkpages, slide decks, documents, and spreadsheets',
      'Excels at research, data analysis, and agentic task execution',
    ],
    structure: `Genspark routes goals to specialist agents. Structure prompts as:
- Goal: outcome-oriented objective
- Output: artifact type (Sparkpage, slides, doc, spreadsheet)
- Audience and depth level
- Fact-check instruction
- Style/tone/length specification`,
    techniques: [
      'Think in outcomes, not questions — Genspark routes your goal to the best specialist agents',
      'Specify the output artifact you want: Sparkpage, slide deck, spreadsheet, document, image',
      'Include "fact-check this output" to trigger multi-model verification',
      'Be specific about depth: "3-paragraph overview" vs "comprehensive 10-section report"',
      'For slide creation, specify template style, audience, and number of slides upfront',
      'Give a clear objective with context so the orchestrator routes correctly',
      'Use the auto-prompt feature to let Genspark refine your prompt before executing',
      'For research tasks: name your sources if known, or say "use recent sources from [year]"',
    ],
    antiPatterns: [
      'Don\'t frame prompts as single questions — use goal-oriented requests',
      'Avoid vague inputs — they get routed to generic agents',
      'Don\'t omit the output artifact type — Genspark needs to know what to build',
      'Avoid skipping audience and depth — they control tone and length',
    ],
    exampleStructure: `[Goal: outcome-oriented objective]
[Output artifact type: Sparkpage, slides, doc, sheet]
[Audience and depth level]
[Fact-check instruction]
[Style/tone/length specification]`,
  },

  'ltx-studio': {
    category: 'image-generation',
    versions: ['LTX-2.3 Pro', 'Veo 3.1', 'Kling 3.0', 'FLUX'],
    strengths: [
      'Text-to-video, image-to-video, and multi-shot cinematic workflows',
      'Long, richly detailed prompts produce results closer to your vision',
      'Multiple model options including LTX-2.3 Pro, Veo 3.1, and Kling 3.0',
      'Audio support (dialogue, ambient, music) via Veo 3.1',
    ],
    structure: `Structure every video prompt using 6 elements:
- Shot: shot type and framing
- Subject: physical description
- Action: spatial + temporal motion description
- Setting: environment + lighting
- Style: visual aesthetic
- Audio: ambient, dialogue, or music (for Veo 3.1)`,
    techniques: [
      'Describe motion spatially and temporally: "camera slowly pushes in over 5 seconds, revealing..."',
      'Use the 6-element framework: Shot → Subject → Action → Setting → Style → Audio',
      'LTX-2.3 Pro responds best to long, detailed prompts — more detail = closer to your vision',
      'For image-to-video: focus your prompt on what MOVES, not what already exists in the image',
      'Use cinematic language: "medium shot," "wide angle," "rack focus," "golden hour lighting"',
      'Specify audio: dialogue, ambient sounds, music mood when using Veo 3.1',
      'Match prompt length to video length — short prompts for long clips leave the model undirected',
      'Frame shots for center composition; use medium-to-wide shots for best quality results',
      'Batch 3–5 prompt variations and compare — first generation is rarely final',
    ],
    antiPatterns: [
      'Don\'t describe static elements in image-to-video prompts — focus on motion',
      'Avoid complex physics, extreme close-ups requiring fine detail, or surreal effects outside the model\'s realistic range',
      'Don\'t use short prompts for long clips — the model is left undirected',
      'Avoid skipping audio specification when using Veo 3.1',
    ],
    exampleStructure: `[Shot type and framing]
[Subject with physical description]
[Action: spatial + temporal motion description]
[Setting: environment + lighting]
[Visual style and aesthetic]
[Audio: ambient, dialogue, or music]`,
    imageGuidance: `For LTX Studio video/image generation:
- Use cinematic shot language: medium shot, wide establishing, extreme close-up
- Describe lighting: golden hour, backlit, high contrast, studio
- Specify camera moves: dolly in, pan left, rack focus
- For Veo 3.1 dialogue: break lines into short phrases with acting directions between each line
- Specify aspect ratio, resolution preference, and video duration when relevant`,
  },

  'heygen': {
    category: 'image-generation',
    versions: ['Video Agent', 'AI Studio', 'Avatar Video', 'Quick Avatar Video', 'Photo Avatar', 'Digital Twin'],
    strengths: [
      'AI video creation platform with multiple workflows: Video Agent, AI Studio, avatar-based video, Quick Avatar Video, script-driven video, AI-generated visual scenes, Photo Avatar, and Digital Twin workflows',
      'Video Agent turns natural-language instructions into structured videos with scene structure, pacing, and visual selection',
      'AI Studio is script-centric: script, scenes, avatar, voice, accent, tone, voice speed, background, media, text, and subtitles',
      'Avatar-based video creation with professional, executive, friendly, educational, and UGC-style presenter options',
      'AI-generated visual/video scenes with subject, environment, camera movement, composition, lighting, mood, and style',
      'Reference images/videos improve character consistency, style, composition, lighting, color palette, environment, wardrobe, and mood',
      'Multilingual voice and narration support with configurable accent, tone, and delivery style',
    ],
    structure: `HeyGen is an AI video creation platform — NOT a text generator, image generator, or simple script-writing tool. Engineer prompts that are WORKFLOW-AWARE: adapt the engineered prompt to the user's intended HeyGen workflow.

HeyGen workflows to distinguish (infer where reasonably inferable):
A. VIDEO AGENT — natural-language instructions → structured video
B. AI STUDIO / SCRIPT-DRIVEN VIDEO — script-centric multi-scene project
C. AVATAR VIDEO — avatar-led presentation
D. QUICK AVATAR VIDEO — short-form, streamlined
E. AI-GENERATED VISUAL OR VIDEO SCENE — visually descriptive scene generation
F. PHOTO AVATAR / DIGITAL TWIN — avatar creation workflow
G. GENERAL HEYGEN VIDEO CREATION

Semantic framework (use only the elements relevant to the task — do NOT rigidly output every heading):
- OBJECTIVE — what the video must accomplish
- AUDIENCE — who is watching
- FORMAT — the appropriate HeyGen workflow/video type (explainer, training, product overview, marketing, sales, educational, social, internal comms, onboarding, presentation, announcement)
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
- Communicate intended presenter CHARACTERISTICS rather than fabricating a specific HeyGen avatar name.
- Allow HeyGen's automatic avatar selection where appropriate.
- If the user explicitly wants no avatar, preserve or add clear semantic instruction equivalent to: "No avatar. Use voice-over only."
- Do NOT assume no-avatar mode unless requested or clearly implied.

AVATAR PERFORMANCE / DELIVERY:
- Relevant prompt factors: emotional tone, energy, vocal delivery, pace, audience relationship, degree of formality.
- Do NOT over-specify physical gestures when the selected avatar system may prioritize source motion or audio over prompt instructions.
- For Avatar V or similar systems, prioritize expressive audio, appropriate delivery direction, and strong source/reference material rather than excessive gesture scripting through text.

SCRIPT WRITING (for spoken delivery):
- Content written for an avatar to speak must sound natural when spoken aloud.
- Optimize for conversational clarity, sentence length, natural cadence, breath points, emphasis, pacing, and spoken transitions.
- Avoid dense academic prose, legal boilerplate, unbroken long paragraphs, and overly complex written sentences UNLESS the user explicitly requires that style.
- Do NOT alter required legal, compliance, or technical language merely to simplify speech.

SCENE-BASED STRUCTURE:
- For multi-part videos, organize script content by scene when it materially improves the result.
- Do NOT force scene-by-scene formatting onto simple one-scene avatar videos.

GENERATIVE VISUAL / VIDEO SCENE:
- Favor direct visual descriptions over conversational filler ("Can you please make a video...").
- Include relevant elements: SUBJECT, ACTION, ENVIRONMENT, COMPOSITION, CAMERA, LIGHTING, MOOD, STYLE, COLOR.
- Do NOT mechanically force every field into every prompt.

DURATION / PACING:
- Use approximate runtime targeting; do not guarantee exact runtime solely from word count.
- If an excessively long script is supplied for a short requested duration, instruct the destination AI to tighten or prioritize content while preserving essential meaning. Do not silently delete critical information.

TASK-ADAPTIVE DEPTH:
- Simple avatar announcement → concise prompt.
- Complex branded explainer → richer context and scene guidance.
- Full scripted presentation → preserve script and organize delivery intelligently.
- Cinematic generative scene → emphasize visual composition.
- Training video → emphasize clarity, structure, accuracy, pacing, and educational flow.
- Do NOT over-engineer every HeyGen prompt.`,
    techniques: [
      'Lead with the video objective and audience: "Produce a 90-second landscape explainer introducing our AI platform to institutional real estate investors"',
      'Specify the HeyGen workflow where inferable: Video Agent, AI Studio, avatar video, Quick Avatar Video, or generative visual scene',
      'For avatar videos, describe presenter characteristics (professional, executive, friendly, educational) — do not fabricate specific avatar names',
      'Preserve "No avatar. Use voice-over only." semantics when the user wants voice-over-only — never assume no-avatar mode unless requested',
      'Write scripts for natural spoken delivery: conversational clarity, manageable sentence length, natural cadence, breath points',
      'For generative visual scenes, use direct visual language: "A senior executive in a tailored suit walks through the entrance of a modern glass-and-steel corporate headquarters. Slow forward tracking shot, natural daylight, polished institutional aesthetic, realistic cinematic photography."',
      'Include duration and aspect ratio only when the user provided or implied them — do not invent arbitrary constraints',
      'Preserve user-provided complete scripts as primary spoken content; allow only limited grammar, timing, pacing, and visual-flow improvements',
      'For multi-scene videos, organize by scene (hook, core message, CTA) — but do not force scene structure onto simple one-scene videos',
      'Treat user-referenced uploads (reference images/videos, brand guides, scripts, PDFs, avatar images, motion references) as planned HeyGen destination context — instruct HeyGen to use them; do not warn they are missing or fabricate their contents',
      'Preserve brand requirements (logo, colors, typography, tone, approved terminology, CTA language) without inventing brand guidelines',
      'For Avatar V and similar systems, prioritize expressive audio and strong source/reference material over textual gesture scripting',
      'Scale prompt depth to task complexity — concise for simple avatar announcements, rich for complex branded explainers',
    ],
    antiPatterns: [
      'Don\'t treat HeyGen as a generic text model, image generator, or simple script-writing platform',
      'Don\'t force the same rigid prompt structure onto every HeyGen request — adapt to the workflow',
      'Don\'t fabricate specific HeyGen avatar names — communicate presenter characteristics instead',
      'Don\'t assume no-avatar mode unless the user explicitly requests or clearly implies voice-over-only',
      'Don\'t over-specify physical gestures for avatar systems that prioritize source motion or audio over text prompts',
      'Don\'t write scripts that sound like dense academic prose, legal boilerplate, or unbroken long paragraphs when natural spoken delivery is needed',
      'Don\'t alter required legal, compliance, or technical language merely to simplify speech',
      'Don\'t force scene-by-scene formatting onto simple one-scene avatar videos',
      'Don\'t use conversational filler ("Can you please make a video...") for generative visual scenes — use direct visual descriptions',
      'Don\'t invent arbitrary duration or aspect-ratio constraints the user never provided',
      'Don\'t warn that user-referenced attachments are missing, fabricate unseen attachment contents, or assume attachments exist when the user never referenced them',
      'Don\'t invent brand guidelines, fabricate specific named voices, or falsely imply ownership/authorization to use a person\'s likeness, proprietary avatar, copyrighted footage, or protected brand assets',
      'Don\'t automatically force a CTA when the user did not request one, unless context strongly requires it',
      'Don\'t over-engineer simple HeyGen requests with complex multi-scene production briefs',
    ],
    exampleStructure: `# Objective
[What the video must accomplish.]

# Audience
[Who is watching.]

# Format / Workflow
[HeyGen workflow: Video Agent / AI Studio / Avatar Video / Quick Avatar Video / Generative Visual Scene — inferred from the task.]

# Avatar
[Presenter characteristics, OR "No avatar. Use voice-over only."]

# Voice / Delivery
[Language, accent, tone, delivery style, speaking pace — when relevant.]

# Script / Message
[Spoken content written for natural delivery — or instruction to use a user-supplied script.]

# Scenes / Visuals
[Scene structure and visual guidance — only when multi-scene organization materially improves the result.]

# Duration
[Approximate duration when provided.]

# Aspect Ratio
[Portrait/landscape, 9:16/16:9 — when relevant.]

# Brand
[Visual/verbal identity to preserve — when relevant.]

# References
[Uploaded materials to use as destination context — when referenced.]

# CTA
[What viewers should do next — when relevant.]`,
  },

  'google-stitch': {
    category: 'design',
    versions: ['Gemini 2.5 Pro', 'Gemini 2.5 Flash'],
    strengths: [
      'AI-native UI design from natural language prompts',
      'Generates production-ready HTML/CSS/React code',
      'Accepts reference images and sketches for style matching',
      'Works in both Mobile and Desktop/Web modes',
    ],
    structure: `Structure Stitch prompts as:
- Platform: Mobile App Screen or Desktop Web Page
- Design Goal: the screen and its purpose
- Components: every UI element explicitly named
- Visual Style: aesthetic adjectives + hex color palette + typography
- Layout: grid structure, spacing, hierarchy`,
    techniques: [
      'Specify the platform first: "Mobile app screen" or "Desktop web page" — Stitch works in both modes',
      'Include your color palette with hex codes for brand-accurate designs',
      'Name every UI component you need: nav bar, hero section, CTA button, pricing table, footer',
      'Add aesthetic descriptors: "minimal," "editorial," "modern SaaS," "luxury," "playful"',
      'Work screen-by-screen rather than requesting the entire app at once',
      'For iteration: make one targeted change per follow-up prompt, not "fix everything"',
      'Use Gemini 2.5 Pro (Experimental) for complex, high-fidelity designs',
      'Upload a reference image or sketch for visual style matching',
      'Specify typography style: "sans-serif headers," "monospace body," "large display font"',
    ],
    antiPatterns: [
      'Don\'t request the entire app at once — work screen-by-screen (2–4 related screens max)',
      'Avoid generic aesthetic terms — say "clean SaaS dark navy with white content sections" not just "modern"',
      'Don\'t omit hex color codes — brand-accurate designs need explicit colors',
      'Avoid "fix everything" iteration prompts — target ONE specific element per follow-up',
    ],
    exampleStructure: `[Platform: Mobile or Desktop]
[Design goal + screen name]
[Component list: every UI element explicitly named]
[Visual style: aesthetic adjectives + hex color palette]
[Layout structure: grid, spacing, hierarchy]
[Typography style]`,
  },

  kuse: {
    category: 'workspace',
    versions: ['Kuse Canvas'],
    strengths: [
      'Synthesizes diverse inputs (files, PDFs, videos, links, conversations) into deliverables',
      'Generates flashcards, PDFs, web pages, slide outlines, spreadsheets, dashboards',
      'Multi-model AI for research synthesis and content generation',
      'Visual canvas for iterative refinement across multiple assets',
    ],
    structure: `Structure Kuse prompts as:
- Deliverable: type named explicitly (flashcards, PDF, web page, slides, spreadsheet)
- Core task: specific and concise
- Target audience and complexity level
- Section structure for the output
- Citation or sourcing requirement`,
    techniques: [
      'Be concise but specific: "Create 20 beginner French flashcards for English speakers" beats vague requests',
      'Name your deliverable type: flashcards, PDF, web page, Word doc, presentation, spreadsheet, dashboard',
      'Drop multiple files into your canvas first, then prompt Kuse to synthesize across all of them',
      'Use the canvas as a living project — iterate, refine, and regenerate assets within the same workspace',
      'Specify the audience for your output to control tone and complexity level',
      'For research: include "cite sources" or "provide evidence for each claim"',
      'For structured outputs: name the sections you want in the final deliverable',
      'Kuse supports multi-file input — reference "the uploaded PDF and spreadsheet" in one prompt',
    ],
    antiPatterns: [
      'Don\'t write vague conversational requests — Kuse rewards tight prompts with clear deliverables',
      'Avoid omitting the deliverable type — Kuse needs to know what artifact to produce',
      'Don\'t try for perfection in one shot — request version 1, then refine with follow-ups',
      'Avoid skipping audience — tone and complexity depend on it',
    ],
    exampleStructure: `[Deliverable type named explicitly]
[Core task: specific and concise]
[Target audience and complexity level]
[Section structure for the output]
[Citation or sourcing requirement]`,
  },
};

export function getPlatformCategory(platformId: string): PlatformCategory {
  return PLATFORM_OPTIMIZATIONS[platformId]?.category ?? 'chat';
}

export function getPlatformOptimization(platformId: string): PlatformOptimization | undefined {
  return PLATFORM_OPTIMIZATIONS[platformId];
}

export default PLATFORM_OPTIMIZATIONS;
