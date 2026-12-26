"use client";

import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-brand-600 text-sobre-tinta hover:bg-brand-500",
  secondary: "bg-folha text-brand-700 border border-pauta hover:border-brand-200 hover:bg-brand-50",
  ghost: "text-grafite-2 hover:bg-brand-50 hover:text-brand-700",
  danger: "bg-folha text-red-600 border border-red-200 hover:bg-red-50",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md font-bold transition-colors disabled:opacity-45 disabled:pointer-events-none",
        size === "sm" ? "h-8 px-3 text-sm" : "h-10 px-4 text-sm",
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-[10px] border border-pauta bg-folha", className)} {...props} />;
}

export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-pauta px-5 py-4">
      <div>
        <h2 className="text-balance text-[1.0625rem] font-bold text-grafite">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

const fieldBase =
  "w-full rounded-md border border-pauta bg-folha px-3 text-[0.9375rem] text-grafite placeholder:text-slate-400 focus-visible:border-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={cn(fieldBase, "h-10", className)} {...props} />;
});

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, "min-h-20 py-2", className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(fieldBase, "h-10", className)} {...props} />;
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-sm font-bold text-grafite">{label}</span>
      {children}
      {hint && <span className="block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
        checked ? "bg-brand-600" : "bg-slate-300",
      )}
    >
      <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow transition-transform", checked ? "translate-x-5" : "translate-x-0.5")} />
    </button>
  );
}

const BADGE: Record<string, string> = {
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  ink: "bg-brand-50 text-brand-700 ring-brand-200",
  amber: "bg-marca/40 text-grafite ring-amber-300",
  red: "bg-red-50 text-red-700 ring-red-200",
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
};

export function Badge({ color = "slate", children, className }: { color?: keyof typeof BADGE; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", BADGE[color], className)}>
      {children}
    </span>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-balance text-[1.75rem] font-extrabold leading-tight tracking-[-0.015em] text-grafite">{title}</h1>
        {description && <p className="mt-1.5 max-w-[60ch] text-[0.9375rem] text-grafite-2">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">{icon}</div>
      <p className="font-medium text-slate-900">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SaveBar({ dirty, onSave, onReset, savedAt }: { dirty: boolean; onSave: () => void; onReset: () => void; savedAt: string | null }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-pauta bg-folha/95 px-4 py-3 sm:-mx-8 sm:px-8">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-slate-500" aria-live="polite">
          {dirty
            ? "Você tem alterações não salvas."
            : savedAt
              ? `Salvo em ${new Date(savedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}`
              : "Nada salvo ainda."}
        </p>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onReset} disabled={!dirty}>Descartar</Button>
          <Button onClick={onSave}>Salvar alterações</Button>
        </div>
      </div>
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700", className)}>
      {initials}
    </div>
  );
}

/** Traço de marca-texto. Use só no que espera uma ação da pessoa. */
export function Marca({ children }: { children: ReactNode }) {
  return <mark className="marca-texto bg-transparent text-inherit">{children}</mark>;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Janela modal acessível: foco vai para dentro e fica preso nela, Esc fecha,
 * a página de trás não rola e o foco volta para onde estava ao fechar.
 */
export function Dialog({
  onClose,
  labelledBy,
  children,
  className,
  placement = "center",
}: {
  onClose: () => void;
  labelledBy: string;
  children: ReactNode;
  className?: string;
  placement?: "center" | "left";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const panel = ref.current;
    const items = () => [...(panel?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    (panel?.querySelector<HTMLElement>("[data-autofocus]") ?? items()[0] ?? panel)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
      } else if (e.key === "Tab") {
        const list = items();
        if (!list.length) return;
        const first = list[0];
        const last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);

  return (
    <div className={cn("fixed inset-0 z-50 flex overscroll-contain", placement === "center" ? "items-center justify-center p-4" : "")}>
      {/* Clicar fora fecha; pelo teclado, Esc faz o mesmo. */}
      <div className="absolute inset-0 bg-black/50" aria-hidden onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} className={cn("relative overscroll-contain", className)}>
        {children}
      </div>
    </div>
  );
}

/** Confirmação para ações que não dá para desfazer. */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const id = useId();
  return (
    <Dialog onClose={onCancel} labelledBy={id} className="w-full max-w-md">
      <Card className="p-5">
        <h2 id={id} className="text-balance text-lg font-extrabold">{title}</h2>
        <div className="mt-2 text-[0.9375rem] text-grafite-2">{description}</div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={onCancel} data-autofocus>Cancelar</Button>
          <Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </Card>
    </Dialog>
  );
}
