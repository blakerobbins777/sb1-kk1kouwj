import { useState, useId, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export interface LegalSection {
  number: string;
  title: string;
  content: ReactNode;
  defaultOpen?: boolean;
  id?: string;
}

interface LegalAccordionItemProps {
  section: LegalSection;
  isOpen: boolean;
  onToggle: () => void;
}

function LegalAccordionItem({ section, isOpen, onToggle }: LegalAccordionItemProps) {
  const headingId = useId();
  const panelId = useId();
  const anchorId = section.id ?? section.number.replace(/\s/g, '-').toLowerCase();

  return (
    <div
      id={anchorId}
      className="border-b border-border-subtle last:border-b-0"
    >
      <h3>
        <button
          id={headingId}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={onToggle}
          className="w-full flex items-center gap-4 py-5 text-left group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded-sm"
        >
          <span
            className="flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-xs font-display font-bold transition-colors"
            style={{
              background: isOpen ? 'rgba(0,229,255,0.12)' : 'rgba(255,255,255,0.04)',
              border: isOpen ? '1px solid rgba(0,229,255,0.3)' : '1px solid rgba(255,255,255,0.08)',
              color: isOpen ? '#00E5FF' : 'var(--color-text-muted)',
              transition: 'background 0.2s, border-color 0.2s, color 0.2s',
            }}
          >
            {section.number}
          </span>

          <span
            className="flex-1 text-sm font-display font-semibold tracking-wide transition-colors"
            style={{ color: isOpen ? 'var(--color-text)' : 'var(--color-text-secondary)' }}
          >
            {section.title}
          </span>

          <ChevronDown
            size={16}
            className="flex-shrink-0 transition-transform duration-300"
            style={{
              transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              color: isOpen ? '#00E5FF' : 'var(--color-text-muted)',
            }}
          />
        </button>
      </h3>

      <div
        id={panelId}
        role="region"
        aria-labelledby={headingId}
        style={{
          display: 'grid',
          gridTemplateRows: isOpen ? '1fr' : '0fr',
          transition: 'grid-template-rows 0.32s ease',
        }}
      >
        <div style={{ overflow: 'hidden', minHeight: 0 }}>
          <div className="pb-6 pl-12 pr-2 legal-prose">
            {section.content}
          </div>
        </div>
      </div>
    </div>
  );
}

interface LegalAccordionProps {
  sections: LegalSection[];
  allowMultiple?: boolean;
}

export function LegalAccordion({ sections, allowMultiple = true }: LegalAccordionProps) {
  const [openSet, setOpenSet] = useState<Set<number>>(() => {
    const initial = new Set<number>();
    sections.forEach((s, i) => {
      if (s.defaultOpen) initial.add(i);
    });
    return initial;
  });

  const toggle = (index: number) => {
    setOpenSet((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        if (!allowMultiple) next.clear();
        next.add(index);
      }
      return next;
    });
  };

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{
        background: 'rgba(255,255,255,0.015)',
        border: '1px solid rgba(255,255,255,0.07)',
      }}
    >
      {sections.map((section, i) => (
        <LegalAccordionItem
          key={i}
          section={section}
          isOpen={openSet.has(i)}
          onToggle={() => toggle(i)}
        />
      ))}
    </div>
  );
}
