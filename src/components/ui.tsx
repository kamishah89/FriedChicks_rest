import { ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, AlertTriangle } from 'lucide-react';

/* ---------------------------------- Card --------------------------------- */
export function Card({
  children,
  className = '',
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border border-coal-750/70 bg-coal-900/70 backdrop-blur-sm shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset,0_18px_40px_-24px_rgba(0,0,0,0.9)] ${
        padded ? 'p-5' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  icon,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {icon ? (
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-coal-700 bg-coal-850 text-fried-400">
            {icon}
          </span>
        ) : null}
        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.14em] text-bone-200">
            {title}
          </h3>
          {subtitle ? <p className="mt-0.5 text-xs text-bone-500">{subtitle}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

/* --------------------------------- Buttons -------------------------------- */
type BtnProps = {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'ghost' | 'outline' | 'danger' | 'subtle';
  size?: 'sm' | 'md';
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
};

export function Button({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  disabled,
  type = 'button',
  className = '',
}: BtnProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all disabled:cursor-not-allowed disabled:opacity-45 active:scale-[0.98]';
  const sizes = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm';
  const variants: Record<string, string> = {
    primary:
      'bg-gradient-to-b from-fried-400 to-fried-600 text-coal-950 shadow-[0_8px_20px_-10px_rgba(249,169,60,0.9)] hover:from-fried-300 hover:to-fried-500',
    outline:
      'border border-coal-700 bg-coal-850/60 text-bone-200 hover:border-coal-600 hover:bg-coal-800',
    ghost: 'text-bone-400 hover:bg-coal-850 hover:text-bone-100',
    subtle: 'bg-coal-800 text-bone-200 hover:bg-coal-750',
    danger: 'border border-ember-500/40 bg-ember-500/10 text-ember-400 hover:bg-ember-500/20',
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${sizes} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

/* ---------------------------------- Inputs -------------------------------- */
export function Field({
  label,
  hint,
  children,
  className = '',
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-bone-500">
        {label}
      </span>
      {children}
      {hint ? <span className="mt-1 block text-[11px] text-bone-600">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  'w-full rounded-xl border border-coal-700 bg-coal-850/80 px-3 py-2 text-sm text-bone-100 outline-none transition placeholder:text-bone-600 focus:border-fried-500/70 focus:ring-2 focus:ring-fried-500/15';

export function NumberInput({
  value,
  onChange,
  step = 1,
  min,
  disabled,
  className = '',
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <input
      type="number"
      value={Number.isFinite(value) ? value : 0}
      step={step}
      min={min}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
      className={`${inputClass} num disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    />
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  disabled,
  className = '',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className={`${inputClass} disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    />
  );
}

export function Select({
  value,
  onChange,
  options,
  disabled,
  className = '',
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
  className?: string;
}) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%237d7263' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'right 0.65rem center',
        backgroundSize: '15px',
      }}
      className={`${inputClass} appearance-none pr-8 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} className="bg-coal-850">
          {o.label}
        </option>
      ))}
    </select>
  );
}

/* ---------------------------------- Modal --------------------------------- */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="absolute inset-0" onClick={onClose} />
      <div
        className={`relative w-full ${width} rounded-t-3xl border border-coal-700 bg-coal-900 shadow-[0_40px_80px_-30px_rgba(0,0,0,1)] sm:rounded-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-coal-800 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-bone-50">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-xs text-bone-500">{subtitle}</p> : null}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-bone-500 transition hover:bg-coal-800 hover:text-bone-200"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="flex flex-wrap justify-end gap-2 border-t border-coal-800 px-5 py-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

/* ---------------------------------- Bits ---------------------------------- */
export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'jade' | 'ember' | 'fried' | 'sky' | 'violet';
  className?: string;
}) {
  const tones: Record<string, string> = {
    neutral: 'border-coal-700 bg-coal-800 text-bone-400',
    jade: 'border-jade-500/30 bg-jade-500/10 text-jade-400',
    ember: 'border-ember-500/30 bg-ember-500/10 text-ember-400',
    fried: 'border-fried-500/30 bg-fried-500/10 text-fried-400',
    sky: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
    violet: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-bone-500">
      <Loader2 size={16} className="animate-spin" />
      {label}…
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-ember-500/30 bg-ember-500/10 px-4 py-3 text-sm text-ember-400">
      <AlertTriangle size={16} />
      <span className="flex-1">{message}</span>
      {onRetry ? (
        <Button size="sm" variant="outline" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, hint, icon }: { title: string; hint?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
      {icon ? <div className="text-bone-600">{icon}</div> : null}
      <p className="font-display text-sm text-bone-300">{title}</p>
      {hint ? <p className="max-w-sm text-xs text-bone-500">{hint}</p> : null}
    </div>
  );
}

export function Row({ label, value, tone }: { label: string; value: ReactNode; tone?: 'jade' | 'ember' }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-coal-850 py-2 last:border-0">
      <span className="text-xs text-bone-500">{label}</span>
      <span
        className={`num text-sm font-medium ${
          tone === 'jade' ? 'text-jade-400' : tone === 'ember' ? 'text-ember-400' : 'text-bone-100'
        }`}
      >
        {value}
      </span>
    </div>
  );
}
