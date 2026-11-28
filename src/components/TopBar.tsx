import { CostBadge } from './CostBadge';

export function TopBar({ onSettings }: { onSettings: () => void }) {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
        <a href="#/" className="text-lg font-bold tracking-tight">PhotoGENic</a>
        <div className="flex items-center gap-2">
          <CostBadge />
          <button type="button" aria-label="Settings" onClick={onSettings} className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" />
              <circle cx="16" cy="6" r="2" />
              <circle cx="10" cy="12" r="2" />
              <circle cx="18" cy="18" r="2" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
