import { Modal } from './Modal';
import {
  LayoutGrid, Code2, PenLine, Megaphone,
  Search, MessageCircle, BarChart2, Image, GraduationCap,
  Brain, Wand2, Shuffle, TrendingUp,
  Scale, BookOpen,
} from 'lucide-react';
import { TEMPLATE_CATEGORIES, type TemplateCategory } from '../../utils/constants';

const CATEGORY_META: Record<TemplateCategory, { icon: React.ElementType; description: string }> = {
  All:                        { icon: LayoutGrid,    description: 'Browse every template'          },
  Coding:                     { icon: Code2,         description: 'Code generation & dev tasks'    },
  Writing:                    { icon: PenLine,       description: 'Content & copywriting'          },
  'Social Content':           { icon: Megaphone,     description: 'Engineer optimized prompts for LinkedIn and X.com posts, articles, company content, and reposts.' },
  Marketing:                  { icon: Megaphone,     description: 'Campaigns & copy'               },
  Research:                   { icon: Search,        description: 'Analysis & investigation'       },
  'Customer Service':         { icon: MessageCircle, description: 'Support & communication'        },
  Business:                   { icon: BarChart2,     description: 'Strategy & operations'          },
  'Legal & Business':         { icon: Scale,        description: 'Engineer structured AI prompts for business contracts, agreements, policies, disclosures, disclaimers, governance documents, and legal-business workflows.' },
  'Image Gen':                { icon: Image,         description: 'Midjourney, DALL-E & more'      },
  Education:                  { icon: GraduationCap, description: 'Learning & instruction'         },
  'Decision Intelligence':    { icon: Brain,         description: 'Frameworks & trade-off analysis'},
  'Prompt Engineering':       { icon: Wand2,         description: 'Design & refine AI prompts'     },
  'Scenario Simulation':      { icon: Shuffle,       description: 'Red teams & future scenarios'   },
  'Monetization & Growth':    { icon: TrendingUp,    description: 'Pricing, GTM & growth loops'    },
  'Deep Bible Research':      { icon: BookOpen,      description: 'Scripture research, cross-references & theology' },
};

interface CategoryModalProps {
  open: boolean;
  onClose: () => void;
  selected: TemplateCategory;
  onSelect: (cat: TemplateCategory) => void;
}

export function CategoryModal({ open, onClose, selected, onSelect }: CategoryModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="Template Categories" size="lg">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {TEMPLATE_CATEGORIES.map((cat) => {
          const meta = CATEGORY_META[cat];
          const Icon = meta.icon;
          const isActive = selected === cat;
          return (
            <button
              key={cat}
              onClick={() => { onSelect(cat); onClose(); }}
              className={`group flex flex-col items-start gap-1.5 px-4 py-3.5 rounded-lg border transition-all text-left ${
                isActive
                  ? 'bg-primary/15 border-primary/50 shadow-[0_0_14px_rgba(0,200,255,0.25)]'
                  : 'border-border-base bg-bg-surface hover:border-primary/30 hover:bg-bg-elevated'
              }`}
            >
              <div className={`flex items-center gap-2 ${isActive ? 'text-primary' : 'text-text-secondary group-hover:text-text-primary'} transition-colors`}>
                <Icon size={15} />
                <span className="text-xs font-display font-semibold tracking-wide">{cat}</span>
              </div>
              <p className="text-[10px] font-mono text-text-muted leading-snug">{meta.description}</p>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
