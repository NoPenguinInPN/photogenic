import { navigate } from '../lib/router';

export function BackButton({ to, label = 'Back' }: { to: string; label?: string }) {
  return (
    <button type="button" className="text-sm font-semibold text-accent-ink" onClick={() => navigate(to)}>
      <span aria-hidden="true">←</span> {label}
    </button>
  );
}
