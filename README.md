# Aria — Asistente Virtual de Voz con IA

Asistente virtual interactivo de voz en español con **avatar fotorrealista generado por IA**, reconocimiento de voz en tiempo real y síntesis de voz natural.

## Características

- **Rig facial local de 9 fotogramas alineados** (`assets/`) del mismo rostro: neutro (`avatar.png`), parpadeo (`avatar_blink.jpg`), cierre labial M/B/P (`avatar_talk_closed.jpg`), habla abierta (`avatar_talk_open.jpg`), vocal amplia A/E (`avatar_talk_wide.jpg`), vocal redondeada O/U (`avatar_talk_o.jpg`), habla sonriendo (`avatar_talk_smile.jpg`), sonrisa cálida (`avatar_smile.jpg`) y mirada lateral pensativa (`avatar_look_side.jpg`).
- **Motor fonético de visemas en español**: convierte cada palabra de la respuesta en una línea de tiempo labial sincronizada con la velocidad de voz y `onboundary`, con **parpadeo doble ocasional**, **parpadeo mientras habla**, **miradas laterales al pensar** y **gestos orgánicos de cabeza**.
- **Video con lip-sync hiperrealista opcional (D-ID)**: en **Configuración** puedes pegar una clave API de D-ID (`localStorage`) para generar video MP4 parlante real. Sin clave, usa automáticamente la animación facial local gratuita.
- **Voz bidireccional en español** (`es-EC` por defecto, con soporte para `es-ES`, `es-MX`, `es-US`):
  - Reconocimiento de voz con **Web Speech API**.
  - Lectura en voz alta con **SpeechSynthesis**, selección de voz y control de velocidad.
- **Visualizador de onda de audio** en tiempo real sobre `canvas`.
- **Modo local inteligente sin claves**: hora y fecha de Ecuador, cálculos matemáticos, temporizadores con aviso por voz, datos curiosos y comandos básicos.
- **Integración opcional con Gemini 2.5 Flash**: desde el botón **Conectar Gemini IA** puedes añadir tu clave API de Google AI Studio (guardada solo en `localStorage` de tu navegador) y probar la conexión en un toque.
- **Historial de conversación** en panel lateral y **modo texto** integrado.
- **Atajos de teclado**: `Espacio` para activar/detener el micrófono y `Esc` para cerrar paneles o silenciar.

## Cómo ejecutarlo localmente

Como el navegador requiere un origen seguro para el micrófono, sírvelo con cualquier servidor local estático:

```bash
python3 -m http.server 8080
```

Luego abre `http://localhost:8080` en **Chrome** o **Edge** (recomendados para Web Speech API).

### Usarla en tu celular con micrófono habilitado (PWA)

Los navegadores móviles (**Chrome en Android** y **Safari en iPhone**) bloquean el micrófono en direcciones `http://192.168.x.x`. Para habilitar el micrófono en tu celular necesitas una URL **HTTPS**:

1. **Publicación HTTPS rápida (recomendado):** sube la app a **GitHub Pages**, **Cloudflare Pages**, **Netlify** o **Google Cloud**.
2. **Túnel HTTPS desde tu computadora:** mientras corres `python3 -m http.server 8080`, abre un túnel HTTPS temporal (por ejemplo `npx cloudflared tunnel --url http://localhost:8080`) y abre el enlace `https://...` en tu celular.
3. **Instalar como app en el celular:** una vez abierta por HTTPS, pulsa **Agregar a pantalla de inicio**. Gracias a `manifest.json` y `sw.js`, los 9 fotogramas y la interfaz quedan guardados localmente en tu teléfono.

## Estructura

```text
asistente-voz-ia/
├── assets/
│   ├── avatar.png             # Rostro base (neutro)
│   ├── avatar_blink.jpg       # Parpadeo natural y doble parpadeo
│   ├── avatar_talk_closed.jpg # Cierre labial (M / B / P / F / V)
│   ├── avatar_talk_open.jpg   # Hablando (E / I / consonantes)
│   ├── avatar_talk_wide.jpg   # Vocal amplia enfática (A)
│   ├── avatar_talk_o.jpg      # Vocal redondeada (O / U)
│   ├── avatar_talk_smile.jpg  # Habla cálida sonriendo
│   ├── avatar_smile.jpg       # Sonrisa amable (escucha / cierre)
│   └── avatar_look_side.jpg   # Mirada pensativa lateral
├── index.html                 # Interfaz principal + etiquetas PWA
├── manifest.json              # Manifiesto instalable en Android/iPhone
├── sw.js                      # Caché local v4 (Service Worker)
├── styles.css                 # Sistema de diseño y animaciones reactivas
├── app.js                     # Voz, motor de visemas en español, gestos, Gemini y D-ID
└── README.md
```
