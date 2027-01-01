(() => {
  'use strict';

  const STORAGE_KEYS = {
    settings: 'aria_voice_settings_v1',
    history: 'aria_voice_history_v1',
  };

  const DEFAULT_SETTINGS = {
    lang: 'es-EC',
    voiceURI: '',
    rate: 1.0,
    muted: false,
    apiKey: '',
    persona: 'Eres Aria, una asistente virtual de voz amable, clara y concisa. Responde siempre en español natural y en frases cortas fáciles de escuchar.',
  };

  const STATE_COPY = {
    idle: {
      title: '¿En qué puedo ayudarte?',
      subtitle: 'Presiona el micrófono o la barra espaciadora para hablar.',
    },
    listening: {
      title: 'Te escucho...',
      subtitle: 'Habla con naturalidad. Toca de nuevo para terminar.',
    },
    thinking: {
      title: 'Pensando...',
      subtitle: 'Preparando una respuesta clara para ti.',
    },
    speaking: {
      title: 'Aria está hablando',
      subtitle: 'Puedes detener la voz o hacer otra pregunta cuando quieras.',
    },
  };

  // Referencias del DOM
  const dom = {
    body: document.body,
    modeBadge: document.getElementById('modeBadge'),
    statusTitle: document.getElementById('statusTitle'),
    statusSubtitle: document.getElementById('statusSubtitle'),
    captionBox: document.getElementById('captionBox'),
    captionLabel: document.getElementById('captionLabel'),
    captionText: document.getElementById('captionText'),
    inlineAlert: document.getElementById('inlineAlert'),
    waveformCanvas: document.getElementById('waveformCanvas'),
    avatarMicTrigger: document.getElementById('avatarMicTrigger'),
    avatarMotionLayer: document.getElementById('avatarMotionLayer'),
    avatarFrameLayers: Array.from(document.querySelectorAll('.avatar-frame-layer')),
    avatarVideo: document.getElementById('avatarVideo'),
    micBtn: document.getElementById('micBtn'),
    muteBtn: document.getElementById('muteBtn'),
    muteIconOn: document.getElementById('muteIconOn'),
    muteIconOff: document.getElementById('muteIconOff'),
    stopSpeakBtn: document.getElementById('stopSpeakBtn'),
    textForm: document.getElementById('textForm'),
    textInput: document.getElementById('textInput'),
    quickPrompts: document.getElementById('quickPrompts'),
    toggleTranscriptBtn: document.getElementById('toggleTranscriptBtn'),
    closeTranscriptBtn: document.getElementById('closeTranscriptBtn'),
    transcriptPanel: document.getElementById('transcriptPanel'),
    transcriptList: document.getElementById('transcriptList'),
    transcriptEmpty: document.getElementById('transcriptEmpty'),
    clearHistoryBtn: document.getElementById('clearHistoryBtn'),
    openSettingsBtn: document.getElementById('openSettingsBtn'),
    closeSettingsBtn: document.getElementById('closeSettingsBtn'),
    settingsBackdrop: document.getElementById('settingsBackdrop'),
    voiceSelect: document.getElementById('voiceSelect'),
    rateRange: document.getElementById('rateRange'),
    rateValue: document.getElementById('rateValue'),
    langSelect: document.getElementById('langSelect'),
    apiKeyInput: document.getElementById('apiKeyInput'),
    testGeminiBtn: document.getElementById('testGeminiBtn'),
    geminiTestStatus: document.getElementById('geminiTestStatus'),
    personaInput: document.getElementById('personaInput'),
    didApiKeyInput: document.getElementById('didApiKeyInput'),
    saveSettingsBtn: document.getElementById('saveSettingsBtn'),
  };

  // Estado de aplicación
  let settings = loadSettings();
  let history = loadHistory();
  let currentState = 'idle';
  let recognition = null;
  let isRecognizing = false;
  let finalTranscript = '';
  let voices = [];

  // Audio / visualizador
  let audioCtx = null;
  let analyser = null;
  let micStream = null;
  let audioData = null;
  let rafId = null;
  let animPhase = 0;

  // Animación facial (parpadeo + lip-sync + gestos)
  let currentFrame = 'idle';
  let blinkTimer = null;
  let lipSyncTimer = null;
  let smileTimeout = null;
  let idleSmileTimer = null;
  let speakFallbackTimer = null;
  let lastBoundaryAt = 0;

  // Datos curiosos locales
  const FUN_FACTS = [
    'Ecuador lleva su nombre por la línea ecuatorial que atraviesa el país, y en la provincia de Pichincha puedes pararte con un pie en cada hemisferio.',
    'La voz humana produce vibraciones entre unos 85 y 255 hercios al hablar normalmente, y el oído humano es especialmente sensible a esas frecuencias.',
    'Los pulpos tienen tres corazones y nueve cerebros: uno central y uno pequeño en cada brazo para controlar sus movimientos de forma independiente.',
    'Las islas Galápagos albergan especies únicas en el mundo y fueron clave para que Charles Darwin desarrollara su teoría de la evolución.',
    'Un día en Venus dura más que un año en Venus: tarda más en girar sobre su propio eje que en dar una vuelta completa alrededor del Sol.',
  ];

  // Inicialización
  init();

  function init() {
    preloadAvatarFrames();
    applySettingsUI();
    renderHistory();
    bindEvents();
    initVoices();
    startVisualizerLoop();
    scheduleNextBlink();
    scheduleIdleSmile();
    registerServiceWorker();
  }

  function preloadAvatarFrames() {
    dom.avatarFrameLayers.forEach((img) => {
      const preload = new Image();
      preload.src = img.getAttribute('src');
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && window.isSecureContext) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.settings) || '{}');
      return { ...DEFAULT_SETTINGS, ...saved };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    applySettingsUI();
  }

  function loadHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.history) || '[]');
      return Array.isArray(saved) ? saved.slice(-40) : [];
    } catch {
      return [];
    }
  }

  function saveHistory() {
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history.slice(-40)));
  }

  function applySettingsUI() {
    dom.rateRange.value = String(settings.rate);
    dom.rateValue.textContent = `${Number(settings.rate).toFixed(2).replace(/\.00$/, '.0')}×`;
    dom.langSelect.value = settings.lang;
    dom.apiKeyInput.value = settings.apiKey || '';
    dom.personaInput.value = settings.persona || DEFAULT_SETTINGS.persona;
    if (dom.didApiKeyInput) {
      dom.didApiKeyInput.value = settings.didApiKey || '';
    }

    dom.muteBtn.setAttribute('aria-pressed', String(settings.muted));
    dom.muteIconOn.hidden = settings.muted;
    dom.muteIconOff.hidden = !settings.muted;

    const hasApiKey = Boolean(settings.apiKey && settings.apiKey.trim());
    const hasDidKey = Boolean(settings.didApiKey && settings.didApiKey.trim());
    if (hasApiKey && hasDidKey) {
      dom.modeBadge.textContent = 'Gemini + D-ID';
    } else if (hasApiKey) {
      dom.modeBadge.textContent = 'Gemini IA activo';
    } else if (hasDidKey) {
      dom.modeBadge.textContent = 'D-ID video activo';
    } else {
      dom.modeBadge.textContent = 'Conectar Gemini IA';
    }
    dom.modeBadge.classList.toggle('is-ai', hasApiKey || hasDidKey);
  }

  function setState(nextState, customSubtitle) {
    currentState = nextState;
    dom.body.dataset.state = nextState;
    const copy = STATE_COPY[nextState] || STATE_COPY.idle;
    dom.statusTitle.textContent = copy.title;
    dom.statusSubtitle.textContent = customSubtitle || copy.subtitle;
    dom.stopSpeakBtn.disabled = nextState !== 'speaking';
    dom.micBtn.setAttribute(
      'aria-label',
      nextState === 'listening' ? 'Detener escucha' : 'Activar micrófono'
    );

    if (nextState !== 'speaking' && dom.avatarMotionLayer) {
      dom.avatarMotionLayer.style.transform = '';
    }
    if (nextState === 'listening') {
      setAvatarFrame('smile');
    } else if (nextState === 'thinking') {
      stopLipSync();
      setAvatarFrame('look_side');
    } else if (nextState === 'idle') {
      stopLipSync();
      if (!smileTimeout && currentFrame !== 'blink') {
        setAvatarFrame('idle');
      }
    }
  }

  function showCaption(label, text) {
    dom.captionLabel.textContent = label;
    dom.captionText.textContent = text;
    dom.captionBox.hidden = !text;
  }

  function showAlert(message) {
    dom.inlineAlert.textContent = message;
    dom.inlineAlert.hidden = !message;
  }

  function clearAlert() {
    showAlert('');
  }

  function bindEvents() {
    dom.micBtn.addEventListener('click', toggleListening);
    dom.avatarMicTrigger.addEventListener('click', toggleListening);
    dom.stopSpeakBtn.addEventListener('click', stopSpeaking);

    dom.muteBtn.addEventListener('click', () => {
      settings.muted = !settings.muted;
      if (settings.muted) stopSpeaking();
      saveSettings();
    });

    dom.textForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = dom.textInput.value.trim();
      if (!text) return;
      dom.textInput.value = '';
      clearAlert();
      stopListening();
      handleUserMessage(text);
    });

    dom.quickPrompts.addEventListener('click', (e) => {
      const demoBtn = e.target.closest('[data-demo]');
      if (demoBtn) {
        clearAlert();
        stopListening();
        const demoText = 'Hola, soy Aria. Ahora puedo parpadear, sonreír, mover los labios y gesticular mientras te hablo. ¿Qué te gustaría preguntarme hoy?';
        addMessage('assistant', demoText);
        showCaption('Aria', demoText);
        speakText(demoText);
        return;
      }
      const btn = e.target.closest('[data-prompt]');
      if (!btn) return;
      clearAlert();
      stopListening();
      handleUserMessage(btn.dataset.prompt);
    });

    dom.modeBadge.addEventListener('click', () => {
      applySettingsUI();
      populateVoiceSelect();
      if (dom.geminiTestStatus) {
        dom.geminiTestStatus.textContent = '';
        dom.geminiTestStatus.className = 'gemini-status';
      }
      dom.settingsBackdrop.hidden = false;
      window.setTimeout(() => dom.apiKeyInput && dom.apiKeyInput.focus(), 60);
    });

    if (dom.testGeminiBtn) {
      dom.testGeminiBtn.addEventListener('click', testGeminiConnection);
    }

    dom.toggleTranscriptBtn.addEventListener('click', () => {
      const open = dom.transcriptPanel.hidden;
      dom.transcriptPanel.hidden = !open;
      dom.toggleTranscriptBtn.setAttribute('aria-expanded', String(open));
    });

    dom.closeTranscriptBtn.addEventListener('click', () => {
      dom.transcriptPanel.hidden = true;
      dom.toggleTranscriptBtn.setAttribute('aria-expanded', 'false');
    });

    dom.clearHistoryBtn.addEventListener('click', () => {
      history = [];
      saveHistory();
      renderHistory();
      showCaption('', '');
    });

    dom.openSettingsBtn.addEventListener('click', () => {
      applySettingsUI();
      populateVoiceSelect();
      if (dom.geminiTestStatus) {
        dom.geminiTestStatus.textContent = '';
        dom.geminiTestStatus.className = 'gemini-status';
      }
      dom.settingsBackdrop.hidden = false;
    });

    dom.closeSettingsBtn.addEventListener('click', () => {
      dom.settingsBackdrop.hidden = true;
    });

    dom.settingsBackdrop.addEventListener('click', (e) => {
      if (e.target === dom.settingsBackdrop) {
        dom.settingsBackdrop.hidden = true;
      }
    });

    dom.rateRange.addEventListener('input', () => {
      dom.rateValue.textContent = `${Number(dom.rateRange.value).toFixed(2).replace(/\.00$/, '.0')}×`;
    });

    dom.saveSettingsBtn.addEventListener('click', () => {
      settings.voiceURI = dom.voiceSelect.value;
      settings.rate = Number(dom.rateRange.value) || 1.0;
      settings.lang = dom.langSelect.value;
      settings.apiKey = dom.apiKeyInput.value.trim();
      settings.didApiKey = dom.didApiKeyInput ? dom.didApiKeyInput.value.trim() : '';
      settings.persona = dom.personaInput.value.trim() || DEFAULT_SETTINGS.persona;
      saveSettings();
      dom.settingsBackdrop.hidden = true;
    });

    // Atajo de teclado: Barra espaciadora para hablar cuando no se está escribiendo
    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        if (!dom.settingsBackdrop.hidden) {
          dom.settingsBackdrop.hidden = true;
        } else if (!dom.transcriptPanel.hidden) {
          dom.transcriptPanel.hidden = true;
          dom.toggleTranscriptBtn.setAttribute('aria-expanded', 'false');
        } else {
          stopListening();
          stopSpeaking();
        }
        return;
      }

      if (e.code === 'Space' && !isTyping && dom.settingsBackdrop.hidden) {
        e.preventDefault();
        toggleListening();
      }
    });
  }

  // Gestión de voces (SpeechSynthesis)
  function initVoices() {
    if (!('speechSynthesis' in window)) return;
    const load = () => {
      voices = window.speechSynthesis.getVoices();
      populateVoiceSelect();
    };
    load();
    window.speechSynthesis.onvoiceschanged = load;
  }

  function getSpanishVoices() {
    const es = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('es'));
    return es.length > 0 ? es : voices;
  }

  function populateVoiceSelect() {
    const list = getSpanishVoices();
    dom.voiceSelect.innerHTML = '';

    if (list.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'Voz predeterminada del sistema';
      dom.voiceSelect.appendChild(opt);
      return;
    }

    list.forEach((voice) => {
      const opt = document.createElement('option');
      opt.value = voice.voiceURI;
      opt.textContent = `${voice.name} (${voice.lang})`;
      if (voice.voiceURI === settings.voiceURI) {
        opt.selected = true;
      }
      dom.voiceSelect.appendChild(opt);
    });
  }

  function pickBestVoice() {
    const list = getSpanishVoices();
    if (settings.voiceURI) {
      const exact = list.find((v) => v.voiceURI === settings.voiceURI);
      if (exact) return exact;
    }
    const preferredOrder = ['es-ec', 'es-mx', 'es-us', 'es-co', 'es-es'];
    for (const lang of preferredOrder) {
      const found = list.find((v) => v.lang && v.lang.toLowerCase().startsWith(lang));
      if (found) return found;
    }
    return list[0] || null;
  }

  // Motor facial de 9 fotogramas:
  // idle, blink, talk_closed (M/B/P), talk_open (I/general), talk_wide (A/E),
  // talk_o (O/U), talk_smile (habla cálida), smile (sonrisa), look_side (pensando)
  function setAvatarFrame(name) {
    if (!dom.avatarFrameLayers || dom.avatarFrameLayers.length === 0) return;
    currentFrame = name;
    dom.avatarFrameLayers.forEach((img) => {
      img.classList.toggle('is-active', img.dataset.frame === name);
    });
  }

  function runBlink(restoreFrame, isDouble = false) {
    setAvatarFrame('blink');
    window.setTimeout(() => {
      if (currentState !== 'speaking') {
        setAvatarFrame(restoreFrame);
      } else {
        setAvatarFrame('talk_closed');
      }
      if (isDouble) {
        window.setTimeout(() => {
          setAvatarFrame('blink');
          window.setTimeout(() => {
            setAvatarFrame(currentState === 'speaking' ? 'talk_open' : restoreFrame);
          }, 95);
        }, 125);
      }
    }, 115);
  }

  function scheduleNextBlink() {
    window.clearTimeout(blinkTimer);
    const isSpeakingNow = currentState === 'speaking';
    const delayMs = isSpeakingNow ? 2800 + Math.random() * 2400 : 2200 + Math.random() * 2100;
    blinkTimer = window.setTimeout(() => {
      if (dom.avatarVideo && dom.avatarVideo.hidden) {
        const doubleBlink = !isSpeakingNow && Math.random() < 0.22;
        const restore =
          currentState === 'listening'
            ? 'smile'
            : currentState === 'thinking'
              ? 'look_side'
              : currentFrame === 'blink'
                ? 'idle'
                : currentFrame;
        runBlink(restore, doubleBlink);
      }
      scheduleNextBlink();
    }, delayMs);
  }

  function scheduleIdleSmile() {
    window.clearTimeout(idleSmileTimer);
    const delayMs = 6800 + Math.random() * 5200;
    idleSmileTimer = window.setTimeout(() => {
      if (currentState === 'idle' && dom.avatarVideo && dom.avatarVideo.hidden) {
        if (Math.random() < 0.65) {
          showBriefSmile(2100);
        } else {
          // Breve mirada pensativa lateral y regreso natural al usuario
          setAvatarFrame('look_side');
          window.setTimeout(() => {
            if (currentState === 'idle') setAvatarFrame('idle');
          }, 1250);
        }
      }
      scheduleIdleSmile();
    }, delayMs);
  }

  function isWarmWord(word) {
    return /^(hola|gracias|claro|listo|lista|perfecto|gusto|alegra|bien|genial|excelente|encanta|sonreir|sonreír|amable|feliz|sí|si\b)/i.test(
      (word || '').replace(/[¿¡!?.,;:]/g, '')
    );
  }

  function buildVisemeTimeline(text, rate = 1) {
    const tokens = [];
    const safeRate = Math.max(0.7, Number(rate) || 1);
    const speed = 1 / safeRate;
    const words = (text || '').split(/(\s+)/);

    let charCursor = 0;
    words.forEach((segment) => {
      if (!segment) return;
      if (/^\s+$/.test(segment)) {
        tokens.push({ frame: 'talk_closed', ms: Math.round(70 * speed), charIndex: charCursor });
        charCursor += segment.length;
        return;
      }

      const warm = isWarmWord(segment) || segment.includes('!');
      const clean = segment.toLowerCase();

      for (let i = 0; i < clean.length; i += 1) {
        const ch = clean[i];
        const idx = charCursor + i;

        if (/[.?!]/.test(ch)) {
          tokens.push({ frame: warm ? 'smile' : 'idle', ms: Math.round(240 * speed), charIndex: idx });
        } else if (/[,;:]/.test(ch)) {
          tokens.push({ frame: 'talk_closed', ms: Math.round(150 * speed), charIndex: idx });
        } else if (/[mbp]/.test(ch)) {
          tokens.push({ frame: 'talk_closed', ms: Math.round(85 * speed), charIndex: idx });
        } else if (/[ouóúw]/.test(ch)) {
          tokens.push({ frame: 'talk_o', ms: Math.round(105 * speed), charIndex: idx });
        } else if (/[aá]/.test(ch)) {
          tokens.push({ frame: warm ? 'talk_smile' : 'talk_wide', ms: Math.round(110 * speed), charIndex: idx });
        } else if (/[eé]/.test(ch)) {
          tokens.push({ frame: warm ? 'talk_smile' : 'talk_open', ms: Math.round(95 * speed), charIndex: idx });
        } else if (/[iíy]/.test(ch)) {
          tokens.push({ frame: warm ? 'talk_smile' : 'talk_open', ms: Math.round(85 * speed), charIndex: idx });
        } else if (/[fv]/.test(ch)) {
          tokens.push({ frame: 'talk_closed', ms: Math.round(75 * speed), charIndex: idx });
        } else if (i % 2 === 0) {
          tokens.push({ frame: warm ? 'talk_smile' : 'talk_open', ms: Math.round(70 * speed), charIndex: idx });
        }
      }

      charCursor += segment.length;
    });

    // Comprimimos visemas repetidos seguidos para evitar rigidez y suavizar co-articulación
    const compact = [];
    tokens.forEach((tok) => {
      const prev = compact[compact.length - 1];
      if (prev && prev.frame === tok.frame && prev.ms + tok.ms <= 260) {
        prev.ms += tok.ms;
      } else {
        compact.push(tok);
      }
    });
    return compact;
  }

  let activeTimeline = [];
  let activeTimelineIdx = 0;

  function pickVisemeForText(fullText, charIndex) {
    const slice = (fullText || '').slice(charIndex, charIndex + 4).toLowerCase();
    if (!slice || /^[\s.,;:!?¿¡]+$/.test(slice[0])) return 'idle';
    if (/[mbpfv]/.test(slice[0])) return 'talk_closed';
    if (/[ouóú]/.test(slice[0])) return 'talk_o';
    if (/[aá]/.test(slice[0])) return 'talk_wide';
    if (/[eéií]/.test(slice[0])) return 'talk_open';
    if (/[ouóú]/.test(slice)) return 'talk_o';
    if (/[aá]/.test(slice)) return 'talk_wide';
    return 'talk_open';
  }

  function stepVisemeTimeline() {
    if (currentState !== 'speaking') {
      stopLipSync();
      return;
    }
    if (activeTimeline.length === 0) return;

    const item = activeTimeline[activeTimelineIdx % activeTimeline.length];
    activeTimelineIdx += 1;

    // Respetamos el parpadeo en curso si coincide un fotograma
    if (currentFrame !== 'blink') {
      setAvatarFrame(item.frame);
    }

    lipSyncTimer = window.setTimeout(stepVisemeTimeline, item.ms);
  }

  function startLipSync(text) {
    stopLipSync();
    lastBoundaryAt = 0;
    activeTimeline = buildVisemeTimeline(text, settings.rate);
    activeTimelineIdx = 0;

    if (activeTimeline.length > 0) {
      stepVisemeTimeline();
    } else {
      setAvatarFrame('talk_open');
    }
  }

  function stopLipSync() {
    if (lipSyncTimer) {
      window.clearTimeout(lipSyncTimer);
      window.clearInterval(lipSyncTimer);
      lipSyncTimer = null;
    }
    if (speakFallbackTimer) {
      window.clearTimeout(speakFallbackTimer);
      speakFallbackTimer = null;
    }
    activeTimeline = [];
    activeTimelineIdx = 0;
  }

  function showBriefSmile(durationMs = 1700) {
    window.clearTimeout(smileTimeout);
    setAvatarFrame('smile');
    smileTimeout = window.setTimeout(() => {
      smileTimeout = null;
      if (currentState === 'idle') setAvatarFrame('idle');
    }, durationMs);
  }

  function estimateSpeechDurationMs(text) {
    const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
    const rate = Math.max(0.7, Number(settings.rate) || 1);
    return Math.min(24000, Math.max(2400, (words * 420) / rate));
  }

  async function speakText(text) {
    // Si hay clave API de D-ID configurada y no está silenciado, intentamos video MP4 real
    if (!settings.muted && settings.didApiKey && settings.didApiKey.trim()) {
      const played = await trySpeakWithDID(text);
      if (played) return;
    }

    // Iniciamos animación labial y gestos de inmediato (evita fallos de onstart en móviles)
    setState('speaking');
    startLipSync(text);

    const finishSpeaking = () => {
      stopLipSync();
      if (currentState === 'speaking') {
        setState('idle');
        showBriefSmile(1700);
      }
    };

    speakFallbackTimer = window.setTimeout(finishSpeaking, estimateSpeechDurationMs(text));

    if (settings.muted || !('speechSynthesis' in window)) {
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const chosenVoice = pickBestVoice();
    if (chosenVoice) {
      utterance.voice = chosenVoice;
      utterance.lang = chosenVoice.lang;
    } else {
      utterance.lang = settings.lang;
    }
    utterance.rate = settings.rate;
    utterance.pitch = 1.02;

    utterance.onboundary = (event) => {
      if (currentState !== 'speaking') return;
      lastBoundaryAt = Date.now();
      const charIdx = event.charIndex || 0;
      if (activeTimeline.length > 0) {
        const matchIdx = activeTimeline.findIndex((t) => t.charIndex >= charIdx);
        if (matchIdx >= 0) {
          activeTimelineIdx = matchIdx;
        }
      }
      if (currentFrame !== 'blink') {
        setAvatarFrame(pickVisemeForText(text, charIdx));
      }
    };

    utterance.onend = () => {
      finishSpeaking();
    };

    utterance.onerror = () => {
      // Mantenemos el temporizador breve solo si no fue cancelado manualmente
    };

    window.speechSynthesis.speak(utterance);
  }

  async function trySpeakWithDID(text) {
    try {
      const authHeader = `Basic ${settings.didApiKey.trim()}`;
      const avatarBlob = await fetch('assets/avatar.png').then((r) => r.blob());
      const formData = new FormData();
      formData.append('image', avatarBlob, 'avatar.png');

      const uploadRes = await fetch('https://api.d-id.com/images', {
        method: 'POST',
        headers: { Authorization: authHeader },
        body: formData,
      });
      if (!uploadRes.ok) throw new Error('Error subiendo imagen a D-ID');
      const uploadData = await uploadRes.json();

      const talkRes = await fetch('https://api.d-id.com/talks', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          source_url: uploadData.url,
          script: {
            type: 'text',
            input: text,
            provider: {
              type: 'microsoft',
              voice_id: 'es-EC-AndreaNeural',
            },
          },
        }),
      });
      if (!talkRes.ok) throw new Error('Error creando video en D-ID');
      const talkData = await talkRes.json();

      for (let i = 0; i < 20; i += 1) {
        await delay(1200);
        const pollRes = await fetch(`https://api.d-id.com/talks/${talkData.id}`, {
          headers: { Authorization: authHeader },
        });
        const pollData = await pollRes.json();
        if (pollData.status === 'done' && pollData.result_url) {
          dom.avatarVideo.src = pollData.result_url;
          dom.avatarVideo.muted = false;
          dom.avatarVideo.hidden = false;
          setState('speaking');
          dom.avatarVideo.onended = () => {
            dom.avatarVideo.hidden = true;
            dom.avatarVideo.src = '';
            setState('idle');
            showBriefSmile(1500);
          };
          await dom.avatarVideo.play();
          return true;
        }
        if (pollData.status === 'error') break;
      }
      throw new Error('Tiempo agotado esperando video D-ID');
    } catch {
      showAlert('No se pudo generar el video en D-ID. Usando animación facial local.');
      dom.avatarVideo.hidden = true;
      return false;
    }
  }

  function stopSpeaking() {
    stopLipSync();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (dom.avatarVideo && !dom.avatarVideo.hidden) {
      dom.avatarVideo.pause();
      dom.avatarVideo.hidden = true;
      dom.avatarVideo.src = '';
    }
    if (currentState === 'speaking') {
      setState('idle');
    }
  }

  // Reconocimiento de voz (SpeechRecognition)
  function toggleListening() {
    if (isRecognizing) {
      stopListening();
    } else {
      startListening();
    }
  }

  function isMobileDevice() {
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  }

  async function startListening() {
    clearAlert();
    stopSpeaking();

    if (!window.isSecureContext) {
      showAlert('El micrófono requiere HTTPS o localhost en el celular. Ábrelo desde una URL https:// (por ejemplo, túnel Cloudflare/ngrok o HTTPS local) y vuelve a intentarlo.');
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showAlert('Este navegador no admite reconocimiento de voz nativo. En Android usa Chrome; en iPhone usa Safari actualizado.');
      return;
    }

    // Desbloqueo suave de síntesis de voz en iOS Safari dentro del gesto del usuario
    if ('speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }

    finalTranscript = '';
    recognition = new SpeechRecognition();
    recognition.lang = settings.lang || 'es-EC';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      isRecognizing = true;
      setState('listening');
      showCaption('Escuchando', 'Di tu pregunta o comando...');
    };

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += piece;
        } else {
          interim += piece;
        }
      }
      const preview = (finalTranscript + ' ' + interim).trim();
      if (preview) showCaption('Tú', preview);
    };

    recognition.onerror = (event) => {
      isRecognizing = false;
      stopMicAnalyser();
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        showAlert('Permiso de micrófono denegado. Actívalo en los permisos del navegador para este sitio.');
      } else if (event.error === 'no-speech') {
        showAlert('No se detectó voz. Intenta acercarte al micrófono y hablar nuevamente.');
      } else if (event.error !== 'aborted') {
        showAlert(`Error de micrófono: ${event.error}. Puedes usar el cuadro de texto.`);
      }
      setState('idle');
    };

    recognition.onend = () => {
      const captured = finalTranscript.trim();
      isRecognizing = false;
      stopMicAnalyser();
      if (captured) {
        handleUserMessage(captured);
      } else if (currentState === 'listening') {
        setState('idle');
      }
    };

    try {
      // En móviles, abrir getUserMedia y SpeechRecognition a la vez bloquea el micrófono.
      if (!isMobileDevice()) {
        await startMicAnalyser();
      }
      recognition.start();
    } catch {
      isRecognizing = false;
      stopMicAnalyser();
      showAlert('No se pudo iniciar el micrófono. Verifica los permisos o usa el campo de texto.');
      setState('idle');
    }
  }

  function stopListening() {
    if (recognition && isRecognizing) {
      recognition.stop();
    }
    stopMicAnalyser();
  }

  // Analizador real de amplitud del micrófono para el visualizador
  async function startMicAnalyser() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioCtx();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      const source = audioCtx.createMediaStreamSource(micStream);
      source.connect(analyser);
      audioData = new Uint8Array(analyser.frequencyBinCount);
    } catch {
      // Si el analizador no está disponible, el visualizador usa onda animada suave
    }
  }

  function stopMicAnalyser() {
    if (micStream) {
      micStream.getTracks().forEach((track) => track.stop());
      micStream = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    analyser = null;
    audioData = null;
  }

  // Visualizador Canvas minimalista
  function startVisualizerLoop() {
    const canvas = dom.waveformCanvas;
    const ctx = canvas.getContext('2d');
    const barCount = 28;

    const draw = () => {
      animPhase += 0.06;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.max(1, Math.round(rect.width * dpr));
        canvas.height = Math.max(1, Math.round(rect.height * dpr));
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      let level = 0;
      if (currentState === 'listening' && analyser && audioData) {
        analyser.getByteFrequencyData(audioData);
        const sum = audioData.reduce((acc, v) => acc + v, 0);
        level = Math.min(1, sum / (audioData.length * 140));
      } else if (currentState === 'listening') {
        level = 0.25 + Math.abs(Math.sin(animPhase * 1.4)) * 0.28;
      } else if (currentState === 'speaking') {
        level = 0.32 + Math.abs(Math.sin(animPhase * 2.1)) * 0.35 + Math.abs(Math.cos(animPhase * 0.9)) * 0.2;
      } else if (currentState === 'thinking') {
        level = 0.16;
      } else {
        level = 0.05;
      }

      document.documentElement.style.setProperty('--audio-level', level.toFixed(3));

      if (currentState === 'speaking' && dom.avatarMotionLayer && dom.avatarVideo && dom.avatarVideo.hidden) {
        const emphasis =
          currentFrame === 'talk_wide'
            ? 1.5
            : currentFrame === 'talk_smile'
              ? 1.25
              : currentFrame === 'talk_o'
                ? 1.15
                : 0.7;
        const tilt =
          Math.sin(animPhase * 0.72) * 1.9 +
          Math.cos(animPhase * 0.37) * 1.0 +
          (currentFrame === 'talk_smile' ? 0.6 : 0);
        const nod =
          Math.sin(animPhase * 1.55) * (1.4 + level * 2.1) - emphasis * 1.1;
        const driftX = Math.sin(animPhase * 0.52) * 1.4;
        const scale = 1.05 + level * 0.02 + (currentFrame === 'talk_wide' ? 0.008 : 0);
        dom.avatarMotionLayer.style.transform = `scale(${scale.toFixed(3)}) translate(${driftX.toFixed(2)}px, ${nod.toFixed(2)}px) rotate(${tilt.toFixed(2)}deg)`;
      }

      const color =
        currentState === 'listening'
          ? 'rgba(62, 168, 155, 0.9)'
          : currentState === 'speaking'
            ? 'rgba(217, 160, 102, 0.92)'
            : currentState === 'thinking'
              ? 'rgba(197, 191, 180, 0.65)'
              : 'rgba(255, 255, 255, 0.18)';

      const gap = w / barCount;
      const barWidth = Math.max(2.5, Math.min(4.5, gap * 0.42));

      for (let i = 0; i < barCount; i += 1) {
        const centerDist = Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
        const envelope = Math.max(0.18, 1 - centerDist * centerDist);

        let barLevel = 0.08;
        if (currentState === 'listening' && audioData) {
          const bin = audioData[i % audioData.length] / 255;
          barLevel = Math.max(0.12, bin * envelope);
        } else if (currentState === 'speaking') {
          barLevel = (0.2 + 0.72 * Math.abs(Math.sin(animPhase * 2.2 + i * 0.45))) * envelope;
        } else if (currentState === 'listening') {
          barLevel = (0.18 + 0.45 * Math.abs(Math.sin(animPhase * 1.8 + i * 0.38))) * envelope;
        } else if (currentState === 'thinking') {
          barLevel = (0.12 + 0.18 * (0.5 + 0.5 * Math.sin(animPhase * 1.5 - i * 0.35))) * envelope;
        } else {
          barLevel = 0.07 + 0.04 * Math.sin(animPhase * 0.7 + i * 0.3);
        }

        const barHeight = Math.max(4, barLevel * (h - 8));
        const x = i * gap + (gap - barWidth) / 2;
        const y = (h - barHeight) / 2;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 4);
        ctx.fill();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    if (rafId) cancelAnimationFrame(rafId);
    rafId = window.requestAnimationFrame(draw);
  }

  // Flujo de conversación
  async function handleUserMessage(text) {
    addMessage('user', text);
    showCaption('Tú', text);
    setState('thinking');

    let reply;
    if (settings.apiKey && settings.apiKey.trim()) {
      try {
        reply = await askGemini(text);
      } catch (err) {
        showAlert('No se pudo conectar con la API de Gemini. Respondiendo en modo local.');
        reply = buildLocalReply(text);
      }
    } else {
      await delay(350);
      reply = buildLocalReply(text);
    }

    addMessage('assistant', reply);
    showCaption('Aria', reply);
    speakText(reply);
  }

  async function callGeminiModel(apiKey, model, payload) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const errData = await res.json();
        if (errData?.error?.message) detail = errData.error.message;
      } catch {
        // Ignoramos si no hay JSON de error
      }
      throw new Error(detail);
    }
    const data = await res.json();
    const candidate = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidate) {
      throw new Error('Respuesta vacía de Gemini');
    }
    return candidate.trim();
  }

  async function askGemini(userText) {
    const apiKey = (settings.apiKey || '').trim();
    // history ya incluye el mensaje del usuario recién agregado; evitamos duplicarlo
    const priorHistory = history.slice(-12, -1);
    const contents = [
      ...priorHistory.map((item) => ({
        role: item.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: item.text }],
      })),
      { role: 'user', parts: [{ text: userText }] },
    ];

    const payload = {
      systemInstruction: {
        parts: [{ text: settings.persona || DEFAULT_SETTINGS.persona }],
      },
      contents,
    };

    try {
      return await callGeminiModel(apiKey, 'gemini-2.5-flash', payload);
    } catch {
      return callGeminiModel(apiKey, 'gemini-2.0-flash', payload);
    }
  }

  async function testGeminiConnection() {
    const key = (dom.apiKeyInput && dom.apiKeyInput.value.trim()) || '';
    if (!dom.geminiTestStatus) return;
    if (!key) {
      dom.geminiTestStatus.textContent = 'Pega tu clave primero.';
      dom.geminiTestStatus.className = 'gemini-status is-err';
      return;
    }

    dom.geminiTestStatus.textContent = 'Probando conexión...';
    dom.geminiTestStatus.className = 'gemini-status';
    dom.testGeminiBtn.disabled = true;

    try {
      const payload = {
        contents: [{ role: 'user', parts: [{ text: 'Di solamente: OK' }] }],
      };
      try {
        await callGeminiModel(key, 'gemini-2.5-flash', payload);
      } catch {
        await callGeminiModel(key, 'gemini-2.0-flash', payload);
      }
      settings.apiKey = key;
      saveSettings();
      dom.geminiTestStatus.textContent = '✓ Conectado y guardado';
      dom.geminiTestStatus.className = 'gemini-status is-ok';
    } catch (err) {
      dom.geminiTestStatus.textContent = `Error: ${err.message}`;
      dom.geminiTestStatus.className = 'gemini-status is-err';
    } finally {
      dom.testGeminiBtn.disabled = false;
    }
  }

  // Motor local inteligente en español (funciona sin claves)
  function buildLocalReply(rawText) {
    const text = normalizeText(rawText);

    if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|saludos)/.test(text)) {
      return 'Hola, qué gusto saludarte. Soy Aria, tu asistente de voz. ¿En qué te puedo ayudar hoy?';
    }

    if (text.includes('como estas') || text.includes('que tal')) {
      return 'Muy bien y lista para ayudarte. Dime qué necesitas consultar o hacer.';
    }

    if (text.includes('tu nombre') || text.includes('quien eres')) {
      return 'Soy Aria, un asistente virtual de voz con avatar generado por inteligencia artificial.';
    }

    if (text.includes('que puedes hacer') || text.includes('ayuda')) {
      return 'Puedo escucharte por voz, responder con voz natural, decirte la hora y fecha en Ecuador, resolver cálculos matemáticos, poner temporizadores y contarte datos curiosos. Si agregas tu clave de Gemini en Configuración, también puedo responder cualquier pregunta con IA generativa.';
    }

    if (text.includes('hora') || text.includes('fecha') || text.includes('que dia es')) {
      const now = new Date();
      const fecha = new Intl.DateTimeFormat('es-EC', {
        timeZone: 'America/Guayaquil',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(now);
      const hora = new Intl.DateTimeFormat('es-EC', {
        timeZone: 'America/Guayaquil',
        hour: '2-digit',
        minute: '2-digit',
      }).format(now);
      return `En Ecuador son las ${hora}, del ${fecha}.`;
    }

    const timerMatch = text.match(/temporizador.*?(?:de\s+)?(\d+)\s*(segundo|segundos|s|minuto|minutos|min)/);
    if (timerMatch) {
      const amount = Number(timerMatch[1]);
      const isMinutes = timerMatch[2].startsWith('min');
      const ms = isMinutes ? amount * 60000 : amount * 1000;
      if (amount > 0 && ms <= 3600000) {
        const label = isMinutes ? `${amount} minuto${amount === 1 ? '' : 's'}` : `${amount} segundo${amount === 1 ? '' : 's'}`;
        window.setTimeout(() => {
          const doneMsg = `Tu temporizador de ${label} ha terminado.`;
          addMessage('assistant', doneMsg);
          showCaption('Aria', doneMsg);
          speakText(doneMsg);
        }, ms);
        return `Listo, inicié un temporizador de ${label}. Te avisaré por voz cuando termine.`;
      }
    }

    const mathResult = tryCalculate(rawText);
    if (mathResult !== null) {
      return `El resultado es ${mathResult}.`;
    }

    if (text.includes('dato curioso') || text.includes('curiosidad')) {
      return FUN_FACTS[Math.floor(Math.random() * FUN_FACTS.length)];
    }

    if (text.includes('gracias')) {
      return 'Con mucho gusto. Aquí estoy cuando me necesites.';
    }

    if (text.includes('adios') || text.includes('chao') || text.includes('hasta luego')) {
      return 'Hasta pronto. Que tengas un excelente día.';
    }

    return `Escuché: "${rawText}". Actualmente estoy en modo local. Si quieres respuestas abiertas con inteligencia artificial, abre Configuración y agrega tu clave API de Gemini.`;
  }

  function tryCalculate(input) {
    const cleaned = input
      .toLowerCase()
      .replace(/¿|\?/g, '')
      .replace(/cuanto es|calcula|suma|resultado de/g, '')
      .replace(/por|x/g, '*')
      .replace(/entre|dividido para|dividido entre/g, '/')
      .replace(/mas/g, '+')
      .replace(/menos/g, '-')
      .replace(/,/g, '.')
      .trim();

    if (!/^[0-9+\-*/().\s]+$/.test(cleaned) || !/[+\-*/]/.test(cleaned)) {
      return null;
    }

    try {
      const value = Function(`"use strict"; return (${cleaned});`)();
      if (typeof value === 'number' && Number.isFinite(value)) {
        return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '');
      }
    } catch {
      return null;
    }
    return null;
  }

  function normalizeText(value) {
    return value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function addMessage(role, text) {
    const now = new Date();
    const time = new Intl.DateTimeFormat('es-EC', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(now);
    history.push({ role, text, time });
    saveHistory();
    renderHistory();
  }

  function renderHistory() {
    dom.transcriptList.innerHTML = '';
    if (history.length === 0) {
      dom.transcriptList.appendChild(dom.transcriptEmpty);
      dom.transcriptEmpty.hidden = false;
      return;
    }

    history.forEach((item) => {
      const wrapper = document.createElement('div');
      wrapper.className = `msg msg--${item.role}`;

      const bubble = document.createElement('div');
      bubble.className = 'msg-bubble';
      bubble.textContent = item.text;

      const meta = document.createElement('span');
      meta.className = 'msg-meta';
      meta.textContent = `${item.role === 'user' ? 'Tú' : 'Aria'} · ${item.time || ''}`;

      wrapper.appendChild(bubble);
      wrapper.appendChild(meta);
      dom.transcriptList.appendChild(wrapper);
    });

    dom.transcriptList.scrollTop = dom.transcriptList.scrollHeight;
  }

  function delay(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }
})();
