---
tags: [portal-sophia, extras]
---
↑ [[Extras para Sophia]]
# Pomodoro

### Pomodoro Clínico
- Fases: **Foco 25 min**, **Descanso corto 5 min** y **Descanso largo 15 min**, este último **cada 4 focos**.
- Funciona con marcas de tiempo, así que no se desfasa en segundo plano y sobrevive a recargas (`sophia_pomodoro_v2`).
- Elegir la materia, ±1 minuto, reiniciar, saltar fase y contador de pomodoros completados.
- Suena una alarma al terminar.
- Disponible en el Hub, en el mini Pomodoro de la barra superior y en el modal grande "Pomodoro Clínico 🌸".

En la v2 se arregló que contara por segundos sueltos (se atrasaba en segundo plano, se perdía al recargar y empezaba con «3 completados» inventados). Ver [[Registro detallado v2 (CAMBIOS)]].

## Código
`PomodoroMini.tsx`, `PomodoroModal.tsx`, `src/context/AppContext.tsx`, `src/lib/audio.ts`.

## Idea
Que avise aunque la app esté cerrada: [[Ideas sueltas]].
