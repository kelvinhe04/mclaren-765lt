// Sonido del motor: dos trozos en bucle de una grabación real (CC0), ralentí y altas vueltas, con el tono atado a las revoluciones.
// Las detonaciones del escape son ruido generado aquí.
export function creaMotor() {
  let ctx, buf, sale, tope, filtro, capas, ruido, cargando, mudo = false;
  const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  async function abre() { // el navegador solo deja sonar después de un gesto
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      sale = ctx.createGain(); sale.gain.value = mudo ? 0 : .8; filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.Q.value = .4; const comp = ctx.createDynamicsCompressor();
      tope = ctx.createDynamicsCompressor(); tope.threshold.value = -9; tope.knee.value = 0; tope.ratio.value = 20; tope.attack.value = .001; tope.release.value = .09; // que las detonaciones no saturen
      filtro.connect(comp); comp.connect(tope); tope.connect(sale); sale.connect(ctx.destination);
      const n = Math.floor(ctx.sampleRate * .4), d = (ruido = ctx.createBuffer(1, n, ctx.sampleRate)).getChannelData(0); for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; d[i] = (Math.random() * 2 - 1) * (Math.exp(-t / .011) + .42 * Math.exp(-t / .055)) + .8 * Math.sin(2 * Math.PI * (52 * t + 1.6 * (1 - Math.exp(-t / .02)))) * Math.exp(-t / .04); }
      cargando = fetch('sonido/v8.mp3').then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => { buf = b; });
    }
    await Promise.all([ctx.resume(), cargando]);
  }
  function trozo(ini, dur, cruce) { // bucle sin costura
    const sr = buf.sampleRate, n = Math.floor(dur * sr), k = Math.floor(cruce * sr), o = Math.floor(ini * sr), s = buf.getChannelData(0), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = s[o + i];
    for (let i = 0; i < k; i++) { const t = i / k; d[n - k + i] = s[o + n - k + i] * Math.cos(t * Math.PI / 2) + s[o - k + i] * Math.sin(t * Math.PI / 2); }
    return b;
  }
  function capa(...a) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = trozo(...a); s.loop = true; g.gain.value = 0; s.connect(g); g.connect(filtro); s.start(); return { s, g }; }
  return {
    abre,
    // rpm: 0 apagado, 1 en el corte; carga: cuánto pisa el acelerador
    gira(rpm, carga) {
      if (!buf || ctx.state !== 'running') return; const t = ctx.currentTime;
      if (rpm <= 0) { if (capas) for (const { s, g } of capas) { g.gain.setTargetAtTime(0, t, .12); s.stop(t + .8); } capas = null; return; }
      const [bajo, alto] = capas ??= [capa(5.55, .5, .1), capa(1.75, .6, .12)], alta = suave(.13, .42, rpm);
      bajo.s.playbackRate.setTargetAtTime(.72 + rpm * 2.4, t, .03); bajo.g.gain.setTargetAtTime((1 - alta) * 2.6, t, .05);
      alto.s.playbackRate.setTargetAtTime(.45 + rpm * 1.05, t, .025); alto.g.gain.setTargetAtTime(alta * (.3 + .7 * carga), t, .04);
      filtro.frequency.setTargetAtTime(1100 + rpm * (2600 + 11000 * carga), t, .04);
    },
    estalla(f) {
      if (!ruido || ctx.state !== 'running') return; const s = ctx.createBufferSource(), g = ctx.createGain(), q = ctx.createBiquadFilter();
      s.buffer = ruido; s.playbackRate.value = 1.25 - f * .45 + Math.random() * .3; q.type = 'lowpass'; q.frequency.value = 900 + f * 3600; g.gain.value = .22 + f * .7; s.connect(q); q.connect(g); g.connect(tope); s.start();
    },
    silencia(v) { mudo = v; if (sale) sale.gain.setTargetAtTime(v ? 0 : .8, ctx.currentTime, .03); },
  };
}
