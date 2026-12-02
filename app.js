(() => {
  "use strict";

  const cfg = window.SORPRESA_CONFIG || {};
  const STORAGE_KEY = "cinnamoroll_gacha_mystery_v3";
  const $ = (id) => document.getElementById(id);

  // =========================================================
  // ESTADO GLOBAL
  // =========================================================
  let currentScreenId = "screen-portada";
  let sonidoActivo = true;
  let audioCtx = null;

  let collectedNums = [];
  let pendingNum = null;
  let activeGift = null;
  let isSpinning = false;
  let scratchDone = false;
  let isPointerDownScratch = false;
  let scratchMoveCount = 0;
  let lastScratchPt = null;
  let citaConfirmada = false;
  let finaleAlertShownThisSession = false;

  // Estado música de cumpleaños ("Feliz en tu día") & Spotify
  let bdayAudio = null;
  let bdayUserPaused = false;
  let bdayAutoPausedBySpotify = false;
  let bdaySeekDragging = false;
  let spotifyIframeCargado = false;
  let spotifyActivoEnSesion = false;
  let pointerSobreSpotify = false;

  // =========================================================
  // EFECTOS DE SONIDO KAWAII (WEB AUDIO SEGURO)
  // =========================================================
  function ensureAudioCtx() {
    if (!sonidoActivo) return null;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playTone(freq, duration = 0.09, type = "sine", vol = 0.06, delay = 0) {
    if (!sonidoActivo) return;
    try {
      const ctx = ensureAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Nunca interrumpir interacción si Web Audio está restringido
    }
  }

  function sfxClick() {
    playTone(680, 0.07, "triangle", 0.05);
  }

  function sfxSpin() {
    [420, 510, 620, 740, 860].forEach((f, idx) => {
      playTone(f, 0.075, "triangle", 0.045, idx * 0.07);
    });
  }

  function sfxDrop() {
    playTone(540, 0.09, "sine", 0.06, 0);
    playTone(820, 0.14, "sine", 0.06, 0.08);
  }

  function sfxWin() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      playTone(f, 0.14, "triangle", 0.06, idx * 0.075);
    });
  }

  // =========================================================
  // UTILIDADES
  // =========================================================
  function formatTime(secs) {
    if (!Number.isFinite(secs) || secs < 0) return "0:00";
    const total = Math.floor(secs);
    const mins = Math.floor(total / 60);
    const rem = total % 60;
    return `${mins}:${rem < 10 ? "0" : ""}${rem}`;
  }

  function getRegalos() {
    return Array.isArray(cfg.gacha?.regalos) ? cfg.gacha.regalos : [];
  }

  function findRegalo(num) {
    return getRegalos().find((r) => r.numero === num) || null;
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ collectedNums, pendingNum, citaConfirmada })
      );
    } catch {
      // Ignorar si storage está bloqueado
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      const validNums = new Set(getRegalos().map((r) => r.numero));
      if (Array.isArray(data.collectedNums)) {
        collectedNums = [...new Set(data.collectedNums)].filter((n) => validNums.has(n));
      }
      if (validNums.has(data.pendingNum) && !collectedNums.includes(data.pendingNum)) {
        pendingNum = data.pendingNum;
      }
      citaConfirmada = Boolean(data.citaConfirmada);
    } catch {
      collectedNums = [];
      pendingNum = null;
      citaConfirmada = false;
    }
  }

  function allGachaCompleted() {
    const total = getRegalos().length;
    return total > 0 && collectedNums.length >= total;
  }

  function buildFallbackPhotoSvg(caption) {
    const label = String(caption || "Recuerdo Cinnamoroll").replace(/[<>&"]/g, "");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#a8dcff"/>
          <stop offset="100%" stop-color="#eef8ff"/>
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#g)"/>
      <circle cx="200" cy="135" r="56" fill="#ffffff" stroke="#3b5575" stroke-width="5"/>
      <ellipse cx="132" cy="145" rx="34" ry="18" transform="rotate(-18 132 145)" fill="#ffffff" stroke="#3b5575" stroke-width="5"/>
      <ellipse cx="268" cy="145" rx="34" ry="18" transform="rotate(18 268 145)" fill="#ffffff" stroke="#3b5575" stroke-width="5"/>
      <circle cx="180" cy="132" r="5.5" fill="#5eb5f7"/>
      <circle cx="220" cy="132" r="5.5" fill="#5eb5f7"/>
      <ellipse cx="168" cy="146" rx="9" ry="5.5" fill="#ffb6cc"/>
      <ellipse cx="232" cy="146" rx="9" ry="5.5" fill="#ffb6cc"/>
      <text x="200" y="242" text-anchor="middle" font-family="Quicksand, sans-serif" font-weight="700" font-size="18" fill="#3b5575">${label}</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function extractSpotifyEmbedUrl(rawUrl) {
    if (!rawUrl) return "";
    try {
      const u = new URL(rawUrl);
      const parts = u.pathname.split("/").filter(Boolean);
      const playlistIdx = parts.indexOf("playlist");
      if (playlistIdx !== -1 && parts[playlistIdx + 1]) {
        return `https://open.spotify.com/embed/playlist/${parts[playlistIdx + 1]}?utm_source=generator&theme=0`;
      }
      return rawUrl;
    } catch {
      const m = String(rawUrl).match(/playlist\/([A-Za-z0-9]+)/);
      return m
        ? `https://open.spotify.com/embed/playlist/${m[1]}?utm_source=generator&theme=0`
        : "";
    }
  }

  // =========================================================
  // REPRODUCTOR INDEPENDIENTE: "FELIZ EN TU DÍA" + SPOTIFY
  // =========================================================
  function updateBdayUi() {
    const wrap = $("bday-player");
    const status = $("bday-status");
    const playBtn = $("bday-play-btn");
    const curEl = $("bday-time-cur");
    const durEl = $("bday-time-dur");
    const seek = $("bday-seek");
    if (!wrap || !bdayAudio) return;

    const playing = !bdayAudio.paused && !bdayAudio.ended;
    wrap.classList.toggle("is-playing", playing);

    if (playBtn) {
      playBtn.textContent = playing ? "⏸ Pausar" : "▶ Escuchar";
      playBtn.setAttribute(
        "aria-label",
        playing ? "Pausar canción de cumpleaños" : "Reproducir canción de cumpleaños"
      );
    }

    if (status) {
      if (playing) {
        status.textContent = "Sonando ⛄";
      } else if (bdayAutoPausedBySpotify) {
        status.textContent = "Pausada por Spotify 🎧";
      } else {
        status.textContent = "En pausa";
      }
    }

    const cur = bdayAudio.currentTime || 0;
    const dur = Number.isFinite(bdayAudio.duration) ? bdayAudio.duration : 0;
    if (curEl) curEl.textContent = formatTime(cur);
    if (durEl) durEl.textContent = formatTime(dur);

    if (seek && !bdaySeekDragging && dur > 0) {
      seek.value = String(Math.round((cur / dur) * 100));
    }
  }

  function tryStartBdayAudio({ triggeredByUser = false } = {}) {
    if (!bdayAudio || !cfg.musicaFondo?.activa) return;
    if (bdayUserPaused || bdayAutoPausedBySpotify) return;
    const promise = bdayAudio.play();
    if (promise && typeof promise.catch === "function") {
      promise
        .then(() => {
          bdayAutoPausedBySpotify = false;
          updateBdayUi();
        })
        .catch(() => {
          if (!triggeredByUser) updateBdayUi();
        });
    }
  }

  function pauseBdayForSpotify() {
    spotifyActivoEnSesion = true;
    bdayAutoPausedBySpotify = true;
    if (bdayAudio && !bdayAudio.paused) {
      bdayAudio.pause();
    }
    updateBdayUi();
  }

  function initBirthdayPlayer() {
    bdayAudio = $("bday-audio");
    const wrap = $("bday-player");
    const titleEl = $("bday-title");
    const playBtn = $("bday-play-btn");
    const seek = $("bday-seek");
    if (!bdayAudio || !wrap) return;

    const musicCfg = cfg.musicaFondo || {};
    if (!musicCfg.activa || !musicCfg.archivo) {
      wrap.hidden = true;
      return;
    }

    if (titleEl) titleEl.textContent = musicCfg.titulo || "Feliz en tu día";
    bdayAudio.src = musicCfg.archivo;
    bdayAudio.volume = typeof musicCfg.volumen === "number" ? musicCfg.volumen : 0.42;

    bdayAudio.addEventListener("loadedmetadata", updateBdayUi);
    bdayAudio.addEventListener("timeupdate", updateBdayUi);
    bdayAudio.addEventListener("play", updateBdayUi);
    bdayAudio.addEventListener("pause", updateBdayUi);

    if (playBtn) {
      playBtn.addEventListener("click", () => {
        if (!bdayAudio) return;
        if (bdayAudio.paused) {
          bdayUserPaused = false;
          bdayAutoPausedBySpotify = false;
          bdayAudio.play().then(updateBdayUi).catch(updateBdayUi);
        } else {
          bdayUserPaused = true;
          bdayAutoPausedBySpotify = false;
          bdayAudio.pause();
          updateBdayUi();
        }
      });
    }

    if (seek) {
      seek.addEventListener("input", () => {
        bdaySeekDragging = true;
        if (Number.isFinite(bdayAudio.duration) && bdayAudio.duration > 0) {
          const preview = (Number(seek.value) / 100) * bdayAudio.duration;
          const curEl = $("bday-time-cur");
          if (curEl) curEl.textContent = formatTime(preview);
        }
      });
      seek.addEventListener("change", () => {
        if (Number.isFinite(bdayAudio.duration) && bdayAudio.duration > 0) {
          bdayAudio.currentTime = (Number(seek.value) / 100) * bdayAudio.duration;
        }
        bdaySeekDragging = false;
        updateBdayUi();
      });
    }

    // Intento automático al entrar + respaldo en el primer toque/clic
    tryStartBdayAudio({ triggeredByUser: false });

    const unlockGesture = (ev) => {
      if (wrap.contains(ev.target)) return;
      if (bdayUserPaused || bdayAutoPausedBySpotify || spotifyActivoEnSesion) return;
      if (bdayAudio.paused) {
        tryStartBdayAudio({ triggeredByUser: true });
      }
    };
    document.addEventListener("pointerdown", unlockGesture, { once: true });
    document.addEventListener("keydown", unlockGesture, { once: true });

    updateBdayUi();
  }

  function ensureSpotifyLoaded() {
    const iframe = $("spotify-iframe");
    if (!iframe || spotifyIframeCargado) return;
    const embedUrl = extractSpotifyEmbedUrl(cfg.playlist?.spotifyUrl || "");
    if (embedUrl) {
      iframe.src = embedUrl;
      spotifyIframeCargado = true;
    }
  }

  function initSpotifyIntegration() {
    const wrap = $("spotify-embed-wrap");
    const iframe = $("spotify-iframe");
    const extLink = $("spotify-external-link");
    const tip = $("spotify-file-tip");

    if (tip && window.location.protocol === "file:") {
      tip.textContent =
        "💡 Nota: Si abres la página como archivo local (file://), Spotify puede pedir abrirla desde tu navegador web o pulsar 'Abrir en Spotify ↗'. Al reproducir Spotify, 'Feliz en tu día' se pausa sola.";
    }

    if (wrap) {
      wrap.addEventListener("pointerenter", () => {
        pointerSobreSpotify = true;
      });
      wrap.addEventListener("pointerleave", () => {
        pointerSobreSpotify = false;
      });
    }

    if (extLink) {
      extLink.addEventListener("click", () => {
        pauseBdayForSpotify();
      });
    }

    // Cuando el usuario hace clic dentro del iframe cross-origin de Spotify,
    // la ventana principal recibe blur y activeElement apunta al iframe.
    window.addEventListener("blur", () => {
      setTimeout(() => {
        const focusedIframe = iframe && document.activeElement === iframe;
        if (currentScreenId === "screen-playlist" && (focusedIframe || pointerSobreSpotify)) {
          pauseBdayForSpotify();
        }
      }, 0);
    });
  }

  // =========================================================
  // NAVEGACIÓN ENTRE PANTALLAS (MANTENIENDO SPOTIFY VIVO)
  // =========================================================
  function mostrarPantalla(idDestino) {
    const target = $(idDestino);
    if (!target) return;

    currentScreenId = idDestino;

    document.querySelectorAll(".screen").forEach((sec) => {
      sec.classList.remove("is-active", "is-entering");

      if (sec.id === idDestino) {
        sec.hidden = false;
        sec.classList.remove("is-bg-kept");
        void sec.offsetWidth;
        sec.classList.add("is-active", "is-entering");
      } else if (sec.id === "screen-playlist" && spotifyIframeCargado) {
        // Mantener el iframe de Spotify vivo fuera de pantalla para que no se corte la música al volver
        sec.hidden = false;
        sec.classList.add("is-bg-kept");
      } else {
        sec.classList.remove("is-bg-kept");
        sec.hidden = true;
      }
    });

    if (idDestino === "screen-playlist") {
      ensureSpotifyLoaded();
    }

    if (idDestino === "screen-menu" && allGachaCompleted() && !finaleAlertShownThisSession) {
      maybeTriggerAutoFinale();
    }
  }

  // =========================================================
  // CONFIGURACIÓN EN EL DOM
  // =========================================================
  function aplicarConfig() {
    if (cfg.portada) {
      if ($("portada-titulo")) $("portada-titulo").textContent = cfg.portada.titulo || "";
      if ($("portada-subtitulo")) $("portada-subtitulo").textContent = cfg.portada.subtitulo || "";
      if ($("btn-no")) $("btn-no").textContent = cfg.portada.botonNo || "NO GRACIAS";
      if ($("btn-si-portada")) $("btn-si-portada").textContent = cfg.portada.botonSi || "SI PORFAVOR";
    }

    if (cfg.suplica) {
      if ($("suplica-titulo")) $("suplica-titulo").textContent = cfg.suplica.titulo || "";
      if ($("suplica-subtitulo")) $("suplica-subtitulo").textContent = cfg.suplica.subtitulo || "";
      if ($("btn-si-suplica")) $("btn-si-suplica").textContent = cfg.suplica.botonSi || "SI ♡";
    }

    if (cfg.gacha) {
      if ($("gacha-titulo")) $("gacha-titulo").textContent = cfg.gacha.titulo || "";
      if ($("gacha-subtitulo")) $("gacha-subtitulo").textContent = cfg.gacha.subtitulo || "";
    }

    if (cfg.frases) {
      if ($("frases-titulo")) $("frases-titulo").textContent = cfg.frases.titulo || "";
      if ($("frases-subtitulo") && cfg.frases.subtitulo) {
        $("frases-subtitulo").textContent = cfg.frases.subtitulo;
      }

      const promiseButtons = [];
      let celebratedAllPromises = false;

      const spawnFrasesHearts = () => {
        const layer = $("frases-hearts-burst");
        if (!layer) return;
        layer.innerHTML = "";
        const icons = ["💗", "💖", "✨", "🎀", "💙", "🌸"];
        for (let k = 0; k < 12; k += 1) {
          const h = document.createElement("span");
          h.className = "frases-heart-pop";
          h.textContent = icons[k % icons.length];
          const ang = (k / 12) * Math.PI * 2;
          const dist = 48 + Math.random() * 34;
          h.style.setProperty("--hx", `${Math.round(Math.cos(ang) * dist)}px`);
          h.style.setProperty("--hy", `${Math.round(Math.sin(ang) * dist - 14)}px`);
          layer.appendChild(h);
        }
      };

      const updateFrasesProgress = () => {
        const total = promiseButtons.length;
        const opened = promiseButtons.filter((b) => b.classList.contains("is-open")).length;
        const prog = $("frases-progress");
        const allBtn = $("btn-toggle-all-frases");

        if (prog) {
          const allDone = total > 0 && opened === total;
          prog.classList.toggle("is-complete", allDone);
          prog.textContent = allDone
            ? cfg.frases.mensajeFinal || "💖 Todo esto es tuyo, mi amor 💖"
            : `💌 ${opened} / ${total} abiertas`;
          if (allDone && !celebratedAllPromises) {
            celebratedAllPromises = true;
            spawnFrasesHearts();
            sfxWin();
          } else if (!allDone) {
            celebratedAllPromises = false;
          }
        }
        if (allBtn) {
          allBtn.textContent = opened === total && total > 0 ? "↺ Cerrar todas" : "✨ Abrir todas";
        }
      };

      const fillCol = (el, arr, offsetIdx) => {
        if (!el || !Array.isArray(arr)) return;
        el.innerHTML = "";
        const tilts = [-1.4, 1.2, -1.0, 1.4];
        arr.forEach((entry, i) => {
          const item =
            typeof entry === "string"
              ? { icono: "💌", titulo: `Para ti #${offsetIdx + i + 1}`, texto: entry, acento: "#e4f3ff" }
              : entry;

          const li = document.createElement("li");
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "promise-card";
          btn.setAttribute("aria-expanded", "false");
          btn.style.setProperty("--i", String(offsetIdx + i));
          btn.style.setProperty("--tilt", `${tilts[(offsetIdx + i) % tilts.length]}deg`);
          btn.style.setProperty("--accent", item.acento || "#e4f3ff");

          const head = document.createElement("div");
          head.className = "promise-head";

          const titleWrap = document.createElement("span");
          titleWrap.className = "promise-title-wrap";

          const iconEl = document.createElement("span");
          iconEl.className = "promise-icon";
          iconEl.textContent = item.icono || "💗";

          const titleEl = document.createElement("span");
          titleEl.className = "promise-title";
          titleEl.textContent = item.titulo || "Para ti";

          titleWrap.append(iconEl, titleEl);

          const seal = document.createElement("span");
          seal.className = "promise-seal";
          seal.textContent = "Abrir 💌";

          head.append(titleWrap, seal);

          const body = document.createElement("span");
          body.className = "promise-body";
          const bodyInner = document.createElement("span");
          bodyInner.textContent = item.texto || "";
          body.appendChild(bodyInner);

          btn.append(head, body);
          btn.addEventListener("click", () => {
            const willOpen = !btn.classList.contains("is-open");
            btn.classList.toggle("is-open", willOpen);
            btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
            seal.textContent = willOpen ? "Tuyo ♡" : "Abrir 💌";
            sfxClick();
            updateFrasesProgress();
          });

          promiseButtons.push(btn);
          li.appendChild(btn);
          el.appendChild(li);
        });
      };

      const izqArr = Array.isArray(cfg.frases.izquierda) ? cfg.frases.izquierda : [];
      fillCol($("frases-izq"), izqArr, 0);
      fillCol($("frases-der"), cfg.frases.derecha, izqArr.length);

      $("btn-toggle-all-frases")?.addEventListener("click", () => {
        const allOpen = promiseButtons.every((b) => b.classList.contains("is-open"));
        promiseButtons.forEach((b) => {
          b.classList.toggle("is-open", !allOpen);
          b.setAttribute("aria-expanded", !allOpen ? "true" : "false");
          const seal = b.querySelector(".promise-seal");
          if (seal) seal.textContent = !allOpen ? "Tuyo ♡" : "Abrir 💌";
        });
        if (allOpen) sfxClick();
        updateFrasesProgress();
      });

      updateFrasesProgress();
    }

    if (cfg.playlist) {
      if ($("playlist-titulo")) $("playlist-titulo").textContent = cfg.playlist.titulo || "";
      if ($("player-playlist-name")) {
        $("player-playlist-name").textContent = cfg.playlist.nombrePlaylist || "Nuestra Playlist ♡";
      }
      if ($("player-playlist-author")) {
        $("player-playlist-author").textContent = cfg.playlist.autorPlaylist || "Para ti";
      }
      if ($("playlist-dedicatoria")) {
        $("playlist-dedicatoria").textContent = cfg.playlist.dedicatoria || "";
      }
      const extLink = $("spotify-external-link");
      if (extLink && cfg.playlist.spotifyUrl) {
        extLink.href = cfg.playlist.spotifyUrl;
      }
    }

    if (cfg.fotos) {
      if ($("fotos-titulo")) $("fotos-titulo").textContent = cfg.fotos.titulo || "";
      const grid = $("polaroid-grid");
      if (grid && Array.isArray(cfg.fotos.items)) {
        grid.innerHTML = "";
        const tilts = [-3.2, 2.4, -1.8, 3.0, -2.5, 2.2];
        cfg.fotos.items.forEach((item, idx) => {
          const card = document.createElement("button");
          card.type = "button";
          card.className = "polaroid-card";
          card.style.setProperty("--tilt", `${tilts[idx % tilts.length]}deg`);
          card.style.setProperty("--i", String(idx));

          const wrap = document.createElement("div");
          wrap.className = "polaroid-photo-wrap";

          const img = document.createElement("img");
          img.src = item.src;
          img.alt = item.caption || `Foto ${idx + 1}`;
          img.loading = "lazy";
          img.addEventListener("error", () => {
            img.src = buildFallbackPhotoSvg(item.caption);
          }, { once: true });

          const cap = document.createElement("p");
          cap.className = "polaroid-caption";
          cap.textContent = item.caption || "";

          wrap.appendChild(img);
          card.append(wrap, cap);
          card.addEventListener("click", () => {
            sfxClick();
            openPhotoModal(item, img.src);
          });
          grid.appendChild(card);
        });
      }
    }

    if (cfg.carta) {
      if ($("carta-titulo")) $("carta-titulo").textContent = cfg.carta.titulo || "";
      if ($("carta-izq")) $("carta-izq").textContent = cfg.carta.izquierda || "";
      if ($("carta-der")) $("carta-der").textContent = cfg.carta.derecha || "";
    }

    if (cfg.itinerarioFinal) {
      const fin = cfg.itinerarioFinal;
      if ($("finale-alert-badge")) $("finale-alert-badge").textContent = fin.badgeAlerta || "";
      if ($("finale-alert-title")) $("finale-alert-title").textContent = fin.tituloAlerta || "";
      if ($("finale-alert-text")) $("finale-alert-text").textContent = fin.textoAlerta || "";
      if ($("btn-reveal-itinerary")) $("btn-reveal-itinerary").textContent = fin.botonRevelar || "";
      if ($("finale-ticket-title")) $("finale-ticket-title").textContent = fin.tituloPase || "";
      if ($("finale-ticket-sub")) $("finale-ticket-sub").textContent = fin.subtituloPase || "";
      if ($("finale-note")) $("finale-note").textContent = fin.notaFinal || "";
      if ($("finale-stamp")) $("finale-stamp").textContent = fin.textoSello || "";

      const stopsWrap = $("finale-stops");
      if (stopsWrap && Array.isArray(fin.paradas)) {
        stopsWrap.innerHTML = "";
        fin.paradas.forEach((p, idx) => {
          const card = document.createElement("div");
          card.className = "itinerary-stop";

          const icon = document.createElement("div");
          icon.className = "stop-icon";
          icon.textContent = p.icono || "✨";

          const content = document.createElement("div");
          content.className = "stop-content";

          const tag = document.createElement("span");
          tag.className = "stop-tag";
          tag.textContent = p.etiqueta || "";

          const place = document.createElement("h4");
          place.className = "stop-place";
          place.textContent = p.lugar || "";

          const desc = document.createElement("p");
          desc.className = "stop-desc";
          desc.textContent = p.descripcion || "";

          content.append(tag, place, desc);
          card.append(icon, content);
          stopsWrap.appendChild(card);

          if (idx === 0 && fin.conector) {
            const conn = document.createElement("div");
            conn.className = "itinerary-connector";
            conn.textContent = fin.conector;
            stopsWrap.appendChild(conn);
          }
        });
      }
      updateFinaleStampUi();
    }
  }

  // =========================================================
  // GACHAPÓN INTERACTIVO (100% MISTERIO SIN SPOILERS)
  // =========================================================
  const DOME_POSITIONS = [
    { x: 22, y: 74 },
    { x: 50, y: 76 },
    { x: 78, y: 72 },
    { x: 28, y: 49 },
    { x: 54, y: 51 },
    { x: 76, y: 46 },
    { x: 48, y: 23 },
  ];

  function renderDome() {
    const dome = $("dome-balls");
    if (!dome) return;
    dome.innerHTML = "";
    const regalos = getRegalos();
    const remaining = regalos.filter(
      (r) => !collectedNums.includes(r.numero) && r.numero !== pendingNum
    );

    remaining.forEach((reg, idx) => {
      const ball = document.createElement("div");
      ball.className = `dome-ball${reg.esDorada ? " is-gold" : ""}`;
      ball.dataset.num = String(reg.numero);
      const pos = DOME_POSITIONS[idx % DOME_POSITIONS.length];
      ball.style.left = `${pos.x}%`;
      ball.style.top = `${pos.y}%`;
      ball.style.setProperty("--ball-color", reg.colorCapsula || "#bce4ff");
      ball.style.setProperty("--rot", `${((idx * 17) % 24) - 12}deg`);
      ball.textContent = `#${reg.numero}`;
      dome.appendChild(ball);
    });
  }

  function renderChute() {
    const dropBtn = $("dropped-capsule");
    const dropNum = $("dropped-capsule-num");
    const hint = $("chute-hint");
    const spinBtn = $("btn-spin-gacha");
    const crankBtn = $("gacha-crank");
    const regalos = getRegalos();
    const remainingCount = regalos.filter((r) => !collectedNums.includes(r.numero)).length;

    if (crankBtn) crankBtn.disabled = remainingCount === 0 && pendingNum === null;

    if (pendingNum !== null) {
      const reg = findRegalo(pendingNum);
      if (dropBtn && reg) {
        dropBtn.hidden = false;
        dropBtn.style.setProperty("--drop-color", reg.colorCapsula || "#ffd4e5");
        if (dropNum) dropNum.textContent = `#${reg.numero}`;
      }
      if (hint) hint.hidden = true;
      if (spinBtn) {
        spinBtn.disabled = false;
        spinBtn.textContent = `🎁 ABRIR CÁPSULA #${pendingNum}`;
      }
      return;
    }

    if (dropBtn) dropBtn.hidden = true;
    if (hint) {
      hint.hidden = false;
      hint.textContent = remainingCount === 0 ? "Listo ✓" : "Vacío";
    }
    if (spinBtn) {
      if (remainingCount === 0) {
        spinBtn.disabled = true;
        spinBtn.textContent = `✨ ¡${regalos.length}/${regalos.length} SORPRESAS ABIERTAS!`;
      } else {
        spinBtn.disabled = false;
        spinBtn.textContent = `🎲 GIRAR GACHAPÓN (${remainingCount} disp.)`;
      }
    }
  }

  function renderInventory() {
    const grid = $("inventory-grid");
    const counter = $("inventory-counter");
    const resetBtn = $("btn-reset-gacha");
    const regalos = getRegalos();
    if (counter) counter.textContent = `${collectedNums.length} / ${regalos.length}`;
    if (resetBtn) resetBtn.hidden = collectedNums.length === 0 && pendingNum === null;
    if (!grid) return;

    grid.innerHTML = "";
    regalos.forEach((reg) => {
      const unlocked = collectedNums.includes(reg.numero);
      const slot = document.createElement("button");
      slot.type = "button";
      slot.className = `gift-slot${unlocked ? " is-unlocked" : ""}${unlocked && reg.esDorada ? " is-gold" : ""}${!unlocked && reg.esDorada ? " is-gold-locked" : ""}`;
      slot.disabled = !unlocked;

      const icon = document.createElement("span");
      icon.className = "slot-icon";
      icon.textContent = unlocked ? reg.icono : "🔒";

      const label = document.createElement("span");
      label.className = "slot-name";
      label.textContent = unlocked
        ? reg.nombreVitrina || `Paquete #${reg.numero} ✓`
        : `Cápsula #${reg.numero}`;

      const numTag = document.createElement("span");
      numTag.className = "slot-num";
      numTag.textContent = unlocked ? "Toca para ver pista" : "Sin abrir";

      slot.append(icon, label, numTag);
      if (unlocked) {
        slot.addEventListener("click", () => {
          sfxClick();
          openGiftModal(reg, { alreadyUnlocked: true });
        });
      }
      grid.appendChild(slot);
    });
  }

  function renderUnlockedSections() {
    const wrap = $("unlocked-sections");
    if (!wrap) return;
    wrap.innerHTML = "";

    const regalos = getRegalos();
    const unlockedSections = regalos.filter(
      (r) => collectedNums.includes(r.numero) && r.desbloqueaSeccion
    );

    if (unlockedSections.length === 0) {
      const hint = document.createElement("p");
      hint.className = "menu-hint";
      hint.textContent = "Abre cápsulas para desbloquear sorpresas especiales ♡";
      wrap.appendChild(hint);
      return;
    }

    unlockedSections.forEach((reg) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "section-shortcut";
      btn.textContent = reg.textoBotonSeccion || "Ver sorpresa ✨";
      btn.addEventListener("click", () => {
        sfxClick();
        mostrarPantalla(reg.desbloqueaSeccion);
      });
      wrap.appendChild(btn);
    });

    const allDone = allGachaCompleted();
    const cartaFinBtn = $("btn-carta-finale");
    if (cartaFinBtn) cartaFinBtn.hidden = !allDone;

    if (allDone && cfg.itinerarioFinal) {
      const vipBtn = document.createElement("button");
      vipBtn.type = "button";
      vipBtn.className = "section-shortcut is-finale";
      vipBtn.textContent = citaConfirmada
        ? "🎟️ Pase VIP confirmado 💖"
        : "🚨 ¡Misión de Hoy! (Ver Pase VIP)";
      vipBtn.addEventListener("click", () => {
        sfxWin();
        openFinaleModal({ startAtAlert: !citaConfirmada });
      });
      wrap.appendChild(vipBtn);
    }
  }

  function spawnFinaleConfetti() {
    const layer = $("finale-confetti-layer");
    if (!layer) return;
    layer.innerHTML = "";
    const symbols = ["🦁", "🍣", "👑", "💖", "✨", "🎀", "🎉"];
    for (let i = 0; i < 24; i += 1) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.textContent = symbols[i % symbols.length];
      piece.style.left = `${6 + Math.random() * 88}%`;
      piece.style.top = `${10 + Math.random() * 68}%`;
      piece.style.setProperty("--tx", `${(Math.random() - 0.5) * 140}px`);
      piece.style.setProperty("--ty", `${-40 - Math.random() * 90}px`);
      layer.appendChild(piece);
    }
  }

  function updateFinaleStampUi() {
    const fin = cfg.itinerarioFinal || {};
    const stamp = $("finale-stamp");
    const acceptBtn = $("btn-accept-date");
    if (stamp) stamp.hidden = !citaConfirmada;
    if (acceptBtn) {
      acceptBtn.textContent = citaConfirmada
        ? fin.botonAceptado || "🥰 ¡Pase sellado! ¡Nos vamos! 💙"
        : fin.botonAceptar || "💖 ¡ACEPTO LA CITA!";
    }
  }

  function openFinaleModal({ startAtAlert = true } = {}) {
    const dlg = $("finale-dialog");
    const alertStep = $("finale-alert-step");
    const ticketStep = $("finale-ticket-step");
    if (!dlg || !alertStep || !ticketStep) return;

    finaleAlertShownThisSession = true;
    alertStep.hidden = !startAtAlert;
    ticketStep.hidden = startAtAlert;
    updateFinaleStampUi();

    if (!dlg.open) dlg.showModal();
    if (!startAtAlert) spawnFinaleConfetti();
  }

  function maybeTriggerAutoFinale() {
    if (!cfg.itinerarioFinal || !allGachaCompleted() || finaleAlertShownThisSession) return;
    finaleAlertShownThisSession = true;
    setTimeout(() => {
      const gachaDlg = $("gacha-dialog");
      if (currentScreenId === "screen-menu" && (!gachaDlg || !gachaDlg.open)) {
        sfxWin();
        openFinaleModal({ startAtAlert: true });
      } else {
        finaleAlertShownThisSession = false;
      }
    }, 360);
  }

  function refreshGachaAll() {
    renderDome();
    renderChute();
    renderInventory();
    renderUnlockedSections();
  }

  function spinGacha() {
    if (isSpinning) return;
    if (pendingNum !== null) {
      const pendingReg = findRegalo(pendingNum);
      if (pendingReg) openGiftModal(pendingReg, { alreadyUnlocked: false });
      return;
    }

    const regalos = getRegalos();
    const available = regalos.filter((r) => !collectedNums.includes(r.numero));
    if (available.length === 0) return;

    const chosen = cfg.gacha?.ordenAleatorio
      ? available[Math.floor(Math.random() * available.length)]
      : available[0];

    isSpinning = true;
    sfxSpin();

    const crank = $("gacha-crank");
    const machine = $("gacha-machine");
    const dome = $("dome-balls");
    if (crank) crank.classList.add("is-turning");
    if (machine) machine.classList.add("is-shaking");
    if (dome) dome.classList.add("is-mixing");

    // Fase 1 (440ms): gira la manija y se agitan las bolitas -> Fase 2: la bolita elegida baja hacia la compuerta
    setTimeout(() => {
      if (machine) machine.classList.remove("is-shaking");
      if (dome) dome.classList.remove("is-mixing");
      const chosenBall = dome?.querySelector(`.dome-ball[data-num="${chosen.numero}"]`);
      if (chosenBall) chosenBall.classList.add("is-dropping");
    }, 440);

    setTimeout(() => {
      if (crank) crank.classList.remove("is-turning");
      pendingNum = chosen.numero;
      isSpinning = false;
      saveState();
      refreshGachaAll();
      sfxDrop();
    }, 860);
  }

  // =========================================================
  // MODAL DE CÁPSULA + RASPA Y GANA
  // =========================================================
  function spawnConfetti() {
    const layer = $("confetti-layer");
    if (!layer) return;
    layer.innerHTML = "";
    const symbols = ["✨", "🎀", "💙", "⭐", "🍓", "🎉"];
    for (let i = 0; i < 20; i += 1) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.textContent = symbols[i % symbols.length];
      piece.style.left = `${8 + Math.random() * 84}%`;
      piece.style.top = `${10 + Math.random() * 65}%`;
      piece.style.setProperty("--dx", `${(Math.random() - 0.5) * 140}px`);
      piece.style.setProperty("--dy", `${-40 - Math.random() * 90}px`);
      layer.appendChild(piece);
    }
  }

  function updateModalActionButtons(reg, revealed) {
    const quickBtn = $("btn-quick-reveal");
    const sectionBtn = $("btn-open-unlocked-section");
    const keepBtn = $("btn-keep-spinning");

    if (quickBtn) quickBtn.hidden = revealed;

    if (sectionBtn) {
      if (revealed && reg.desbloqueaSeccion) {
        sectionBtn.hidden = false;
        sectionBtn.textContent = reg.textoBotonSeccion || "Abrir sección ✨";
      } else {
        sectionBtn.hidden = true;
      }
    }

    if (keepBtn) {
      const total = getRegalos().length;
      const done = collectedNums.length >= total;
      keepBtn.hidden = !revealed;
      keepBtn.textContent = done ? "Listo ♡" : "Seguir girando 🎲";
    }
  }

  function completeGiftReveal() {
    if (!activeGift || scratchDone) return;
    scratchDone = true;

    const canvas = $("scratch-canvas");
    if (canvas) canvas.classList.add("is-cleared");

    const isNew = !collectedNums.includes(activeGift.numero);
    if (isNew) {
      collectedNums.push(activeGift.numero);
      collectedNums.sort((a, b) => a - b);
    }
    if (pendingNum === activeGift.numero) {
      pendingNum = null;
    }

    saveState();
    refreshGachaAll();
    updateModalActionButtons(activeGift, true);
    spawnConfetti();
    sfxWin();
  }

  function setupScratchCanvas() {
    const canvas = $("scratch-canvas");
    if (!canvas) return;
    canvas.classList.remove("is-cleared");

    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width || 360));
    const h = Math.max(180, Math.round(rect.height || 230));
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#bce4ff");
    grad.addColorStop(0.5, "#d8f0ff");
    grad.addColorStop(1, "#ffd4e5");
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#3b5575";
    ctx.font = '700 16px "Quicksand", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("✨ Raspa aquí para descubrir ✨", w / 2, h / 2 - 6);
    ctx.font = '700 13px "Quicksand", sans-serif';
    ctx.fillText(`Paquete misterio #${activeGift?.numero || ""}`, w / 2, h / 2 + 18);

    scratchMoveCount = 0;
    lastScratchPt = null;
  }

  function evaluateScratchCoverage(canvas, ctx) {
    if (!canvas || !ctx || scratchDone) return;
    try {
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let transparent = 0;
      const step = 16 * 4;
      for (let i = 3; i < pixels.length; i += step) {
        if (pixels[i] < 40) transparent += 1;
      }
      const sampled = pixels.length / step;
      if (sampled > 0 && transparent / sampled >= 0.28) {
        completeGiftReveal();
      }
    } catch {
      if (scratchMoveCount >= 24) completeGiftReveal();
    }
  }

  function scratchAtEvent(ev) {
    const canvas = $("scratch-canvas");
    if (!canvas || scratchDone) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((ev.clientY - rect.top) / rect.height) * canvas.height;

    ctx.globalCompositeOperation = "destination-out";
    ctx.lineWidth = 48;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (lastScratchPt) {
      ctx.beginPath();
      ctx.moveTo(lastScratchPt.x, lastScratchPt.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.fill();
    }
    lastScratchPt = { x, y };

    scratchMoveCount += 1;
    if (scratchMoveCount % 6 === 0) {
      evaluateScratchCoverage(canvas, ctx);
    }
  }

  function populateGiftModalCard(reg, alreadyUnlocked) {
    const card = $("gift-modal-card");
    if (card) card.classList.toggle("is-gold", Boolean(reg.esDorada));
    if ($("gift-modal-badge")) {
      $("gift-modal-badge").textContent = reg.esDorada
        ? `⭐ Cápsula Dorada #${reg.numero}`
        : `Cápsula #${reg.numero}`;
    }
    if ($("gift-scratch-hint")) {
      $("gift-scratch-hint").textContent = alreadyUnlocked
        ? `¡Ya abriste la pista de tu paquete #${reg.numero}!`
        : "✨ Raspa con tu dedo o mouse para ver qué número abrir";
    }
    if ($("gift-prize-icon")) $("gift-prize-icon").textContent = reg.icono || "🎁";
    if ($("gift-prize-name")) $("gift-prize-name").textContent = reg.nombre || `¡Sorpresa #${reg.numero}!`;
    if ($("gift-prize-clue")) $("gift-prize-clue").textContent = reg.pista || "";
    if ($("gift-package-tag")) {
      $("gift-package-tag").textContent = `🎁 Abre el regalito #${reg.numero}`;
    }
    const confettiLayer = $("confetti-layer");
    if (confettiLayer) confettiLayer.innerHTML = "";
  }

  function openGiftModal(reg, { alreadyUnlocked = false } = {}) {
    const dlg = $("gacha-dialog");
    const intro = $("capsule-intro");
    const card = $("gift-modal-card");
    if (!dlg || !card) return;

    activeGift = reg;
    scratchDone = alreadyUnlocked;
    populateGiftModalCard(reg, alreadyUnlocked);

    if (!dlg.open) dlg.showModal();

    if (alreadyUnlocked || !intro) {
      if (intro) intro.hidden = true;
      card.hidden = false;
      const canvas = $("scratch-canvas");
      if (canvas) canvas.classList.add("is-cleared");
      updateModalActionButtons(reg, true);
      return;
    }

    // Fase 1: cápsula acercándose y abriéndose antes del raspa y gana
    card.hidden = true;
    intro.hidden = false;
    const introCap = $("intro-capsule");
    if (introCap) {
      introCap.classList.remove("is-opening");
      introCap.style.setProperty("--cap-color", reg.colorCapsula || "#bce4ff");
    }
    if ($("intro-cap-num")) $("intro-cap-num").textContent = `#${reg.numero}`;
    if ($("intro-status-text")) {
      $("intro-status-text").textContent = `Abriendo cápsula #${reg.numero}...`;
    }

    setTimeout(() => {
      if (activeGift?.numero !== reg.numero || !dlg.open) return;
      if (introCap) introCap.classList.add("is-opening");
      sfxDrop();
    }, 420);

    setTimeout(() => {
      if (activeGift?.numero !== reg.numero || !dlg.open) return;
      intro.hidden = true;
      card.hidden = false;
      setupScratchCanvas();
      updateModalActionButtons(reg, false);
    }, 960);
  }

  function closeDialogClean(dlg) {
    if (dlg && dlg.open) dlg.close();
  }

  function openPhotoModal(item, resolvedSrc) {
    const dlg = $("photo-dialog");
    if (!dlg) return;
    if ($("dialog-img")) {
      $("dialog-img").src = resolvedSrc || item.src;
      $("dialog-img").alt = item.caption || "Recuerdo";
    }
    if ($("dialog-caption")) $("dialog-caption").textContent = item.caption || "";
    if ($("dialog-date")) $("dialog-date").textContent = item.fecha || "";
    if (!dlg.open) dlg.showModal();
  }

  // =========================================================
  // EVENTOS DE INTERFAZ
  // =========================================================
  function bindEvents() {
    $("btn-no")?.addEventListener("click", () => {
      sfxClick();
      mostrarPantalla("screen-suplica");
    });

    $("btn-si-portada")?.addEventListener("click", () => {
      sfxClick();
      mostrarPantalla("screen-menu");
    });

    $("btn-si-suplica")?.addEventListener("click", () => {
      sfxClick();
      mostrarPantalla("screen-menu");
    });

    document.querySelectorAll("[data-nav], [data-back]").forEach((btn) => {
      btn.addEventListener("click", () => {
        sfxClick();
        const dest = btn.getAttribute("data-nav") || btn.getAttribute("data-back");
        if (dest) mostrarPantalla(dest);
      });
    });

    $("toggle-sound-btn")?.addEventListener("click", () => {
      sonidoActivo = !sonidoActivo;
      const btn = $("toggle-sound-btn");
      if (btn) btn.textContent = sonidoActivo ? "🔊 Sonido: ON" : "🔇 Sonido: OFF";
      if (sonidoActivo) sfxClick();
    });

    $("toggle-motion-btn")?.addEventListener("click", () => {
      const paused = document.body.classList.toggle("motion-paused");
      const btn = $("toggle-motion-btn");
      if (btn) btn.textContent = paused ? "✨ Animación: OFF" : "✨ Animación: ON";
      sfxClick();
    });

    $("btn-spin-gacha")?.addEventListener("click", spinGacha);
    $("gacha-crank")?.addEventListener("click", spinGacha);

    $("dropped-capsule")?.addEventListener("click", () => {
      if (pendingNum === null) return;
      const reg = findRegalo(pendingNum);
      if (reg) {
        sfxClick();
        openGiftModal(reg, { alreadyUnlocked: false });
      }
    });

    $("btn-reset-gacha")?.addEventListener("click", () => {
      sfxClick();
      collectedNums = [];
      pendingNum = null;
      activeGift = null;
      citaConfirmada = false;
      finaleAlertShownThisSession = false;
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignorar
      }
      updateFinaleStampUi();
      refreshGachaAll();
    });

    const scratchCanvas = $("scratch-canvas");
    if (scratchCanvas) {
      scratchCanvas.addEventListener("pointerdown", (ev) => {
        isPointerDownScratch = true;
        lastScratchPt = null;
        scratchAtEvent(ev);
      });
      scratchCanvas.addEventListener("pointermove", (ev) => {
        if (isPointerDownScratch) scratchAtEvent(ev);
      });
      window.addEventListener("pointerup", () => {
        if (isPointerDownScratch) {
          isPointerDownScratch = false;
          lastScratchPt = null;
          const ctx = scratchCanvas.getContext("2d");
          if (ctx) evaluateScratchCoverage(scratchCanvas, ctx);
        }
      });
    }

    $("btn-quick-reveal")?.addEventListener("click", completeGiftReveal);

    $("btn-open-unlocked-section")?.addEventListener("click", () => {
      sfxClick();
      const targetSec = activeGift?.desbloqueaSeccion;
      closeDialogClean($("gacha-dialog"));
      if (targetSec) mostrarPantalla(targetSec);
    });

    $("btn-keep-spinning")?.addEventListener("click", () => {
      sfxClick();
      closeDialogClean($("gacha-dialog"));
      maybeTriggerAutoFinale();
    });

    $("gift-dialog-close")?.addEventListener("click", () => {
      sfxClick();
      closeDialogClean($("gacha-dialog"));
      maybeTriggerAutoFinale();
    });

    $("dialog-close-btn")?.addEventListener("click", () => {
      sfxClick();
      closeDialogClean($("photo-dialog"));
    });

    $("btn-carta-finale")?.addEventListener("click", () => {
      sfxWin();
      openFinaleModal({ startAtAlert: true });
    });

    $("btn-reveal-itinerary")?.addEventListener("click", () => {
      sfxWin();
      if ($("finale-alert-step")) $("finale-alert-step").hidden = true;
      if ($("finale-ticket-step")) $("finale-ticket-step").hidden = false;
      spawnFinaleConfetti();
    });

    $("btn-accept-date")?.addEventListener("click", () => {
      citaConfirmada = true;
      saveState();
      updateFinaleStampUi();
      renderUnlockedSections();
      spawnFinaleConfetti();
      sfxWin();
    });

    $("finale-close-alert")?.addEventListener("click", () => {
      sfxClick();
      closeDialogClean($("finale-dialog"));
    });

    $("finale-close-ticket")?.addEventListener("click", () => {
      sfxClick();
      closeDialogClean($("finale-dialog"));
    });

    // Light-dismiss backdrop fallback en navegadores sin closedby="any"
    [$("gacha-dialog"), $("photo-dialog"), $("finale-dialog")].forEach((dlg) => {
      if (!dlg) return;
      dlg.addEventListener("click", (ev) => {
        if (ev.target === dlg) {
          closeDialogClean(dlg);
          if (dlg.id === "gacha-dialog") maybeTriggerAutoFinale();
        }
      });
    });
  }

  // =========================================================
  // SECRETO SIN PISTAS: CINNAMOROLL DE FONDO -> CINNA-DOKU -> REGALO -> CINE EVANGELINE
  // =========================================================
  const CHIIDOKU_N = 6;
  // Tablero 6x6 medianamente fácil con solución 100% ÚNICA verificada: [1, 4, 0, 3, 5, 2]
  const CHIIDOKU_REGIONS = [
    [1, 0, 1, 1, 1, 4],
    [1, 1, 1, 1, 1, 4],
    [2, 1, 3, 4, 4, 4],
    [2, 3, 3, 3, 3, 4],
    [5, 5, 3, 3, 4, 4],
    [5, 5, 5, 4, 4, 4],
  ];
  const CHIIDOKU_SOLUTION = [1, 4, 0, 3, 5, 2];
  // 6 colores pastel (0% verde)
  const CHIIDOKU_COLORS = [
    "#fff2b2", // 0: Amarillo pastel (1 casilla inicial fácil!)
    "#cfeaff", // 1: Celeste cielo
    "#ffd6e8", // 2: Rosa algodón (2 casillas)
    "#e6daff", // 3: Lila pastel
    "#ffe4cc", // 4: Durazno pastel
    "#f5eae0", // 5: Beige canela pastel
  ];

  const CHIIDOKU_MAX_LIVES = 3;
  let secretTapCount = 0;
  let secretCalmTimer = null;
  let chiidokuGrid = []; // 0=vacío, 1=X manual, 2=Cinnamoroll correcto y fijado
  let chiidokuLives = CHIIDOKU_MAX_LIVES;
  let chiidokuGameOver = false;
  let chiidokuWrongKey = null;
  let chiidokuWrongTimer = null;
  let chiidokuAutoX = true;
  let chiidokuSolved = false;
  let giftPulseInterval = null;
  let cinemaTimers = [];
  let evangelineFadeTimer = null;

  function sfxSecretTap(step) {
    // Ruidito tierno incremental: cada toque sube de nota, brillo y entusiasmo!
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const base = notes[Math.min(step - 1, notes.length - 1)];
    playTone(base, 0.085, "sine", 0.055 + step * 0.008, 0);
    playTone(base * 1.25, 0.10, "triangle", 0.045 + step * 0.008, 0.055);
    if (step >= 4) {
      playTone(base * 1.5, 0.11, "sine", 0.05, 0.11);
    }
    if (step >= 6) {
      // Fanfarria mágica al abrir el popup secreto!
      [659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
        playTone(f, 0.18, "triangle", 0.065, i * 0.065);
      });
    }
  }

  function sfxConfettiExplosion() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, idx) => {
      playTone(f, 0.2, "triangle", 0.07, idx * 0.055);
    });
  }

  function spawnSecretBgPuff(step) {
    const puffs = $("secret-bg-puffs");
    if (!puffs) return;
    const symbols = ["♡", "♪", "✦", "💖", "✨", "🎀"];
    const colors = ["#ff8cb8", "#5ea8e8", "#f59e0b", "#c084fc", "#f472b6"];
    const count = step >= 5 ? 3 : 1;
    for (let i = 0; i < count; i += 1) {
      const sp = document.createElement("span");
      sp.className = "secret-puff";
      sp.textContent = symbols[(step + i) % symbols.length];
      sp.style.color = colors[(step + i) % colors.length];
      sp.style.setProperty("--px", `${Math.round((Math.random() - 0.5) * 44)}px`);
      puffs.appendChild(sp);
      setTimeout(() => sp.remove(), 900);
    }
  }

  function sfxChiidokuRight() {
    playTone(783.99, 0.09, "triangle", 0.06, 0);
    playTone(1046.5, 0.13, "triangle", 0.065, 0.07);
  }

  function sfxChiidokuWrong() {
    playTone(360, 0.11, "sawtooth", 0.045, 0);
    playTone(255, 0.16, "sawtooth", 0.045, 0.09);
  }

  function updateChiidokuHud(lostHeartIdx = -1) {
    const livesEl = $("chiidoku-lives");
    const counterEl = $("chiidoku-counter");
    const retryBtn = $("chiidoku-retry-btn");
    const board = $("chiidoku-board");

    if (livesEl) {
      livesEl.innerHTML = "";
      for (let i = 0; i < CHIIDOKU_MAX_LIVES; i += 1) {
        const sp = document.createElement("span");
        sp.className = "life-heart";
        const alive = i < chiidokuLives;
        sp.textContent = alive ? "❤️" : "🤍";
        if (!alive) sp.classList.add("is-lost");
        if (i === lostHeartIdx) sp.classList.add("is-breaking");
        livesEl.appendChild(sp);
      }
    }

    let placedCount = 0;
    for (let r = 0; r < CHIIDOKU_N; r += 1) {
      for (let c = 0; c < CHIIDOKU_N; c += 1) {
        if (chiidokuGrid[r]?.[c] === 2) placedCount += 1;
      }
    }
    if (counterEl) counterEl.textContent = `🐶 ${placedCount} / ${CHIIDOKU_N}`;
    if (retryBtn) retryBtn.hidden = !chiidokuGameOver;
    if (board) board.classList.toggle("is-gameover", chiidokuGameOver);
  }

  function resetChiidoku() {
    chiidokuSolved = false;
    chiidokuGameOver = false;
    chiidokuLives = CHIIDOKU_MAX_LIVES;
    chiidokuWrongKey = null;
    if (chiidokuWrongTimer) {
      clearTimeout(chiidokuWrongTimer);
      chiidokuWrongTimer = null;
    }
    chiidokuGrid = Array.from({ length: CHIIDOKU_N }, () => Array(CHIIDOKU_N).fill(0));
    const st = $("chiidoku-status");
    if (st) {
      st.className = "chiidoku-status";
      st.textContent = "1° toque marca ✕ · 2° toque coloca Cinnamoroll 🐶 (te avisa si va ahí!)";
    }
    updateChiidokuHud();
    renderChiidoku();
  }

  function getChiidokuState() {
    const placed = [];
    for (let r = 0; r < CHIIDOKU_N; r += 1) {
      for (let c = 0; c < CHIIDOKU_N; c += 1) {
        if (chiidokuGrid[r][c] === 2) placed.push({ r, c, reg: CHIIDOKU_REGIONS[r][c] });
      }
    }
    const conflicts = new Set();
    for (let i = 0; i < placed.length; i += 1) {
      for (let j = i + 1; j < placed.length; j += 1) {
        const a = placed[i];
        const b = placed[j];
        const sameRow = a.r === b.r;
        const sameCol = a.c === b.c;
        const sameReg = a.reg === b.reg;
        const touching = Math.abs(a.r - b.r) <= 1 && Math.abs(a.c - b.c) <= 1;
        if (sameRow || sameCol || sameReg || touching) {
          conflicts.add(`${a.r},${a.c}`);
          conflicts.add(`${b.r},${b.c}`);
        }
      }
    }
    const autoElim = new Set();
    if (chiidokuAutoX) {
      placed.forEach((p) => {
        for (let r = 0; r < CHIIDOKU_N; r += 1) {
          for (let c = 0; c < CHIIDOKU_N; c += 1) {
            if (r === p.r && c === p.c) continue;
            if (
              r === p.r ||
              c === p.c ||
              CHIIDOKU_REGIONS[r][c] === p.reg ||
              (Math.abs(r - p.r) <= 1 && Math.abs(c - p.c) <= 1)
            ) {
              autoElim.add(`${r},${c}`);
            }
          }
        }
      });
    }
    return { placed, conflicts, autoElim };
  }

  function renderChiidoku(lostHeartIdx = -1) {
    const board = $("chiidoku-board");
    if (!board) return;
    const { placed, conflicts, autoElim } = getChiidokuState();
    board.innerHTML = "";

    for (let r = 0; r < CHIIDOKU_N; r += 1) {
      for (let c = 0; c < CHIIDOKU_N; c += 1) {
        const reg = CHIIDOKU_REGIONS[r][c];
        const val = chiidokuGrid[r][c];
        const key = `${r},${c}`;
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "chiidoku-cell";
        cell.style.setProperty("--reg-bg", CHIIDOKU_COLORS[reg]);
        cell.dataset.r = String(r);
        cell.dataset.c = String(c);

        if (r > 0 && CHIIDOKU_REGIONS[r - 1][c] !== reg) cell.classList.add("b-top");
        if (c < CHIIDOKU_N - 1 && CHIIDOKU_REGIONS[r][c + 1] !== reg) cell.classList.add("b-right");
        if (r < CHIIDOKU_N - 1 && CHIIDOKU_REGIONS[r + 1][c] !== reg) cell.classList.add("b-bottom");
        if (c > 0 && CHIIDOKU_REGIONS[r][c - 1] !== reg) cell.classList.add("b-left");

        if (conflicts.has(key)) cell.classList.add("is-conflict");
        if (val === 2) cell.classList.add("is-correct");
        if (chiidokuWrongKey === key) cell.classList.add("is-wrong-flash");
        if (chiidokuSolved && val === 2) cell.classList.add("is-win-pop");

        if (val === 2) {
          const img = document.createElement("img");
          img.src = "assets/cinna-happy.png";
          img.alt = "Cinnamoroll correcto";
          img.className = "chiidoku-cinna";
          cell.appendChild(img);
          const ok = document.createElement("span");
          ok.className = "chiidoku-ok-badge";
          ok.textContent = "✓";
          cell.appendChild(ok);
        } else if (val === 1) {
          const mk = document.createElement("span");
          mk.className = "chiidoku-mark-x";
          mk.textContent = "✕";
          cell.appendChild(mk);
        } else if (autoElim.has(key)) {
          const dot = document.createElement("span");
          dot.className = "chiidoku-auto-dot";
          cell.appendChild(dot);
        }

        cell.addEventListener("click", () => {
          if (chiidokuSolved || chiidokuGameOver) return;
          // Si ya está correcto y fijado, no se borra por accidente!
          if (chiidokuGrid[r][c] === 2) {
            playTone(880, 0.06, "sine", 0.04);
            return;
          }
          // 1° toque en vacío -> marca ✕ sin riesgo de perder vida
          if (chiidokuGrid[r][c] === 0) {
            chiidokuGrid[r][c] = 1;
            playTone(520, 0.05, "sine", 0.035);
            renderChiidoku();
            return;
          }
          // 2° toque (sobre ✕) -> intenta colocar a Cinnamoroll y valida al instante!
          if (CHIIDOKU_SOLUTION[r] === c) {
            chiidokuGrid[r][c] = 2;
            sfxChiidokuRight();
            const stOk = $("chiidoku-status");
            const countNow = getChiidokuState().placed.length;
            if (stOk && countNow < CHIIDOKU_N) {
              stOk.className = "chiidoku-status is-win";
              stOk.textContent = `¡Súper bien! Ese Cinnamoroll SÍ va ahí ✨ (${countNow} / ${CHIIDOKU_N})`;
            }
            updateChiidokuHud();
            checkChiidokuProgress();
          } else {
            // Lugar incorrecto: avisa al instante, marca ✕ y quita 1 vida
            chiidokuGrid[r][c] = 1;
            const lostIdx = chiidokuLives - 1;
            chiidokuLives = Math.max(0, chiidokuLives - 1);
            chiidokuWrongKey = key;
            sfxChiidokuWrong();
            if (chiidokuWrongTimer) clearTimeout(chiidokuWrongTimer);
            chiidokuWrongTimer = setTimeout(() => {
              chiidokuWrongKey = null;
              renderChiidoku();
            }, 520);

            const stErr = $("chiidoku-status");
            if (chiidokuLives <= 0) {
              chiidokuGameOver = true;
              if (stErr) {
                stErr.className = "chiidoku-status is-error";
                stErr.textContent = "¡Te quedaste sin vidas, preciosa! No pasa nada, dale a Reintentar ♡";
              }
            } else if (stErr) {
              stErr.className = "chiidoku-status is-error";
              stErr.textContent = `¡Ups! Ahí NO va Cinnamoroll ♡ Te quedan ${chiidokuLives} ${chiidokuLives === 1 ? "vida" : "vidas"}`;
            }
            renderChiidoku(lostIdx);
          }
        });

        cell.addEventListener("contextmenu", (ev) => {
          ev.preventDefault();
          if (chiidokuSolved || chiidokuGameOver || chiidokuGrid[r][c] === 2) return;
          chiidokuGrid[r][c] = chiidokuGrid[r][c] === 1 ? 0 : 1;
          playTone(500, 0.05, "sine", 0.035);
          renderChiidoku();
        });

        board.appendChild(cell);
      }
    }

    updateChiidokuHud(lostHeartIdx);
  }

  function checkChiidokuProgress() {
    const { placed, conflicts } = getChiidokuState();
    if (placed.length === CHIIDOKU_N && conflicts.size === 0) {
      chiidokuSolved = true;
      renderChiidoku();
      const st = $("chiidoku-status");
      if (st) {
        st.className = "chiidoku-status is-win";
        st.textContent = "¡LO LOGRASTE PRECIOSA! ✨ Desbloqueando tu regalito secreto...";
      }
      sfxWin();
      setTimeout(() => {
        showSecretGiftPhase();
      }, 1050);
    } else {
      renderChiidoku();
    }
  }

  function giveChiidokuHint() {
    if (chiidokuSolved || chiidokuGameOver) return;
    for (let r = 0; r < CHIIDOKU_N; r += 1) {
      const targetC = CHIIDOKU_SOLUTION[r];
      if (chiidokuGrid[r][targetC] !== 2) {
        chiidokuGrid[r][targetC] = 2;
        sfxChiidokuRight();
        const stH = $("chiidoku-status");
        const countNow = getChiidokuState().placed.length;
        if (stH && countNow < CHIIDOKU_N) {
          stH.className = "chiidoku-status is-win";
          stH.textContent = `💡 ¡Pista colocada! Llevas ${countNow} / ${CHIIDOKU_N} ✨`;
        }
        updateChiidokuHud();
        checkChiidokuProgress();
        return;
      }
    }
  }

  function spawnGiftConfettiBurst({ count = 16, spread = 95, mini = false } = {}) {
    const layer = $("secret-gift-confetti");
    if (!layer) return;
    const colors = ["#ff9ebb", "#8ac6f5", "#ffe077", "#d8b4fe", "#ffbdd7", "#ffffff"];
    const shapes = ["♡", "✦", "★", ""];
    for (let i = 0; i < count; i += 1) {
      const el = document.createElement("span");
      el.className = "sg-confetti-piece";
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = (mini ? 48 : 85) + Math.random() * spread;
      const dx = Math.round(Math.cos(ang) * dist);
      const dy = Math.round(Math.sin(ang) * dist - (mini ? 18 : 24));
      const sym = shapes[i % shapes.length];
      if (sym) {
        el.textContent = sym;
        el.style.setProperty("--scol", "transparent");
        el.style.color = colors[i % colors.length];
        el.style.setProperty("--sfs", `${mini ? 13 : 16 + Math.round(Math.random() * 8)}px`);
      } else {
        el.style.setProperty("--scol", colors[i % colors.length]);
        el.style.setProperty("--sw", `${mini ? 7 : 9 + Math.round(Math.random() * 6)}px`);
        el.style.setProperty("--sh", `${mini ? 7 : 6 + Math.round(Math.random() * 7)}px`);
        el.style.setProperty("--srad", i % 2 === 0 ? "50%" : "2px");
      }
      el.style.setProperty("--dx", `${dx}px`);
      el.style.setProperty("--dy", `${dy}px`);
      el.style.setProperty("--rot", `${Math.round((Math.random() - 0.5) * 720)}deg`);
      el.style.setProperty("--sdur", `${mini ? 0.85 : 1.15 + Math.random() * 0.45}s`);
      layer.appendChild(el);
      setTimeout(() => el.remove(), 1700);
    }
  }

  function stopGiftPulse() {
    if (giftPulseInterval) {
      clearInterval(giftPulseInterval);
      giftPulseInterval = null;
    }
  }

  function showSecretGiftPhase() {
    const pGame = $("secret-phase-game");
    const pGift = $("secret-phase-gift");
    const giftBtn = $("secret-gift-btn");
    if (pGame) pGame.hidden = true;
    if (pGift) pGift.hidden = false;
    if (giftBtn) giftBtn.classList.remove("is-opening");

    // Cada 1 segundo acompaña la vibración del regalito con chispitas de confeti!
    stopGiftPulse();
    spawnGiftConfettiBurst({ count: 14, spread: 68, mini: true });
    giftPulseInterval = setInterval(() => {
      spawnGiftConfettiBurst({ count: 10, spread: 62, mini: true });
    }, 1000);
  }

  function populateCinemaSky() {
    const starsWrap = $("cinema-stars");
    const fliesWrap = $("cinema-fireflies");
    if (starsWrap && !starsWrap.children.length) {
      for (let i = 0; i < 65; i += 1) {
        const s = document.createElement("span");
        s.className = "c-star";
        s.style.left = `${(Math.random() * 100).toFixed(2)}%`;
        s.style.top = `${(Math.random() * 100).toFixed(2)}%`;
        s.style.setProperty("--sz", `${(1.8 + Math.random() * 2.8).toFixed(1)}px`);
        s.style.setProperty("--dur", `${(2.2 + Math.random() * 3.4).toFixed(2)}s`);
        s.style.setProperty("--del", `${(Math.random() * 3).toFixed(2)}s`);
        starsWrap.appendChild(s);
      }
    }
    if (fliesWrap && !fliesWrap.children.length) {
      for (let i = 0; i < 22; i += 1) {
        const f = document.createElement("span");
        f.className = "c-firefly";
        f.style.left = `${(6 + Math.random() * 88).toFixed(2)}%`;
        f.style.top = `${(35 + Math.random() * 60).toFixed(2)}%`;
        f.style.setProperty("--sz", `${(4 + Math.random() * 5).toFixed(1)}px`);
        f.style.setProperty("--fx", `${Math.round((Math.random() - 0.5) * 90)}px`);
        f.style.setProperty("--dur", `${(7 + Math.random() * 6).toFixed(2)}s`);
        f.style.setProperty("--del", `${(Math.random() * 5).toFixed(2)}s`);
        fliesWrap.appendChild(f);
      }
    }
  }

  function clearCinemaTimers() {
    cinemaTimers.forEach((t) => clearTimeout(t));
    cinemaTimers = [];
    if (evangelineFadeTimer) {
      clearInterval(evangelineFadeTimer);
      evangelineFadeTimer = null;
    }
  }

  function startSecretCinema() {
    clearCinemaTimers();
    stopGiftPulse();
    closeDialogClean($("secret-dialog"));

    // Pausar la música de cumpleaños para que la escena y la cajita musical real brillen
    if (bdayAudio && !bdayAudio.paused) {
      bdayAudio.pause();
      updateBdayUi();
    }

    const cinema = $("secret-cinema");
    const story = $("cinema-story");
    const finale = $("cinema-finale");
    const nextBtn = $("btn-cinema-evangeline");
    if (!cinema) return;

    populateCinemaSky();
    if (story) story.hidden = false;
    if (finale) finale.hidden = true;
    if (nextBtn) nextBtn.hidden = true;

    const lines = cinema.querySelectorAll(".cinema-line");
    lines.forEach((ln) => ln.classList.remove("is-shown"));
    cinema.hidden = false;

    lines.forEach((ln) => {
      const delay = Number(ln.dataset.delay || 0);
      const t = setTimeout(() => {
        ln.classList.add("is-shown");
        playTone(659.25 + delay * 0.012, 0.14, "sine", 0.028);
      }, delay);
      cinemaTimers.push(t);
    });

    const tBtn = setTimeout(() => {
      if (nextBtn) nextBtn.hidden = false;
    }, 16800);
    cinemaTimers.push(tBtn);
  }

  function startEvangelineFinale() {
    clearCinemaTimers();
    const story = $("cinema-story");
    const finale = $("cinema-finale");
    const evAudio = $("evangeline-audio");

    if (bdayAudio && !bdayAudio.paused) {
      bdayAudio.pause();
      updateBdayUi();
    }
    if (story) story.hidden = true;
    if (finale) finale.hidden = false;

    if (evAudio) {
      try {
        evAudio.currentTime = 0;
        evAudio.volume = 0.02;
        const p = evAudio.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
        evangelineFadeTimer = setInterval(() => {
          if (evAudio.volume < 0.72) {
            evAudio.volume = Math.min(0.72, evAudio.volume + 0.035);
          } else {
            clearInterval(evangelineFadeTimer);
            evangelineFadeTimer = null;
          }
        }, 120);
      } catch {
        // Ignorar si autoplay falla
      }
    }
  }

  function closeSecretCinema() {
    clearCinemaTimers();
    const cinema = $("secret-cinema");
    const evAudio = $("evangeline-audio");
    if (evAudio) {
      evAudio.pause();
      evAudio.currentTime = 0;
    }
    if (cinema) cinema.hidden = true;
  }

  function openSecretDialogFromCinna() {
    const dlg = $("secret-dialog");
    const shell = $("secret-modal-shell");
    const bgCinna = $("secret-bg-cinna");
    if (!dlg || !shell) return;

    const pGame = $("secret-phase-game");
    const pGift = $("secret-phase-gift");
    if (pGame) pGame.hidden = false;
    if (pGift) pGift.hidden = true;
    stopGiftPulse();
    resetChiidoku();

    if (bgCinna) {
      const rect = bgCinna.getBoundingClientRect();
      const dx = Math.round(rect.left + rect.width / 2 - window.innerWidth / 2);
      const dy = Math.round(rect.top + rect.height / 2 - window.innerHeight / 2);
      shell.style.setProperty("--origin-dx", `${dx}px`);
      shell.style.setProperty("--origin-dy", `${dy}px`);
    }

    shell.classList.remove("is-blooming");
    if (typeof dlg.showModal === "function") {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute("open", "open");
    }
    void shell.offsetWidth;
    shell.classList.add("is-blooming");
  }

  function initSecretEasterEgg() {
    const bgCinna = $("secret-bg-cinna");
    const dlg = $("secret-dialog");
    const closeBtn = $("secret-close-btn");
    const autoBtn = $("chiidoku-auto-btn");
    const hintBtn = $("chiidoku-hint-btn");
    const resetBtn = $("chiidoku-reset-btn");
    const giftBtn = $("secret-gift-btn");
    const btnEvangeline = $("btn-cinema-evangeline");
    const btnCinemaExit = $("btn-cinema-exit");

    if (bgCinna) {
      bgCinna.addEventListener("click", () => {
        secretTapCount += 1;
        if (secretCalmTimer) clearTimeout(secretCalmTimer);

        sfxSecretTap(secretTapCount);
        spawnSecretBgPuff(secretTapCount);

        const nextOp = Math.min(1, 0.44 + secretTapCount * 0.105);
        bgCinna.style.opacity = String(nextOp);
        bgCinna.classList.remove("is-tapped");
        void bgCinna.offsetWidth;
        bgCinna.classList.add("is-tapped");

        if (secretTapCount >= 4) {
          bgCinna.classList.add("is-excited");
        }

        if (secretTapCount >= 6) {
          secretTapCount = 0;
          setTimeout(() => {
            bgCinna.classList.remove("is-excited", "is-tapped");
            bgCinna.style.opacity = "";
            openSecretDialogFromCinna();
          }, 260);
          return;
        }

        secretCalmTimer = setTimeout(() => {
          secretTapCount = 0;
          bgCinna.classList.remove("is-excited", "is-tapped");
          bgCinna.style.opacity = "";
        }, 8000);
      });
    }

    closeBtn?.addEventListener("click", () => {
      sfxClick();
      stopGiftPulse();
      closeDialogClean(dlg);
    });

    autoBtn?.addEventListener("click", () => {
      sfxClick();
      chiidokuAutoX = !chiidokuAutoX;
      autoBtn.classList.toggle("is-on", chiidokuAutoX);
      autoBtn.textContent = chiidokuAutoX ? "✨ Auto-✕: ON" : "Auto-✕: OFF";
      renderChiidoku();
    });

    hintBtn?.addEventListener("click", () => {
      giveChiidokuHint();
    });

    resetBtn?.addEventListener("click", () => {
      sfxClick();
      resetChiidoku();
    });

    $("chiidoku-retry-btn")?.addEventListener("click", () => {
      sfxClick();
      resetChiidoku();
    });

    giftBtn?.addEventListener("click", () => {
      if (giftBtn.classList.contains("is-opening")) return;
      stopGiftPulse();
      giftBtn.classList.add("is-opening");
      sfxConfettiExplosion();
      spawnGiftConfettiBurst({ count: 78, spread: 210, mini: false });
      setTimeout(() => {
        startSecretCinema();
      }, 1150);
    });

    btnEvangeline?.addEventListener("click", () => {
      startEvangelineFinale();
    });

    btnCinemaExit?.addEventListener("click", () => {
      sfxClick();
      closeSecretCinema();
    });
  }

  // =========================================================
  // INICIALIZACIÓN
  // =========================================================
  function init() {
    loadState();
    aplicarConfig();
    initBirthdayPlayer();
    initSpotifyIntegration();
    bindEvents();
    initSecretEasterEgg();
    refreshGachaAll();
    mostrarPantalla("screen-portada");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
