import { Modal } from '../Common/Modal';
import { ShieldCheck, AlertTriangle } from 'lucide-react';

interface TruthTellingDisclaimerProps {
  open: boolean;
  onAccept: () => void;
  onCancel: () => void;
}

export function TruthTellingDisclaimer({ open, onAccept, onCancel }: TruthTellingDisclaimerProps) {
  return (
    <Modal open={open} onClose={onCancel} size="lg">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div
            className="flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center"
            style={{ background: 'rgba(168,85,247,0.15)', border: '1px solid rgba(168,85,247,0.4)' }}
          >
            <ShieldCheck size={20} style={{ color: '#A855F7' }} />
          </div>
          <div className="min-w-0">
            <h2 className="font-display font-bold text-text-primary text-base tracking-wide">
              Truth Telling Mode
            </h2>
            <p className="text-xs font-mono text-text-muted mt-0.5">
              Decision-quality prompt engineering
            </p>
          </div>
        </div>

        <p className="text-sm text-text-secondary leading-relaxed">
          Truth Telling Mode engineers prompts that encourage AI systems to challenge
          assumptions, identify weaknesses, disclose uncertainty, and distinguish
          stronger evidence from unsupported claims.
        </p>

        <div
          className="rounded-lg border p-3 space-y-2"
          style={{ borderColor: 'rgba(168,85,247,0.3)', background: 'rgba(168,85,247,0.06)' }}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle size={13} style={{ color: '#A855F7' }} className="flex-shrink-0" />
            <span className="text-xs font-display font-semibold text-text-primary uppercase tracking-wide">
              Important limitations
            </span>
          </div>
          <ul className="text-xs text-text-secondary space-y-1 leading-relaxed list-disc pl-4">
            <li>It does not guarantee truth, factual accuracy, completeness, or unbiased output.</li>
            <li>It does not guarantee correct decisions.</li>
            <li>AI-generated information may still be inaccurate or fabricated.</li>
            <li>Consequential factual claims should be independently verified using reliable sources.</li>
            <li>High-stakes decisions should not rely exclusively on AI-generated analysis.</li>
            <li>Qualified legal, financial, medical, technical, investment, or other professional advice should be obtained where appropriate.</li>
          </ul>
        </div>

        <p className="text-xs text-text-muted leading-relaxed">
          PromptStudio℠ engineers prompts for external AI analysis. It is not an investment,
          legal, medical, financial, or hiring advisor, and it does not make decisions for you.
        </p>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-border-base text-text-secondary text-sm font-display font-semibold hover:bg-bg-base transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onAccept}
            className="px-4 py-2 rounded-lg text-sm font-display font-semibold transition-all"
            style={{
              background: '#A855F7',
              color: '#fff',
              boxShadow: '0 0 16px rgba(168,85,247,0.4)',
            }}
          >
            I Understand — Continue
          </button>
        </div>
      </div>
    </Modal>
  );
}
