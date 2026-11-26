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
        status.textContent = "Sonando 🎂";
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
  // INICIALIZACIÓN
  // =========================================================
  function init() {
    loadState();
    aplicarConfig();
    initBirthdayPlayer();
    initSpotifyIntegration();
    bindEvents();
    refreshGachaAll();
    mostrarPantalla("screen-portada");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
