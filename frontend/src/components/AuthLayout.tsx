import type { ReactNode } from "react";
import { Brand } from "./Brand";

interface AuthLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <div className="min-h-dvh bg-cream">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
        <div className="mb-8 flex justify-center">
          <Brand subtitle="Distribusi ompreng MBG" />
        </div>
        <div className="card p-6">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink">{title}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{description}</p>
          <div className="mt-6">{children}</div>
        </div>
        {footer ? <div className="mt-6 text-center text-sm text-muted">{footer}</div> : null}
        <p className="mt-8 text-center text-xs text-muted/70">Satu sekolah, satu dapur.</p>
      </div>
    </div>
  );
}
