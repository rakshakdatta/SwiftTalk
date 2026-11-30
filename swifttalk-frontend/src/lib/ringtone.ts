import { readPreference } from './prefs';

export function startRingtone(incoming: boolean) {
  if (!readPreference('sounds')) return () => {};
  let context: AudioContext;
  try {
    context = new AudioContext();
  } catch {
    return () => {};
  }

  const beep = (delay: number, length: number) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = incoming ? 660 : 440;
    gain.gain.value = incoming ? 0.12 : 0.05;
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(context.currentTime + delay);
    oscillator.stop(context.currentTime + delay + length);
  };
  const ring = () => {
    void context.resume();
    if (incoming) {
      beep(0, 0.35);
      beep(0.5, 0.35);
      navigator.vibrate?.([350, 150, 350]);
    } else {
      beep(0, 1.2);
    }
  };

  ring();
  const timer = window.setInterval(ring, incoming ? 2000 : 3500);
  return () => {
    window.clearInterval(timer);
    navigator.vibrate?.(0);
    void context.close();
  };
}
