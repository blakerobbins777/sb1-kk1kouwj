import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useToast, type Toast as ToastType } from '../../contexts/ToastContext';

const ICONS = {
  success: CheckCircle,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

const COLORS = {
  success: 'border-[color:var(--color-success)] text-[color:var(--color-success)]',
  error: 'border-[color:var(--color-error)] text-[color:var(--color-error)]',
  warning: 'border-[color:var(--color-warning)] text-[color:var(--color-warning)]',
  info: 'border-primary text-primary',
};

function ToastItem({ toast }: { toast: ToastType }) {
  const { removeToast } = useToast();
  const Icon = ICONS[toast.type];

  return (
    <div
      className={`flex items-start gap-3 px-4 py-3 bg-bg-elevated border rounded-lg text-sm font-mono animate-slide-up shadow-lg max-w-sm ${COLORS[toast.type]}`}
      role="alert"
      aria-live="polite"
    >
      <Icon size={15} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
      <span className="flex-1 text-text-primary">{toast.message}</span>
      <button
        onClick={() => removeToast(toast.id)}
        className="flex-shrink-0 text-text-muted hover:text-text-secondary transition-colors"
        aria-label="Dismiss notification"
      >
        <X size={14} />
      </button>
    </div>
  );
}

export function ToastContainer() {
  const { toasts } = useToast();

  if (!toasts.length) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2"
      aria-label="Notifications"
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}
