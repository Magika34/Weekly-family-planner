import type { AlarmSound } from "./planner-types";

let audioContext: AudioContext | null = null;

async function getContext() {
  if (!audioContext) {
    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioContext = new AudioContextClass();
  }
  await audioContext.resume();
  return audioContext;
}

export async function playAlarmMelody(sound: AlarmSound = "classic-bell") {
  const context = await getContext();
  if (!context) return;

  const patterns: Record<AlarmSound, number[]> = {
    "classic-bell": [659.25, 659.25, 783.99, 659.25],
    "gentle-chime": [523.25, 659.25, 783.99],
    "digital-beep": [880, 880, 880],
    "morning-harp": [392, 493.88, 587.33, 783.99],
  };
  const durations: Record<AlarmSound, number> = {
    "classic-bell": 0.28,
    "gentle-chime": 0.38,
    "digital-beep": 0.12,
    "morning-harp": 0.42,
  };

  patterns[sound].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + index * (durations[sound] + 0.08);
    oscillator.type = sound === "digital-beep" ? "square" : "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(sound === "gentle-chime" ? 0.09 : 0.14, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durations[sound]);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + durations[sound] + 0.02);
  });
}
