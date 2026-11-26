---
tags: [portal-sophia, idea]
estado: propuesta
---
↑ [[Hoja de ruta]] · [[Cinnabot]]
# Idea: Cinnabot aprende de Sophia

**Objetivo:** que Cinnabot no se sienta como un bot, sino que sepa qué estudia Sophia, cómo le va, en qué falla y cuáles son sus hábitos, y que razone con eso. Decisión de Ale: **sin página de perfil**. Cinnabot aprende solo, de lo que pasa.

## De dónde aprende
| Fuente | Qué aprende |
|---|---|
| Conversaciones ([[Cinnabot en Discord]], chat del portal, voz) | Temas que pregunta, dudas que repite, cómo le gusta que le expliquen, horarios en que estudia |
| Archivos que sube ([[Archivos]]) | Qué materias y temas está viendo ahora. **Ya existe la ficha** de cada documento, con su materia y sus temas ([[Biblioteca de documentos]]) |
| [[Sección Preguntas]] y quiz | Aciertos y errores por tema, qué le cuesta y su progreso en el tiempo. **Ya se guarda** (`sophia-preguntas-resultados-v1`, con `estadoPorTema()`) |
| Horario y calculadora | Pruebas que vienen y notas que necesita |
| Cuadernos y apuntes | Qué anotó, y qué temas tienen apuntes y cuáles no |

## Cómo se guarda
- **Memoria de Cinnabot** en Firestore (`sophia-cinnabot-memoria-v1` o similar):
  - **Hechos estables**: materias, semestre, preferencias al explicar.
  - **Estado por tema**: dominio estimado, últimos errores y última vez repasado.
  - **Observaciones recientes**: con fecha; se resumen y se olvidan con el tiempo.
- Una tarea programada resume las conversaciones y resultados nuevos cada noche, para no gastar IA en cada mensaje.
- Solo se guarda lo que sirve para estudiar. Nada de temas personales sensibles.

## Cómo la usa
- Antes de responder, arma el contexto: memoria + fragmentos relevantes de sus apuntes + historial reciente.
- Las preguntas difíciles van a un modelo que razona más; las simples, a uno rápido. Ver [[Cerebro de Cinnabot (IA)]].
- Es proactivo, pero con medida: «la prueba de farmaco es el jueves y en antibióticos vas al 55 %, ¿repasamos 10 preguntas?».

## Transparencia
Sophia debería saber que Cinnabot aprende de lo que le escribe. Si en algún momento pregunta «¿qué sabes de mí?», Cinnabot se lo dice, y olvida lo que ella le pida olvidar.
