import { LegalPageLayout } from '../components/Legal/LegalPageLayout';
import { LegalAccordion, type LegalSection } from '../components/Legal/LegalAccordion';
import { LEGAL_LAST_UPDATED, LEGAL_META, LEGAL_CONTACT_EMAIL } from '../utils/legalConfig';

const { terms: META } = LEGAL_META;

const SECTIONS: LegalSection[] = [
  {
    number: '1',
    title: 'Acceptance of Terms',
    defaultOpen: true,
    content: (
      <div className="legal-prose">
        <p>
          By accessing or using PromptStudios℠ ("Platform"), you agree to be bound by these Terms of Use ("Terms"). These Terms constitute a legally binding agreement between you and Poplar Equity Group, LLC, operating under the PromptStudios℠ brand ("PromptStudios℠," "Company," "we," "us," or "our"). If you do not agree, you must not use the Platform.
        </p>
      </div>
    ),
  },
  {
    number: '2',
    title: 'Description of Services',
    content: (
      <div className="legal-prose">
        <p>
          PromptStudios℠ provides a software platform for generating, refining, and optimizing prompts for use with third-party artificial intelligence systems. The Platform supports multiple AI providers and applies platform-specific optimization methodologies.
        </p>
        <p>
          We do not provide AI model outputs directly; we facilitate prompt construction for third-party systems.
        </p>
      </div>
    ),
  },
  {
    number: '3',
    title: 'Eligibility',
    content: (
      <div className="legal-prose">
        <p>
          You must be at least 18 years of age (or the age of majority in your jurisdiction) to use the Platform. By using the Platform, you represent and warrant that you meet this requirement.
        </p>
      </div>
    ),
  },
  {
    number: '4',
    title: 'Account Registration and Security',
    content: (
      <div className="legal-prose">
        <p>You may access the Platform via:</p>
        <ul>
          <li>Email/password credentials</li>
          <li>Third-party authentication (e.g., Google OAuth, OpenAI login)</li>
        </ul>
        <p>You are responsible for:</p>
        <ul>
          <li>maintaining the confidentiality of your credentials</li>
          <li>all activities under your account</li>
          <li>promptly notifying us of unauthorized access</li>
        </ul>
        <p>
          We reserve the right to suspend or terminate accounts for security concerns or violations of these Terms.
        </p>
      </div>
    ),
  },
  {
    number: '5',
    title: 'Subscription and Payments',
    content: (
      <div className="legal-prose">
        <p>
          PromptStudios℠ operates on a freemium SaaS model with paid subscription tiers processed via Stripe.
        </p>
        <h4>Billing Terms</h4>
        <ul>
          <li>Subscriptions are billed on a recurring basis (monthly or as specified)</li>
          <li>All fees are non-refundable except as required by law</li>
          <li>You authorize recurring charges until cancellation</li>
        </ul>
        <h4>Cancellation</h4>
        <ul>
          <li>You may cancel at any time</li>
          <li>Access continues through the end of the billing period</li>
        </ul>
        <p>We reserve the right to modify pricing at any time with reasonable notice.</p>
      </div>
    ),
  },
  {
    number: '6',
    title: 'Permitted Use',
    content: (
      <div className="legal-prose">
        <p>
          You agree to use the Platform solely for lawful purposes and in accordance with these Terms.
        </p>
        <h4>You may:</h4>
        <ul>
          <li>generate and refine prompts</li>
          <li>use outputs for personal or commercial purposes, subject to applicable law</li>
        </ul>
        <h4>You may not:</h4>
        <ul>
          <li>use the Platform to generate unlawful, harmful, or deceptive content</li>
          <li>reverse engineer, replicate, or exploit platform logic</li>
          <li>interfere with system integrity or security</li>
          <li>use outputs in violation of intellectual property or regulatory requirements</li>
        </ul>
      </div>
    ),
  },
  {
    number: '7',
    title: 'AI and Third-Party Services',
    content: (
      <div className="legal-prose">
        <p>
          PromptStudios℠ integrates with third-party AI platforms, including but not limited to OpenAI, Anthropic, and Google.
        </p>
        <p>We:</p>
        <ul>
          <li>do not control third-party systems</li>
          <li>do not guarantee output quality or availability</li>
          <li>are not responsible for third-party actions, policies, or performance</li>
        </ul>
        <p>Your use of those services is governed by their respective terms.</p>
      </div>
    ),
  },
  {
    number: '8',
    title: 'No Professional Advice',
    content: (
      <div className="legal-prose">
        <p>
          The Platform does not provide legal, financial, investment, tax, or other professional advice. You are solely responsible for evaluating outputs before reliance.
        </p>
      </div>
    ),
  },
  {
    number: '9',
    title: 'Intellectual Property',
    content: (
      <div className="legal-prose">
        <h4>Company IP</h4>
        <p>
          All Platform components, including prompt optimization systems, templates, UI/UX design, algorithms, and methodologies, are the exclusive property of PromptStudios℠.
        </p>
        <h4>User Content</h4>
        <p>
          You retain ownership of inputs and prompts you create. By using the Platform, you grant us a limited, non-exclusive license to process, store, and display such content for service operation.
        </p>
        <p>You are responsible for ensuring your content does not infringe third-party rights.</p>
      </div>
    ),
  },
  {
    number: '10',
    title: 'Data and Storage',
    content: (
      <div className="legal-prose">
        <p>PromptStudios℠ may store prompts, configurations, and usage data to:</p>
        <ul>
          <li>provide functionality</li>
          <li>improve services</li>
          <li>enable account features</li>
        </ul>
        <p>
          We implement commercially reasonable safeguards but do not guarantee absolute security.
        </p>
      </div>
    ),
  },
  {
    number: '11',
    title: 'Disclaimers',
    content: (
      <div className="legal-prose">
        <p>
          <strong>THE PLATFORM IS PROVIDED "AS IS" AND "AS AVAILABLE."</strong>
        </p>
        <p>
          <strong>WE DISCLAIM ALL WARRANTIES, INCLUDING:</strong>
        </p>
        <ul>
          <li>MERCHANTABILITY</li>
          <li>FITNESS FOR A PARTICULAR PURPOSE</li>
          <li>NON-INFRINGEMENT</li>
          <li>ACCURACY OR RELIABILITY OF OUTPUTS</li>
        </ul>
        <p>AI outputs are inherently probabilistic and may contain errors.</p>
      </div>
    ),
  },
  {
    number: '12',
    title: 'Limitation of Liability',
    content: (
      <div className="legal-prose">
        <p>
          To the fullest extent permitted by law, PromptStudios℠ shall not be liable for:
        </p>
        <ul>
          <li>indirect, incidental, consequential, or punitive damages</li>
          <li>loss of profits, data, or business opportunities</li>
        </ul>
        <p>
          Total liability shall not exceed the amount paid by you in the prior 12 months.
        </p>
      </div>
    ),
  },
  {
    number: '13',
    title: 'Indemnification',
    content: (
      <div className="legal-prose">
        <p>
          You agree to indemnify and hold harmless PromptStudios℠ from any claims arising from:
        </p>
        <ul>
          <li>your use of the Platform</li>
          <li>your content</li>
          <li>your violation of these Terms</li>
          <li>your violation of applicable law</li>
        </ul>
      </div>
    ),
  },
  {
    number: '14',
    title: 'Termination',
    content: (
      <div className="legal-prose">
        <p>We may suspend or terminate access at any time for:</p>
        <ul>
          <li>violations of these Terms</li>
          <li>security risks</li>
          <li>legal or regulatory requirements</li>
        </ul>
        <p>Upon termination, your right to use the Platform ceases immediately.</p>
      </div>
    ),
  },
  {
    number: '15',
    title: 'Modifications',
    content: (
      <div className="legal-prose">
        <p>
          We may update these Terms at any time. Continued use constitutes acceptance of revised Terms.
        </p>
      </div>
    ),
  },
  {
    number: '16',
    title: 'Dispute Resolution; Arbitration',
    content: (
      <div className="legal-prose">
        <h4>Binding Arbitration</h4>
        <p>
          Any dispute arising out of or relating to these Terms or the use of PromptStudios℠ shall be resolved exclusively through binding arbitration, rather than in court, except where prohibited by law.
        </p>
        <h4>Arbitration Rules</h4>
        <p>
          Arbitration shall be administered by the American Arbitration Association under its applicable rules.
        </p>
        <h4>Waiver of Jury Trial</h4>
        <p>You waive any right to a trial by jury.</p>
        <h4>Class Action Waiver</h4>
        <p>You agree that:</p>
        <ul>
          <li>disputes will be conducted only on an individual basis</li>
          <li>you waive the right to participate in any class, collective, or representative action</li>
        </ul>
        <h4>Exceptions</h4>
        <p>We may seek injunctive or equitable relief in court for:</p>
        <ul>
          <li>intellectual property violations</li>
          <li>misuse of the Platform</li>
        </ul>
      </div>
    ),
  },
  {
    number: '17',
    title: 'Enterprise and Commercial Use',
    content: (
      <div className="legal-prose">
        <p>If you access PromptStudios℠ on behalf of an organization:</p>
        <ul>
          <li>You represent that you have authority to bind that entity</li>
          <li>The entity assumes all obligations under these Terms</li>
          <li>Enterprise features, APIs, or custom deployments may be governed by separate agreements</li>
        </ul>
        <p>We reserve the right to:</p>
        <ul>
          <li>audit usage for enterprise compliance</li>
          <li>enforce usage limits and licensing structures</li>
        </ul>
      </div>
    ),
  },
  {
    number: '18',
    title: 'Regulatory and Compliance Use Disclaimer',
    content: (
      <div className="legal-prose">
        <p>
          PromptStudios℠ is not designed as a compliance tool for regulated industries, including but not limited to:
        </p>
        <ul>
          <li>financial services</li>
          <li>healthcare</li>
          <li>legal services</li>
        </ul>
        <p>Use of the Platform does not ensure compliance with:</p>
        <ul>
          <li>SEC regulations</li>
          <li>FINRA rules</li>
          <li>HIPAA</li>
          <li>GDPR or other data protection laws</li>
        </ul>
        <p>Users remain solely responsible for regulatory compliance.</p>
      </div>
    ),
  },
  {
    number: '19',
    title: 'Governing Law',
    content: (
      <div className="legal-prose">
        <p>
          These Terms shall be governed by the laws of the State of Idaho, United States, without regard to conflict-of-law principles.
        </p>
      </div>
    ),
  },
  {
    number: '20',
    title: 'Contact',
    content: (
      <div className="legal-prose">
        <p>For legal inquiries:</p>
        <p>
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>
        </p>
      </div>
    ),
  },
];

export function Terms() {
  return (
    <LegalPageLayout
      pageTitle="Terms of Use"
      subtitle="These Terms of Use govern your access to and use of PromptStudios℠."
      lastUpdated={LEGAL_LAST_UPDATED.terms}
      seoTitle={META.title}
      seoDescription={META.description}
      seoPath={META.path}
      sections={SECTIONS}
    >
      <LegalAccordion sections={SECTIONS} />
    </LegalPageLayout>
  );
}
