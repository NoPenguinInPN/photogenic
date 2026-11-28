import { useEffect } from 'react';
import { redirect } from '../lib/router';

export function Redirect({ to }: { to: string }) {
  useEffect(() => {
    redirect(to);
  }, [to]);
  return null;
}
