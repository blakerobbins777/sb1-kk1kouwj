import { LegalPageLayout } from '../components/Legal/LegalPageLayout';
import { LegalAccordion, type LegalSection } from '../components/Legal/LegalAccordion';
import { LEGAL_LAST_UPDATED, LEGAL_META, LEGAL_CONTACT_EMAIL } from '../utils/legalConfig';

const { privacy: META } = LEGAL_META;

const SECTIONS: LegalSection[] = [
  {
    number: '1',
    title: 'Overview',
    defaultOpen: true,
    content: (
      <div className="legal-prose">
        <p>
          This Privacy Policy describes how PromptStudios℠, a product and service offering of Poplar Equity Group, LLC, collects, uses, stores, and protects your information when you use the Platform.
        </p>
      </div>
    ),
  },
  {
    number: '2',
    title: 'Information We Collect',
    content: (
      <div className="legal-prose">
        <h4>A. Information You Provide</h4>
        <ul>
          <li>Account details (email, name)</li>
          <li>Authentication data (via Google or OpenAI login)</li>
          <li>Prompts, inputs, and configurations</li>
          <li>Payment details (processed by Stripe)</li>
        </ul>
        <h4>B. Automatically Collected Information</h4>
        <ul>
          <li>IP address</li>
          <li>device/browser type</li>
          <li>usage activity</li>
          <li>interaction data</li>
        </ul>
        <h4>C. Cookies and Tracking</h4>
        <p>We use cookies and similar technologies to:</p>
        <ul>
          <li>maintain sessions</li>
          <li>analyze usage</li>
          <li>improve functionality</li>
        </ul>
      </div>
    ),
  },
  {
    number: '3',
    title: 'How We Use Information',
    content: (
      <div className="legal-prose">
        <p>We use your information to:</p>
        <ul>
          <li>operate and maintain the Platform</li>
          <li>process transactions</li>
          <li>provide customer support</li>
          <li>improve features and performance</li>
          <li>monitor usage and prevent abuse</li>
        </ul>
      </div>
    ),
  },
  {
    number: '4',
    title: 'AI and Data Processing',
    content: (
      <div className="legal-prose">
        <p>Prompts and inputs may be:</p>
        <ul>
          <li>processed internally</li>
          <li>transmitted to third-party AI providers</li>
        </ul>
        <p>
          We do not control how third-party providers use data once transmitted, and their policies apply.
        </p>
      </div>
    ),
  },
  {
    number: '5',
    title: 'Sharing of Information',
    content: (
      <div className="legal-prose">
        <p>We do not sell your personal data.</p>
        <p>We may share information with:</p>
        <ul>
          <li>service providers (hosting, analytics, payments)</li>
          <li>AI platform providers</li>
          <li>legal authorities when required</li>
        </ul>
      </div>
    ),
  },
  {
    number: '6',
    title: 'Data Retention',
    content: (
      <div className="legal-prose">
        <p>We retain data as long as necessary to:</p>
        <ul>
          <li>provide services</li>
          <li>comply with legal obligations</li>
          <li>resolve disputes</li>
        </ul>
        <p>You may request deletion subject to technical and legal limitations.</p>
      </div>
    ),
  },
  {
    number: '7',
    title: 'Security',
    content: (
      <div className="legal-prose">
        <p>
          We implement commercially reasonable safeguards to protect your data. However, no system is completely secure.
        </p>
      </div>
    ),
  },
  {
    number: '8',
    title: 'Your Rights',
    content: (
      <div className="legal-prose">
        <p>Depending on your jurisdiction, you may have rights to:</p>
        <ul>
          <li>access your data</li>
          <li>correct inaccuracies</li>
          <li>request deletion</li>
          <li>restrict processing</li>
        </ul>
        <p>
          To exercise rights:{' '}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>
        </p>
      </div>
    ),
  },
  {
    number: '9',
    title: "Children's Privacy",
    content: (
      <div className="legal-prose">
        <p>
          The Platform is not intended for individuals under 18. We do not knowingly collect data from minors.
        </p>
      </div>
    ),
  },
  {
    number: '10',
    title: 'International Users',
    content: (
      <div className="legal-prose">
        <p>
          If you access the Platform from outside the United States, your data may be transferred and processed in the U.S.
        </p>
      </div>
    ),
  },
  {
    number: '11',
    title: 'Changes to This Policy',
    content: (
      <div className="legal-prose">
        <p>
          We may update this Privacy Policy at any time. Continued use constitutes acceptance of changes.
        </p>
      </div>
    ),
  },
  {
    number: '12',
    title: 'Contact',
    content: (
      <div className="legal-prose">
        <p>For privacy-related inquiries:</p>
        <p>
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>
        </p>
      </div>
    ),
  },
  {
    number: '13',
    title: 'GDPR (EU/EEA Users)',
    content: (
      <div className="legal-prose">
        <p>If you are located in the European Economic Area:</p>
        <h4>Legal Bases for Processing</h4>
        <p>We process personal data under:</p>
        <ul>
          <li>contract performance</li>
          <li>legitimate interests</li>
          <li>legal obligations</li>
          <li>user consent, where required</li>
        </ul>
        <h4>Your Rights</h4>
        <p>Under GDPR, you have the right to:</p>
        <ul>
          <li>access your personal data</li>
          <li>rectify inaccuracies</li>
          <li>request erasure</li>
          <li>restrict or object to processing</li>
          <li>data portability</li>
        </ul>
        <p>
          To exercise rights:{' '}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>
        </p>
        <h4>Data Transfers</h4>
        <p>
          Your data may be transferred to the United States. We implement appropriate safeguards where required.
        </p>
      </div>
    ),
  },
  {
    number: '14',
    title: 'CCPA / CPRA (California Residents)',
    content: (
      <div className="legal-prose">
        <p>If you are a California resident:</p>
        <h4>Your Rights</h4>
        <p>Under the California Consumer Privacy Act and CPRA, you have the right to:</p>
        <ul>
          <li>know what personal data is collected</li>
          <li>request deletion</li>
          <li>correct inaccurate data</li>
          <li>opt out of sale or sharing of personal data</li>
        </ul>
        <h4>Sale of Data</h4>
        <p>PromptStudios℠ does not sell personal data.</p>
        <h4>Non-Discrimination</h4>
        <p>We will not discriminate against you for exercising your rights.</p>
      </div>
    ),
  },
  {
    number: '15',
    title: 'AI-Specific Data Usage Disclosure',
    content: (
      <div className="legal-prose">
        <p>PromptStudios℠ interacts with third-party AI providers. When you use the Platform:</p>
        <ul>
          <li>prompts and inputs may be transmitted to external AI systems</li>
          <li>such providers may process data under their own policies</li>
          <li>PromptStudios℠ does not control downstream AI processing</li>
        </ul>
        <p>Users should not submit:</p>
        <ul>
          <li>confidential business information</li>
          <li>sensitive personal data</li>
          <li>regulated data such as health, financial, or legal information</li>
        </ul>
        <p>unless they understand the associated risks.</p>
      </div>
    ),
  },
  {
    number: '16',
    title: 'Data Minimization and Retention Controls',
    content: (
      <div className="legal-prose">
        <p>We strive to:</p>
        <ul>
          <li>minimize stored data</li>
          <li>retain only what is necessary for platform functionality</li>
        </ul>
        <p>Retention periods depend on:</p>
        <ul>
          <li>account status</li>
          <li>legal requirements</li>
          <li>system backups</li>
        </ul>
        <p>Users may request deletion at any time.</p>
      </div>
    ),
  },
  {
    number: '17',
    title: 'Security and Breach Response',
    content: (
      <div className="legal-prose">
        <p>We implement:</p>
        <ul>
          <li>encryption in transit and at rest where applicable</li>
          <li>access controls</li>
          <li>monitoring systems</li>
        </ul>
        <p>In the event of a data breach:</p>
        <ul>
          <li>we will notify affected users where legally required</li>
          <li>we will take reasonable remediation measures</li>
        </ul>
      </div>
    ),
  },
];

export function Privacy() {
  return (
    <LegalPageLayout
      pageTitle="Privacy Policy"
      subtitle="This Privacy Policy explains how PromptStudios℠ collects, uses, stores, and protects information."
      lastUpdated={LEGAL_LAST_UPDATED.privacy}
      seoTitle={META.title}
      seoDescription={META.description}
      seoPath={META.path}
      sections={SECTIONS}
    >
      <LegalAccordion sections={SECTIONS} />
    </LegalPageLayout>
  );
}
