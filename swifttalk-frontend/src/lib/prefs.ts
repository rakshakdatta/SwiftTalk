export type Preference = 'sounds' | 'enterToSend';

export function readPreference(name: Preference) {
  return typeof window === 'undefined' || localStorage.getItem(`pref-${name}`) !== 'off';
}

export function writePreference(name: Preference, enabled: boolean) {
  localStorage.setItem(`pref-${name}`, enabled ? 'on' : 'off');
}
