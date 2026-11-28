import type { ReactNode } from 'react';

interface Props {
  title?: string;
  message: string;
  raw?: string;
  onRetry?: () => void;
  children?: ReactNode;
}

export function ErrorPanel({ title = 'Something went wrong', message, raw, onRetry, children }: Props) {
  return (
    <div role="alert" className="rounded-2xl border border-danger/40 bg-danger-soft p-4 text-sm">
      <p className="font-semibold text-danger">{title}</p>
      <p className="mt-1">{message}</p>
      {raw && (
        <details className="mt-2">
          <summary className="cursor-pointer text-muted">Show the AI's raw answer</summary>
          <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-xs">{raw}</pre>
        </details>
      )}
      {(onRetry || children) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {onRetry && <button type="button" className="btn-secondary" onClick={onRetry}>Retry</button>}
          {children}
        </div>
      )}
    </div>
  );
}
