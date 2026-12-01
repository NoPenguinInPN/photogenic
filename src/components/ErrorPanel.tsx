import type { ReactNode } from 'react';
import { openSettings } from '../lib/events';
import type { ApiErrorKind } from '../lib/openrouter';

interface Props {
  title?: string;
  message: string;
  raw?: string;
  kind?: ApiErrorKind;
  onRetry?: () => void;
  children?: ReactNode;
}

export function ErrorPanel({ title = 'Something went wrong', message, raw, kind, onRetry, children }: Props) {
  const needsKey = kind === 'auth' || kind === 'nokey';
  const canOpenSettings = needsKey || kind === 'model';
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
      {(onRetry || children || canOpenSettings) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {onRetry && <button type="button" className="btn-secondary" onClick={onRetry}>Retry</button>}
          {canOpenSettings && <button type="button" className="btn-secondary" onClick={openSettings}>Open settings</button>}
          {children}
        </div>
      )}
    </div>
  );
}
