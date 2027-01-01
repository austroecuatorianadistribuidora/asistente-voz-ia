# Aria — Asistente Virtual de Voz con IA

Asistente virtual interactivo de voz en español con **avatar fotorrealista generado por IA**, reconocimiento de voz en tiempo real y síntesis de voz natural.

## Características

- **Avatar animado personalizado** (`assets/`) con **5 fotogramas alineados** del mismo rostro: neutro (`avatar.png`), parpadeo (`avatar_blink.jpg`), habla abierta (`avatar_talk_open.jpg`), vocal redondeada (`avatar_talk_o.jpg`) y sonrisa (`avatar_smile.jpg`).
- **Movimiento de labios y gestos en tiempo real**: sincronización labial con `speechSynthesis` (`onboundary` + cadencia silábica), parpadeo natural aleatorio, sonrisas al escuchar/terminar y micro-movimientos de cabeza al hablar.
- **Video con lip-sync hiperrealista opcional (D-ID)**: en **Configuración** puedes pegar una clave API de D-ID (`localStorage`) para generar video MP4 parlante real. Sin clave, usa automáticamente la animación facial local gratuita.
- **Voz bidireccional en español** (`es-EC` por defecto, con soporte para `es-ES`, `es-MX`, `es-US`):
  - Reconocimiento de voz con **Web Speech API**.
  - Lectura en voz alta con **SpeechSynthesis**, selección de voz y control de velocidad.
- **Visualizador de onda de audio** en tiempo real sobre `canvas`.
- **Modo local inteligente sin claves**: hora y fecha de Ecuador, cálculos matemáticos, temporizadores con aviso por voz, datos curiosos y comandos básicos.
- **Integración opcional con Gemini**: desde el panel de Configuración puedes añadir tu clave API de Gemini (guardada solo en `localStorage` de tu navegador) para habilitar conversación abierta con IA generativa.
- **Historial de conversación** en panel lateral y **modo texto** integrado.
- **Atajos de teclado**: `Espacio` para activar/detener el micrófono y `Esc` para cerrar paneles o silenciar.

## Cómo ejecutarlo localmente

Como el navegador requiere un origen seguro para el micrófono, sírvelo con cualquier servidor local estático:

```bash
python3 -m http.server 8080
```

Luego abre `http://localhost:8080` en **Chrome** o **Edge** (recomendados para Web Speech API).

## Estructura

```text
asistente-voz-ia/
├── assets/
│   ├── avatar.png          # Rostro base (neutro)
│   ├── avatar_blink.jpg    # Parpadeo natural
│   ├── avatar_talk_open.jpg# Hablando (boca abierta / A-E-I)
│   ├── avatar_talk_o.jpg   # Hablando (vocal O-U)
│   └── avatar_smile.jpg    # Sonrisa cálida
├── index.html              # Interfaz principal
├── styles.css              # Sistema de diseño y animaciones reactivas
├── app.js                  # Voz, lip-sync, gestos, visualizador, Gemini y D-ID opcional
└── README.md
```
