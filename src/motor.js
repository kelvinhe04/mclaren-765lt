// Sonido del motor: una grabación real (CC0) y, para la carrera, un trozo de ella en bucle con el tono atado a las revoluciones.
export function creaMotor() {
  let ctx, buf, sale, ana, datos, bucle, gan, unico, cargando, mudo = false;
  async function abre() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      sale = ctx.createGain(); sale.gain.value = mudo ? 0 : .9; const comp = ctx.createDynamicsCompressor(); ana = ctx.createAnalyser(); ana.fftSize = 2048; datos = new Float32Array(2048);
      ana.connect(comp); comp.connect(sale); sale.connect(ctx.destination);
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
  return {
    async acelera() { await abre(); unico?.stop(); unico = ctx.createBufferSource(); unico.buffer = buf; unico.connect(ana); unico.start(); const yo = unico; return new Promise(r => { yo.onended = () => { if (unico === yo) unico = null; r(); }; }); },
    async corre() { await abre(); if (bucle) return; bucle = ctx.createBufferSource(); bucle.buffer = trozo(1.75, .6, .12); bucle.loop = true; gan = ctx.createGain(); gan.gain.value = 0; bucle.connect(gan); gan.connect(ana); bucle.start(); },
    tono(rpm, carga) { if (!bucle) return; const t = ctx.currentTime; bucle.playbackRate.setTargetAtTime(.45 + rpm * 1.05, t, .025); gan.gain.setTargetAtTime(.25 + carga * .75, t, .04); },
    calla() { if (bucle) { gan.gain.setTargetAtTime(0, ctx.currentTime, .12); bucle.stop(ctx.currentTime + .6); bucle = null; } if (unico) { unico.stop(); unico = null; } },
    nivel() { if (!ana || (!unico && !bucle)) return 0; ana.getFloatTimeDomainData(datos); let s = 0; for (const v of datos) s += v * v; return Math.sqrt(s / datos.length); },
    silencia(v) { mudo = v; if (sale) sale.gain.setTargetAtTime(v ? 0 : .9, ctx.currentTime, .03); },
  };
}
