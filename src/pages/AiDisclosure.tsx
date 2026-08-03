import { LegalPageLayout } from '../components/Legal/LegalPageLayout';
import { LegalAccordion, type LegalSection } from '../components/Legal/LegalAccordion';
import { LEGAL_LAST_UPDATED, LEGAL_META, LEGAL_CONTACT_EMAIL } from '../utils/legalConfig';

const { aiDisclosure: META } = LEGAL_META;

const SECTIONS: LegalSection[] = [
  {
    number: '1',
    title: 'AI-Assisted Platform',
    defaultOpen: true,
    content: (
      <div className="legal-prose">
        <p>
          PromptStudios℠ is an AI prompt engineering and optimization platform. The Platform
          helps users craft, refine, and structure prompts intended for use with third-party
          artificial intelligence systems.
        </p>
        <p>
          PromptStudios℠ does not operate its own AI model. All AI-generated output is
          produced by third-party providers and is subject to their respective terms,
          policies, and limitations.
        </p>
      </div>
    ),
  },
  {
    number: '2',
    title: 'Third-Party Model Dependence',
    content: (
      <div className="legal-prose">
        <p>The Platform connects to external AI systems, which may include but are not limited to:</p>
        <ul>
          <li>large language models (LLMs)</li>
          <li>image generation systems</li>
          <li>code generation tools</li>
          <li>multimodal AI platforms</li>
        </ul>
        <p>
          PromptStudios℠ does not control the behavior, accuracy, availability, or policies
          of these third-party providers. Changes to external models may affect Platform
          output without notice.
        </p>
      </div>
    ),
  },
  {
    number: '3',
    title: 'Output Variability and Limitations',
    content: (
      <div className="legal-prose">
        <p>AI-generated outputs may:</p>
        <ul>
          <li>vary between identical or similar inputs</li>
          <li>contain factual inaccuracies, hallucinations, or outdated information</li>
          <li>reflect biases present in training data</li>
          <li>be inconsistent across sessions or model versions</li>
          <li>fail to account for jurisdiction-specific requirements</li>
        </ul>
        <p>
          PromptStudios℠ makes no representations regarding the accuracy, completeness,
          or fitness of any AI-generated output for any particular purpose.
        </p>
      </div>
    ),
  },
  {
    number: '4',
    title: 'No Guarantee of Suitability',
    content: (
      <div className="legal-prose">
        <p>
          Outputs generated through the Platform are provided on an "as is" basis. They
          do not constitute professional advice of any kind, including but not limited to:
        </p>
        <ul>
          <li>legal advice</li>
          <li>financial or investment advice</li>
          <li>medical or clinical guidance</li>
          <li>engineering or safety specifications</li>
          <li>regulatory compliance determinations</li>
        </ul>
        <p>
          Users should not rely on AI-generated outputs for decisions that carry legal,
          financial, medical, or safety consequences without independent verification
          from a qualified professional.
        </p>
      </div>
    ),
  },
  {
    number: '5',
    title: 'User Review Obligation',
    content: (
      <div className="legal-prose">
        <p>
          Users are solely responsible for reviewing, validating, and determining the
          appropriateness of any output before use. PromptStudios℠ strongly recommends:
        </p>
        <ul>
          <li>reviewing all outputs for accuracy and relevance</li>
          <li>verifying factual claims against authoritative sources</li>
          <li>consulting qualified professionals for regulated subject matter</li>
          <li>testing outputs in low-risk environments before operational deployment</li>
        </ul>
        <p>
          By using the Platform, users accept full responsibility for how outputs are
          applied, distributed, or acted upon.
        </p>
      </div>
    ),
  },
  {
    number: '6',
    title: 'Sensitive and Confidential Information',
    content: (
      <div className="legal-prose">
        <p>Users should not submit the following types of information through the Platform:</p>
        <ul>
          <li>personally identifiable information (PII) of third parties</li>
          <li>protected health information (PHI) under HIPAA or equivalent laws</li>
          <li>financial account numbers or payment data</li>
          <li>trade secrets or proprietary business information</li>
          <li>government-issued identification numbers</li>
          <li>passwords, API keys, or authentication credentials</li>
        </ul>
        <p>
          PromptStudios℠ cannot guarantee the confidentiality of information submitted
          to third-party AI providers. Inputs may be processed, stored, or used for
          model improvement by those providers under their own policies.
        </p>
      </div>
    ),
  },
  {
    number: '7',
    title: 'Model and Platform Changes',
    content: (
      <div className="legal-prose">
        <p>
          Third-party AI models are updated, deprecated, or replaced at the discretion
          of their respective providers. Such changes may:
        </p>
        <ul>
          <li>alter the quality or style of outputs</li>
          <li>change what content the model will or will not generate</li>
          <li>affect pricing and availability</li>
          <li>introduce or remove features within the Platform</li>
        </ul>
        <p>
          PromptStudios℠ will endeavor to communicate material changes to the Platform
          experience, but cannot guarantee continuity of any specific model or capability.
        </p>
      </div>
    ),
  },
  {
    number: '8',
    title: 'Independent Platform Status',
    content: (
      <div className="legal-prose">
        <p>
          PromptStudios℠ is an independent platform and is not affiliated with, endorsed
          by, or officially partnered with any third-party AI provider. References to
          external platforms, models, or services within the Platform are for informational
          and interoperability purposes only.
        </p>
        <p>
          All trademarks, product names, and service names mentioned are the property
          of their respective owners.
        </p>
      </div>
    ),
  },
  {
    number: '9',
    title: 'Human Judgment Required',
    content: (
      <div className="legal-prose">
        <p>
          AI systems, including those accessible through PromptStudios℠, are tools that
          augment human capability. They are not substitutes for human judgment, critical
          thinking, or professional expertise.
        </p>
        <p>
          PromptStudios℠ encourages users to apply independent reasoning and domain
          knowledge when interpreting and applying AI-generated content.
        </p>
        <p>For questions about AI usage on the Platform:</p>
        <p>
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>
        </p>
      </div>
    ),
  },
];

export function AiDisclosure() {
  return (
    <LegalPageLayout
      pageTitle="AI Disclosure"
      subtitle="PromptStudios℠ interacts with third-party AI systems. This disclosure explains the nature of that interaction and the limitations users should understand."
      lastUpdated={LEGAL_LAST_UPDATED.aiDisclosure}
      seoTitle={META.title}
      seoDescription={META.description}
      seoPath={META.path}
      sections={SECTIONS}
    >
      <LegalAccordion sections={SECTIONS} />
    </LegalPageLayout>
  );
}
