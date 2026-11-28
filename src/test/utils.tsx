import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { initialState, SessionProvider, useSession, type SessionState } from '../state/session';

export function renderWithSession(ui: ReactElement, initial: SessionState = initialState) {
  const latest = { current: initial };
  function Probe() {
    latest.current = useSession().state;
    return null;
  }
  const result = render(
    <SessionProvider initial={initial}>
      <Probe />
      {ui}
    </SessionProvider>,
  );
  return { ...result, state: () => latest.current };
}
