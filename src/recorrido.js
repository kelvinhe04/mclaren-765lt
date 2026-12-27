// El recorrido: qué muestra la escena en cada punto de cada sección.
// Cada clave es [sección, fracción, valores]; entre claves se interpola con una curva
// que no se pasa de largo, así que dos claves iguales seguidas dejan la imagen quieta.
const cam = (p, t, fov, sx = 0, sy = 0) => ({ px: p[0], py: p[1], pz: p[2], tx: t[0], ty: t[1], tz: t[2], fov, sx, sy });

export const PORTADA = cam([4.9, .95, 6.4], [.1, .62, 0], 28, 0, -.085);
export const CLAVES = [
  ['portada', 0, { ...PORTADA, puertas: 1, grande: 1, noche: 0, faros: .25, explota: 0, texto: 0, textoLargo: .1, aleron: 0, carriles: 0, traseras: 0, aire: 0, disco: 0, subeGrande: 0, exposicion: 1 }],
  ['portada', .35, { ...PORTADA, subeGrande: .6 }],
  ['portada', .8, { grande: 1, subeGrande: 4 }], ['portada', 1, { grande: 0 }],

  ['interior', 0, cam([3.1, 1.12, 2.0], [.25, .85, .05], 36)],
  ['interior', .22, cam([1.25, 1.0, -.22], [.1, .78, .25], 58)],
  ['interior', .38, cam([.37, 1.0, -.12], [.26, .80, .8], 68, -.13, .0)],
  ['interior', .68, cam([.28, 1.0, -.16], [.04, .78, .8], 68, -.13, .0)],
  ['interior', .84, cam([-1.35, 1.04, -.25], [-.05, .78, .12], 56)],
  ['interior', .02, { exposicion: 1 }], ['interior', .24, { exposicion: 1.7 }], ['interior', .8, { puertas: 1, faros: .25, exposicion: 1.7 }], // dentro, la cámara se abre como en una foto de cabina

  ['longtail', 0, cam([-4.4, 1.25, .4], [0, .6, .05], 36)], ['longtail', 0, { texto: 0, exposicion: 1 }],
  ['longtail', .14, { puertas: 0, texto: 0, textoLargo: .1 }],
  ['longtail', .26, { ...cam([-7.4, 2.35, .15], [-.75, .3, .05], 36, 0, -.12), texto: 1 }],
  ['longtail', .72, { ...cam([-7.4, 2.35, -.1], [-.75, .3, -.05], 36, 0, -.12), texto: 1, textoLargo: 1 }],
  ['longtail', .8, { explota: 0, noche: 0 }], ['longtail', .95, { texto: 0 }],

  ['peso', .02, cam([-6.0, 1.8, 3.4], [0, .7, 0], 34)],
  ['peso', .12, { noche: 1, traseras: 0 }],
  ['peso', .3, { ...cam([-6.6, 3.0, 6.0], [0, .85, .1], 42, -.17), explota: 1 }],
  ['peso', .74, { ...cam([-7.6, 2.6, 4.6], [0, .85, .1], 42, -.17), explota: 1 }],
  ['peso', .96, { explota: 0 }],

  ['motor', 0, cam([-5.4, 1.5, -2.6], [0, .7, -.7], 32)], ['motor', .02, { traseras: 0 }],
  ['motor', .22, { ...cam([-1.75, 1.22, -5.6], [0, .66, -1.7], 31, .215, .02), traseras: 1, faros: .25 }],
  ['motor', .85, { ...cam([-1.2, 1.12, -5.75], [0, .66, -1.7], 31, .215, .02), traseras: 1, carriles: 0 }],

  ['salida', .1, { ...cam([0, 1.35, -7.4], [0, .78, 1.5], 38, 0, .06), carriles: 1, faros: 1, traseras: .55 }],
  ['salida', .88, { ...cam([0, 1.35, -7.4], [0, .78, 1.5], 38, 0, .06), carriles: 1, faros: 1, traseras: .55, aleron: 0, aire: 0 }],

  ['aire', .1, { ...cam([5.0, 1.75, -4.9], [0, .72, -.5], 38, -.2), aire: .62, carriles: 0, faros: .5, aleron: 1 }],
  ['aire', .42, { ...cam([5.5, 1.55, -4.2], [0, .72, -.5], 38, -.2), aire: .62, aleron: 1, disco: 0 }],
  ['aire', .54, { aire: 0 }],
  ['aire', .64, { ...cam([2.9, .62, 2.55], [.86, .36, 1.19], 23, .16), disco: 1 }],
  ['aire', .95, { ...cam([2.6, .5, 2.1], [.86, .36, 1.19], 23, .16), disco: 1, noche: 1 }],

  ['calle', .3, { noche: 1, disco: 0, faros: .5, traseras: .55, aleron: 1 }],
  ['calle', .6, { ...cam([5.6, 1.15, 5.6], [0, .58, 0], 27, 0, .055), noche: 0, faros: .4, traseras: 0, aleron: 0, puertas: 0 }],
  ['taller', 0, cam([5.6, 1.15, 5.6], [0, .58, 0], 27, 0, .055)],
  ['taller', .85, cam([5.6, 1.15, 5.6], [0, .58, 0], 27, 0, .055)],
  ['ficha', .1, { ...cam([0, 9.6, -.9], [0, 0, 0], 36, .23), puertas: 0, aleron: 0 }],
  ['ficha', 1, { ...cam([0, 9.6, -.4], [0, 0, 0], 34, .23) }],
];

// Encuadre propio de las pantallas verticales: cuánto sube la imagen (syP) y cuánto se aleja (zP)
for (const [id, a, b, syP, zP = 1] of [['portada', 0, .9, 0], ['interior', .2, .8, .01], ['longtail', .2, .82, .13], ['peso', .16, .9, .21, 1.32], ['motor', .16, .88, .2], ['salida', .1, .9, .06], ['aire', .1, .5, .17], ['aire', .62, .95, .15], ['calle', .6, 1, .27], ['taller', .1, .85, .27], ['ficha', .1, 1, .27]])
  CLAVES.push([id, a, { syP, zP }], [id, b, { syP, zP }]);

// Interpolación cúbica monótona (Fritsch-Carlson)
function pista(puntos) {
  const n = puntos.length, x = puntos.map(p => p[0]), y = puntos.map(p => p[1]), m = new Array(n).fill(0), d = [];
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i] || 1e-6));
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return s => {
    if (s <= x[0]) return y[0]; if (s >= x[n - 1]) return y[n - 1];
    let i = 0; while (s > x[i + 1]) i++;
    const h = x[i + 1] - x[i] || 1e-6, t = (s - x[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * y[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

export function creaRecorrido() {
  let pistas = {}, zonas = {};
  function mide() {
    zonas = {};
    for (const s of document.querySelectorAll('main > section')) zonas[s.id] = { y: s.offsetTop, h: s.offsetHeight, el: s };
    const datos = {};
    for (const [id, f, v] of CLAVES) { const z = zonas[id]; if (!z) continue; for (const k in v) (datos[k] ??= []).push([z.y + f * z.h, v[k]]); }
    pistas = {}; for (const k in datos) pistas[k] = pista(datos[k].sort((a, b) => a[0] - b[0]));
  }
  mide();
  return {
    mide, get zonas() { return zonas; },
    lee(s, e) { for (const k in pistas) e[k] = pistas[k](s); return e; },
    progreso(id, s) { const z = zonas[id]; return (s - z.y) / z.h; },
  };
}
