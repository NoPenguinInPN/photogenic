import type { ReactNode } from 'react';
import { money, secs } from '../lib/format';
import type { CallMeta } from '../types';

interface Props {
  title: string;
  source: string;
  meta?: CallMeta;
  discarded?: number;
  children: ReactNode;
}

export function AiBlock({ title, source, meta, discarded = 0, children }: Props) {
  return (
    <section className="card" aria-label={title}>
      <header className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-ai px-2 py-0.5 font-semibold text-ai-ink">AI-generated</span>
        <span className="font-semibold text-ink">{title}</span>
        <span className="text-muted">From: {source}</span>
      </header>
      <div>{children}</div>
      {discarded > 0 && (
        <p className="mt-3 text-xs text-muted">Some details the AI returned didn't make sense and were adjusted or discarded ({discarded}).</p>
      )}
      <footer className="mt-3 flex flex-wrap justify-between gap-2 border-t border-line pt-2 text-xs text-muted">
        <span>Written by AI{meta ? ` (${meta.model})` : ''}. It can be wrong.</span>
        {meta && <span className="tabular-nums">{secs(meta.ms)} · {money(meta.cost)}</span>}
      </footer>
    </section>
  );
}
