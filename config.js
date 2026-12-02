/**
 * ============================================================
 *  CONFIGURACIÓN DE LA SORPRESA CINNAMOROLL (GACHAPÓN)
 *  Edita aquí textos, regalos #1-#6, tu playlist y tus fotos.
 * ============================================================
 */
window.SORPRESA_CONFIG = {
  // 0. REPRODUCTOR INDEPENDIENTE AL INICIAR ("Feliz en tu día")
  musicaFondo: {
    activa: true,
    titulo: "Feliz en tu día",
    subtitulo: "Canción de cumpleaños 🎂",
    archivo: "assets/musica/feliz_en_tu_dia.mp3",
    volumen: 0.42,
  },

  // 1. PORTADA Y PANTALLA "DI QUE SÍ"
  portada: {
    titulo: "FELIZ CUMPLEAÑOS PRECIOSA",
    subtitulo: "¿QUIERES VER TU SORPRESA?",
    botonNo: "NO GRACIAS",
    botonSi: "SI PORFAVOR",
  },

  suplica: {
    titulo: "POR FAVOR, TE GUSTARA!!",
    subtitulo: "DI QUE SI PORFAVOR",
    botonSi: "SI ♡",
  },

  // 2. GACHAPÓN INTERACTIVO (100% sorpresa: cada paquete se encuentra por el color y diseño de su papel de regalo)
  gacha: {
    titulo: "GACHAPÓN DE CINNAMOROLL",
    subtitulo: "GIRA LA MANIJA, RASPA Y ENCUENTRA CADA REGALO POR SU PAPEL",
    ordenAleatorio: false, // false = salen #1 -> #2 -> #3 -> #4 -> #5 -> #6 (dorada al final)
    regalos: [
      {
        numero: 1,
        icono: "🎁",
        nombre: "¡Sorpresa #1!",
        nombreVitrina: "Papel Lila ✓",
        colorCapsula: "#dcd0ff",
        pista: "¡Primera sorpresa! Busca el paquetito de papel LILA con lazos y moneditas estrella 🎀 Ábrelo primero y cuando veas qué es, toca el botón de abajo ✨",
        desbloqueaSeccion: "screen-frases",
        textoBotonSeccion: "Ver cositas para ti 💬",
      },
      {
        numero: 2,
        icono: "🎧",
        nombre: "¡Sorpresa #2!",
        nombreVitrina: "Papel Blanco ✓",
        colorCapsula: "#fff6eb",
        pista: "¡Siguiente turno! Ahora busca el paquete de papel BLANCO con Cinnamoroll usando audífonos, cassettes y notas musicales 🎶 Te va a servir justo para disfrutar la sorpresa de abajo ♡",
        desbloqueaSeccion: "screen-playlist",
        textoBotonSeccion: "Abrir nuestra playlist 🎵",
      },
      {
        numero: 3,
        icono: "🍓",
        nombre: "¡Sorpresa #3!",
        nombreVitrina: "Papel Sakura ✓",
        colorCapsula: "#ffd4e5",
        pista: "¡Hora de algo súper cute! Busca el paquete de papel ROSA SAKURA con postres y flores 🌸 Algo lindo y práctico para tus almuerzos y días bonitos ✨",
        desbloqueaSeccion: null,
        textoBotonSeccion: "",
      },
      {
        numero: 4,
        icono: "🚆",
        nombre: "¡Sorpresa #4!",
        nombreVitrina: "Papel Celeste ✓",
        colorCapsula: "#bce4ff",
        pista: "¡Prepárate para viajar! Busca el paquete de papel CELESTE con trencitos y nubes ☁️ Te va a acompañar en nuestras próximas salidas y aventuras juntos por Lima 💙",
        desbloqueaSeccion: "screen-fotos",
        textoBotonSeccion: "Ver nuestras fotos 📸",
      },
      {
        numero: 5,
        icono: "🎮",
        nombre: "¡Sorpresa #5!",
        nombreVitrina: "Papel Durazno ✓",
        colorCapsula: "#ffe0c2",
        pista: "¡Modo chill activado! Busca el paquete de papel DURAZNO con controles gamer y notas musicales 🎵 Algo súper bonito para acompañarte mientras juegas o escuchas música 💫",
        desbloqueaSeccion: null,
        textoBotonSeccion: "",
      },
      {
        numero: 6,
        icono: "💞",
        nombre: "¡Sorpresa #6 (Para los dos)!",
        nombreVitrina: "Papel Beige ✓",
        colorCapsula: "#f3e6d8",
        pista: "¡Penúltima sorpresa! Busca el paquete de papel BEIGE con libretitas, cámaras polaroid y cartitas 📸 En realidad es para los dos, porque vamos a llenar muchísimos recuerdos y citas nuevas juntos ♡",
        desbloqueaSeccion: null,
        textoBotonSeccion: "",
      },
      {
        numero: 7,
        icono: "👑",
        nombre: "¡Gran Sorpresa Final!",
        nombreVitrina: "Papel Dorado ✓",
        colorCapsula: "#ffe478",
        esDorada: true,
        pista: "¡NIVEL FINAL DESBLOQUEADO! Busca el paquete de papel DORADO con coronitas y diamantes 👑 Ábrelo y póntelo antes de leer tu última sorpresa ✨",
        desbloqueaSeccion: "screen-carta",
        textoBotonSeccion: "Leer tu cartita 💌",
      },
    ],
  },

  // 3. SECCIÓN: "TODO ESTO ES PARA TI AMOR" (8 sobres-promesa interactivos)
  frases: {
    titulo: "TODO ESTO ES PARA TI AMOR",
    subtitulo: "TOCA CADA SOBRECITO PARA ABRIR LO QUE TE ENTREGO ♡",
    mensajeFinal: "💖 Todo esto es tuyo, hoy y siempre mi amor 💖",
    izquierda: [
      {
        icono: "💗",
        titulo: "Mi corazón",
        texto: "Te entrego mi corazón con todo el amor que tiene.",
        acento: "#ffd6e6",
      },
      {
        icono: "🎀",
        titulo: "Mi cariño",
        texto: "Te entrego mi cariño, y nadie más tendrá el trato que te doy.",
        acento: "#ffe4f0",
      },
      {
        icono: "😊",
        titulo: "Mis sonrisas",
        texto: "Te entrego mis sonrisas, porque eres la dueña y razón de ellas.",
        acento: "#fff0c4",
      },
      {
        icono: "⏳",
        titulo: "Mi tiempo",
        texto: "Te entrego mi tiempo para así disfrutar cada momento juntos.",
        acento: "#d4eeff",
      },
    ],
    derecha: [
      {
        icono: "🧸",
        titulo: "Mi niño interno",
        texto: "Te entrego mi niño interno, porque contigo vuelve mi auténtica felicidad.",
        acento: "#e6dcff",
      },
      {
        icono: "☁️",
        titulo: "Mis sueños",
        texto: "Te entrego mis sueños, porque sueño una vida contigo.",
        acento: "#d9f6ec",
      },
      {
        icono: "🌸",
        titulo: "Mi vida",
        texto: "Te entrego mi vida, ya que la vida es bella junto a ti.",
        acento: "#ffe0d4",
      },
      {
        icono: "✨",
        titulo: "Mi futuro",
        texto: "Te entrego mi futuro, porque no hay futuro más bonito que cuando estoy junto a ti.",
        acento: "#fff4b8",
      },
    ],
  },

  // 4. SECCIÓN: "NUESTRA PLAYLIST" (Spotify oficial con marco Cinnamoroll)
  playlist: {
    titulo: "NUESTRA PLAYLIST",
    nombrePlaylist: "Cinnamoroll Love Mix ♡",
    autorPlaylist: "Hecha para Shantall",
    spotifyUrl: "https://open.spotify.com/playlist/5haclhLe0H2Afya9vy8H5o?si=ad5c87367fc74378",
    dedicatoria: `Te dedico esta playlist porque cada canción me hace pensar en ti y en todo lo que siento cuando estamos juntos. Hay canciones que me recuerdan momentos, otras que simplemente tienen una sensación que me transmiten y algunas que sentía que dicen cosas que a veces no sé cómo expresar con palabras.

Quise reunirlas todas aquí para que, cuando las escuches, puedas sentir aunque sea un poquito de todo el cariño que tengo por ti. Espero que cada canción te recuerde lo especial que eres para mí y que, de alguna manera, esta playlist se convierta en un pequeño pedacito de nosotros.`,
  },

  // 5. SECCIÓN: "MIS FOTOS FAVORITAS" (9 Polaroids con nuestras fotos + ilustración especial)
  fotos: {
    titulo: "MIS FOTOS FAVORITAS",
    items: [
      { src: "assets/fotos/foto1.jpg", caption: "Nosotros + nuestros bebés ♡", fecha: "Edición Especial" },
      { src: "assets/fotos/foto2.jpg", caption: "Adoro tu sonrisa ✨", fecha: "Juntitos" },
      { src: "assets/fotos/foto3.jpg", caption: "Un besito que vale mil ♡", fecha: "Mi princesa" },
      { src: "assets/fotos/foto4.jpg", caption: "Me encantas, preciosa ☁️", fecha: "Risas juntos" },
      { src: "assets/fotos/foto5.jpg", caption: "Si nos hubiéramos conocido chiquitos 💗", fecha: "Pequeñitos" },
      { src: "assets/fotos/foto6.jpg", caption: "Eres mi lugar feliz 💗", fecha: "21:22 ♡" },
      { src: "assets/fotos/foto7.jpg", caption: "Cada momento contigo ☆", fecha: "21:20 ♡" },
      { src: "assets/fotos/foto8.jpg", caption: "Siempre cerquita de ti ☁️", fecha: "Nosotros" },
      { src: "assets/fotos/foto9.jpg", caption: "Hasta en Roblox juntitos 🎮", fecha: "Solo tú y yo" },
    ],
  },

  // 6. SECCIÓN: "TE DEDICO ESTO MI NIÑA" (se queda así por ahora)
  carta: {
    titulo: "TE DEDICO ESTO MI NIÑA",
    izquierda: `Te amo porque contigo puedo ser yo mismo, sin miedo a mostrar lo que siento, mis alegrías, mis inseguridades y hasta esos pequeños detalles que quizá para los demás no significan nada, pero que contigo se sienten diferentes.

Te amo por la forma en la que llegaste a mi vida y, poco a poco, te convertiste en alguien tan importante para mí que ahora es imposible imaginar mis días sin pensar en ti.`,
    derecha: `Te amo porque haces que mi corazón se sienta tranquilo, que mis ratos felices duren más y que cuando pienso en el futuro, inevitablemente aparezcas en mis pensamientos. Porque me gusta imaginar nuevos recuerdos a tu lado, compartir momentos, crear juntos y seguir conociéndonos cada día un poco más.

Quizá nunca encuentre las palabras exactas para explicar todo lo que siento por ti, porque lo que me haces vivir es mucho más grande que cualquier texto. Solo quiero que sepas que eres una persona muy especial para mí, que valoro cada momento contigo y que agradezco mucho haberte encontrado.`,
  },

  // 7. ALERTA FINAL + ITINERARIO DE CUMPLEAÑOS (se desbloquea al completar los 7 gachapones)
  itinerarioFinal: {
    badgeAlerta: "🚨 ALERTA FINAL DESBLOQUEADA 🚨",
    tituloAlerta: "¡ESPERA, PRINCESA! 👑",
    textoAlerta:
      "Ya abriste tus 7 regalitos... ¡pero tu cumpleaños recién comienza! Hoy tenemos una misión secreta juntos que sigue justo después de esto ♡",
    botonRevelar: "🎟️ VER NUESTRO PLAN DE HOY ✨",
    tituloPase: "PASE VIP DE CUMPLEAÑOS",
    subtituloPase: "VÁLIDO PARA HOY · CON TODO MI AMOR ♡",
    paradas: [
      {
        etiqueta: "PARADA 1 · TARDE DE PLAYITA",
        icono: "🏖️",
        lugar: "Playita en Miraflores (Makaha / Waikiki)",
        descripcion:
          "¡Apenas terminemos aquí nos vamos a la playa! Brisa del mar, caminar juntitos por la orilla, fotos bonitas en el malecón y un atardecer inolvidable 🌊☀️📸",
      },
      {
        etiqueta: "PARADA 2 · FESTÍN ILIMITADO",
        icono: "🍣",
        lugar: "Barra Libre de Makis",
        descripcion:
          "Y para cerrar con broche de oro... ¡TODOS los makis que quieras comer en barra libre! Makis ilimitados de todos los sabores, piqueos y bebidas para celebrar como te mereces 🥢✨",
      },
    ],
    conector: "✨ y después de la playita y el atardecer... ✨",
    notaFinal: "¡Prepárate para la brisa del mar y guarda espacio para esa barra libre de makis! ♡",
    botonAceptar: "💖 ¡ACEPTO LA CITA! (Sellar Pase VIP)",
    botonAceptado: "🥰 ¡Pase sellado! ¡Ahora sí, vámonos de cita! 💙",
    textoSello: "✅ CITA CONFIRMADA · ¡VÁMONOS! ♡",
  },
};
