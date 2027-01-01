# Aria — Asistente Virtual de Voz con IA

Asistente virtual interactivo de voz en español con **avatar fotorrealista generado por IA**, reconocimiento de voz en tiempo real y síntesis de voz natural.

## Características

- **Avatar personalizado** (`assets/avatar.png`) con anillos reactivos al nivel real del micrófono y estados visuales claros (*escuchando*, *pensando*, *hablando*).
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
│   └── avatar.png      # Rostro/avatar de Aria
├── index.html          # Interfaz principal
├── styles.css          # Sistema de diseño y animaciones reactivas
├── app.js              # Voz, visualizador, modo local y conexión opcional con Gemini
└── README.md
```
