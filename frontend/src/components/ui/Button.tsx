import type { ButtonHTMLAttributes } from "react";
import { Spinner } from "./Spinner";

type Variant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
}

const VARIANTS: Record<Variant, string> = {
  primary: "bg-brand-500 text-white shadow-float hover:bg-brand-600 focus-visible:outline-brand-500 disabled:hover:bg-brand-500",
  secondary: "bg-brand-50 text-brand-700 ring-1 ring-brand-100 hover:bg-brand-100 focus-visible:outline-brand-300",
  ghost: "text-muted hover:bg-brand-50 hover:text-ink focus-visible:outline-brand-300",
  danger: "bg-red-50 text-red-700 ring-1 ring-red-100 hover:bg-red-100 focus-visible:outline-red-300",
};

export function Button({ variant = "primary", loading = false, className = "", children, disabled, ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}
