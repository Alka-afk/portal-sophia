---
tags: [portal-sophia, portal]
---
↑ [[Portal]]
# Perfil de Sophia y ajustes de IA

### 👤 Mi Perfil (`MiPerfil.tsx`)
- Foto de perfil a elegir entre `cinna.gif`, `cinna2.gif` o una URL.
- Nombre, nivel (por ejemplo "Estudiante MS2"), semestre, hospital / sede, biografía, email y teléfono / WhatsApp.
- **Contacto profesional** y **Descargar CV Médico**.
- **Mis valores y principios:** tarjetas con título, descripción, ícono y color (por defecto Empatía, Ética, Excelencia).
- **Trayectoria académica y clínica:** línea de tiempo con cargo, período, institución, descripción y estilo (por defecto MS2 Ciclo Básico-Clínico y MS1 Ciencias Biomédicas).
- Modo **"Personalizar secciones"** para agregar, editar o eliminar valores y etapas.
- **Ajustes de IA** (`AiSettingsCard.tsx`):
  - Claves de Groq (recomendada), Gemini y OpenRouter, que se guardan solo en ese navegador.
  - "Guardar y probar" verifica cada clave e indica si el servidor del portal está conectado o si funciona en modo navegador.
- **Compartir mi actividad con Ale** (`PresenceCard.tsx`): interruptor (ver [[Panel de Ale y actividad compartida]]).

> [!note] Perfil por defecto
> Sophia Ruiz · "Semestre 4 / Pre-Clínico Pediátrico" · Facultad de Medicina, Universidad Nacional · Hospital Infantil Universitario.


Relacionado: [[Cerebro de Cinnabot (IA)]] (para qué sirve cada clave) y [[Panel de Ale y actividad compartida]] (el interruptor de actividad).
