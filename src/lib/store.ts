import { del, get, set } from 'idb-keyval';

const SESSION_KEY = 'photogenic.session.v1';

export async function loadSession<T>(): Promise<T | null> {
  try {
    return ((await get(SESSION_KEY)) as T | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function saveSession<T>(state: T): Promise<boolean> {
  try {
    await set(SESSION_KEY, state);
    return true;
  } catch {
    return false;
  }
}

export async function clearSession(): Promise<void> {
  try {
    await del(SESSION_KEY);
  } catch {
    // ignore
  }
}
