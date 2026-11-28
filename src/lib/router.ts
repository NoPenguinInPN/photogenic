import { useEffect, useState } from 'react';

export function parseHash(hash: string): { path: string; segments: string[] } {
  const path = hash.replace(/^#/, '') || '/';
  return { path, segments: path.split('/').filter(Boolean) };
}

export function navigate(path: string): void {
  window.location.hash = path;
}

export function redirect(path: string): void {
  window.location.replace('#' + path);
}

export function useHashRoute() {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
