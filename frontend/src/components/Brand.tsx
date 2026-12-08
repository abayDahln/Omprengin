export function Brand({ subtitle }: { subtitle?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-500 text-white shadow-float">
        <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 3v6a3 3 0 0 0 3 3h1v9M8 3v6M12 3v18M18 3c-1.6 2-2 4.4-2 6.5 0 1.7.9 2.5 2.5 2.5H20v9" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className="block font-display text-lg font-bold tracking-[-0.02em] text-ink">Omprengin</span>
        {subtitle ? <span className="block text-xs text-muted">{subtitle}</span> : null}
      </span>
    </div>
  );
}
