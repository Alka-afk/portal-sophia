// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */

export function playAlarmSound() {
  try {
    const t14 = window.AudioContext || window.webkitAudioContext;
    if (!t14) return;
    const e = new t14(),
      n = [
        { freq: 523.25, time: 0, dur: 0.5 },
        { freq: 659.25, time: 0.16, dur: 0.5 },
        { freq: 783.99, time: 0.32, dur: 0.5 },
        { freq: 1046.5, time: 0.48, dur: 0.8 },
        { freq: 783.99, time: 1.1, dur: 0.5 },
        { freq: 1046.5, time: 1.26, dur: 0.5 },
        { freq: 1318.51, time: 1.42, dur: 0.9 },
      ],
      r = e.currentTime + 0.05;
    n.forEach(({ freq, time, dur }) => {
      const o = e.createOscillator(),
        l = e.createGain();
      ((o.type = "sine"),
        o.frequency.setValueAtTime(freq, r + time),
        l.gain.setValueAtTime(0, r + time),
        l.gain.linearRampToValueAtTime(0.35, r + time + 0.02),
        l.gain.exponentialRampToValueAtTime(1e-4, r + time + dur),
        o.connect(l),
        l.connect(e.destination),
        o.start(r + time),
        o.stop(r + time + dur + 0.05));
    });
  } catch (t14) {
    console.warn("No se pudo reproducir sonido de alarma Pomodoro:", t14);
  }
}
