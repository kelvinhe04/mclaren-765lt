// Pantalla de carga. Vite la incrusta en el HTML para que se vea antes de que bajen los demás archivos.
// Dibuja el mismo encuadre de la portada (rótulo, carro y línea del piso), así que al terminar
// se funde con la escena 3D sin que nada se mueva de sitio.
// Todo se mueve solo con transform y opacity: sigue girando aunque el hilo principal esté compilando materiales.
(() => {
  const D = __DATOS__;
  const $ = s => document.querySelector(s), caja = $('#carga'), rotulo = $('#carga .rotulo'), quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PASO = 1.1, SUAVE = 'cubic-bezier(.35, .35, .45, 1)', pausa = ms => new Promise(r => setTimeout(r, ms));

  // Solo un enlace compartido a una sección se salta la entrada; al recargar, la portada empieza siempre desde el principio
  const seccion = location.hash.slice(1), enlace = !!seccion && seccion !== 'portada' && performance.getEntriesByType('navigation')[0]?.type !== 'reload';
  history.scrollRestoration = 'manual'; // si no, el navegador vuelve solo a la altura de antes
  if (seccion && !enlace) history.replaceState(null, '', location.pathname + location.search);
  const RITMO = enlace ? 1.2 : 3.4; // segundos que tarda como mínimo en ir de 000 a 765, aunque todo esté en caché

  // ---------- odómetro: tres tiras del 0 al 9, más otro 0 para dar la vuelta ----------
  const letra = (c, x, y) => `<path transform="translate(${x - D.letras[c].x[0]} ${y})" d="${D.letras[c].d}"/>`;
  const ruedas = [100, 10, 1].map((div, i) => {
    const [a, b] = D.cajas[i], w = b - a, col = document.createElement('div'); col.className = 'rueda'; col.style.cssText = `left:${a / D.ancho * 100}%;width:${w / D.ancho * 100}%`;
    col.innerHTML = `<svg viewBox="0 0 ${w} ${11 * PASO * D.alto}" preserveAspectRatio="none" style="height:${1100 * PASO}%">${Array.from({ length: 11 }, (_, n) => { const c = String(n % 10), [x0, x1] = D.letras[c].x; return letra(c, (w - x1 + x0) / 2, n * PASO * D.alto); }).join('')}</svg>`;
    rotulo.append(col); return { div, tira: col.firstChild, a0: 0, a1: 0, an: null };
  });
  const cola = document.createElement('div'), x3 = D.cajas[3][0]; cola.className = 'cola'; cola.style.cssText = `left:${x3 / D.ancho * 100}%;width:${(D.ancho - x3) / D.ancho * 100}%`;
  cola.innerHTML = `<svg viewBox="0 0 ${D.ancho - x3} ${D.alto}" preserveAspectRatio="none">${letra('L', 0, 0)}${letra('T', D.cajas[4][0] - x3, 0)}</svg>`; rotulo.append(cola);

  const y = p => `translate3d(0, ${-p / 11 * 100}%, 0)`;
  function gira(r, meta, seg, remate) {
    const ya = r.an ? r.a0 + (r.a1 - r.a0) * (r.an.effect.getComputedTiming().progress ?? 1) : r.a1; let a = ya; if (meta === r.a1 && !remate) return;
    const vueltas = Math.ceil(seg * 2.2); if (meta - a > vueltas * 10) a += Math.floor((meta - a) / 10 - vueltas) * 10; // más rápido que eso solo parpadea
    const largo = Math.max(meta - a, 1e-4), fin = remate ? .8 : 1, k = []; let base = Math.floor(a / 10) * 10; k.push({ offset: 0, transform: y(a - base) });
    for (; base + 10 < meta; base += 10) { const o = (base + 10 - a) / largo * fin; k.push({ offset: o, transform: y(10) }, { offset: o, transform: y(0) }); }
    if (remate) k.push({ offset: fin, transform: y(meta - base + .05) }); k.push({ offset: 1, transform: y(meta - base) });
    const an = r.tira.animate(k, { duration: quieto ? 0 : seg * 1000, easing: SUAVE, fill: 'forwards' }); r.an?.cancel(); Object.assign(r, { a0: a, a1: meta, an });
  }

  // ---------- encuadre: la misma cámara que PORTADA en recorrido.js y ajustaCamara en main.js ----------
  const O = [4.9, .95, 6.4], T = [.1, .62, 0], punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], uno = v => { const l = Math.hypot(...v); return v.map(c => c / l); };
  const frente = uno(T.map((v, i) => v - O[i])), der = uno([-frente[2], 0, frente[0]]), arr = [der[1] * frente[2] - der[2] * frente[1], der[2] * frente[0] - der[0] * frente[2], der[0] * frente[1] - der[1] * frente[0]];
  function encuadra() {
    const W = caja.clientWidth, H = caja.clientHeight, asp = W / H, angosta = asp < .95, tan = Math.tan(14 * Math.PI / 180) * Math.max(1, 1.55 / asp * (angosta ? .74 : 1)), f = H / 2 / tan, cx = W / 2, cy = H / 2 + (angosta ? 0 : .085 * H);
    const ve = q => { const d = q.map((v, i) => v - O[i]), z = punto(d, frente); return [cx + f * punto(d, der) / z, cy - f * punto(d, arr) / z]; }, px = v => v.toFixed(1) + 'px';
    // el rótulo, como planta() en escena.js: 30 m detrás del carro, 90 % del ancho, proporción 3,45
    const d = uno([T[0] - O[0], 0, T[2] - O[2]]), l = Math.hypot(T[0] - O[0], T[2] - O[2]), w = 2 * (l + 30) * tan * asp * .9, h = w / 3.45, esq = (u, v) => ve([T[0] + d[0] * 30 - d[2] * u * w, -.25 + h * v, T[2] + d[2] * 30 + d[0] * u * w]);
    const [x0, ya] = esq(-.4925, .985), [x1] = esq(.4925, .985), [x2, yb] = esq(-.4925, .015), [x4] = esq(.4925, .015);
    rotulo.style.cssText = `left:${px((x0 + x2) / 2)};top:${px(ya)};width:${px((x1 + x4 - x0 - x2) / 2)};height:${px(yb - ya)}`;
    const c = D.coche; $('#carga .coche').style.cssText = `left:${px(cx + c.x * f)};top:${px(cy + c.y * f)};width:${px(c.w * f)};height:${px(c.h * f)}`;
    // la línea amarilla del asfalto: z = 2,95 - 0,12 x, de 12 cm de ancho
    const borde = (x, k) => ve([x, 0, 2.95 - .12 * x + k * .062]).map(px).join(' '); caja.style.setProperty('--trazo', `polygon(${borde(-16, -1)}, ${borde(4.6, -1)}, ${borde(4.6, 1)}, ${borde(-16, 1)})`);
    caja.style.setProperty('--hor', px(ve([O[0] + d[0] * 1e4, O[1], O[2] + d[2] * 1e4])[1]));
  }
  encuadra(); addEventListener('resize', encuadra);

  // por dónde va de verdad lo que se ve: la meta puede ir muy por delante
  let v = 0, v0 = 0, ultimo = 0, compas; const visto = () => v0 + (v - v0) * (compas?.effect.getComputedTiming().progress ?? 1);
  const lleva = (nv, seg) => { v0 = visto(); v = nv; compas?.cancel(); compas = rotulo.animate([{}, {}], { duration: seg * 1000, easing: SUAVE, fill: 'forwards' }); };
  const pinta = seg => { caja.style.setProperty('--seg', (quieto ? 0 : seg) + 's'); caja.style.setProperty('--v', v); caja.setAttribute('aria-valuenow', Math.round(v * 100)); };
  window.carga = {
    enlace,
    // v: avance de 0 a 1; seg: cuánto se calcula que tarda en llegar; txt: qué está haciendo
    avance(nv, seg, txt) {
      if (txt) $('#carga .estado').textContent = txt; if (nv <= v || (!seg && performance.now() - ultimo < 120)) return;
      ultimo = performance.now(); seg = Math.max(seg ?? .7, (nv - visto()) * RITMO); lleva(nv, seg); const n = Math.round(v * 765); for (const r of ruedas) gira(r, Math.floor(n / r.div), seg); pinta(seg);
    },
    async fin(ya) {
      caja.classList.add('llena'); if (quieto || ya) { v = 1; ruedas.forEach(r => gira(r, Math.floor(765 / r.div), 0, true)); pinta(0); return; }
      const seg = Math.max(1, (1 - visto()) * RITMO); lleva(1, seg); pinta(seg); ruedas.forEach((r, i) => gira(r, Math.floor(765 / r.div), seg + i * .15, true));
      await pausa(seg * 1000 + 250); caja.classList.add('larga'); await pausa(enlace ? 500 : 1250);
    },
    quita() { removeEventListener('resize', encuadra); caja.remove(); },
  };
})();
