export const OPEN_SETTINGS_EVENT = 'photogenic:open-settings';

export function openSettings(): void {
  window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT));
}
