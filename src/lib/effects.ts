// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import confetti from "canvas-confetti";

export let lastConfettiAt = 0;

export function celebrateWithHearts(t14 = "hearts") {
  const e = Date.now();
  if (!(e - lastConfettiAt < 1500)) {
    lastConfettiAt = e;
    try {
      confetti(
        t14 === "hearts"
          ? {
              particleCount: 35,
              spread: 60,
              origin: { y: 0.6 },
              colors: ["#f43f5e", "#ec4899", "#fda4af", "#ffedd5"],
              scalar: 1.1,
              ticks: 200,
            }
          : t14 === "flowers"
            ? {
                particleCount: 35,
                spread: 60,
                origin: { y: 0.6 },
                colors: ["#f472b6", "#bae6fd", "#fde047", "#c084fc"],
                scalar: 1,
                ticks: 200,
              }
            : t14 === "stars"
              ? {
                  particleCount: 35,
                  spread: 60,
                  origin: { y: 0.6 },
                  colors: ["#fbbf24", "#fef08a", "#38bdf8"],
                  scalar: 1.1,
                  ticks: 200,
                }
              : {
                  particleCount: 35,
                  spread: 60,
                  origin: { y: 0.6 },
                  colors: ["#bae6fd", "#7dd3fc", "#f472b6", "#ffd8ed"],
                  ticks: 200,
                },
      );
    } catch (n) {
      console.warn("Celebration effect error:", n);
    }
  }
}
