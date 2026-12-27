import '@fontsource-variable/anybody/standard.css';
import '@fontsource-variable/archivo/standard.css';
import './estilo.css';
import Lenis from 'lenis';
import gsap from 'gsap';
import * as THREE from 'three';
import { creaEscena } from './escena.js';
import { creaRecorrido, PORTADA } from './recorrido.js';
import { creaMotor } from './motor.js';
import { PINTURAS, PINZAS, RINES, pintura } from './materiales.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const limita = THREE.MathUtils.clamp, mezcla = THREE.MathUtils.lerp, suave = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
const es = (n, d = 0) => n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });

// ---------- carga ----------
// La pantalla de carga vive en carga.js, incrustada en el HTML
const { carga } = window, prueba = new URLSearchParams(location.search).has('prueba');

let E;
try { E = await creaEscena($('#lienzo'), carga.avance); } catch (err) { console.error(err); document.body.classList.add('sin3d'); $('.baja').textContent = 'Tu navegador no tiene WebGL activo, así que el carro no se mueve.'; $('#puertas').hidden = true; }
const R = creaRecorrido(), motor = creaMotor();
const lenis = quieto ? null : new Lenis({ lerp: .09, wheelMultiplier: .9 });
lenis?.stop();

// ---------- ajustes que mandan sobre el recorrido ----------
// intro: puertas de la entrada; alba: noche con la que empieza la portada; luz: faros de la entrada; mano: cuánto sigue la cámara al ratón
const directo = quieto || prueba || carga.enlace, aj = { intro: directo ? 1 : 0, alba: directo ? 0 : 1, luz: 0, mano: directo ? 1 : 0, puertas: 1, tPuertas: 0, tAleron: 0, tNoche: 0, ala: 1, giro: 0, giroV: 0, alza: 0 };
const mueve = (k, v, d = 1.4) => gsap.to(aj, { [k]: v, duration: quieto ? 0 : d, ease: 'power3.inOut', overwrite: 'auto' });

$('#puertas').onclick = e => { const abrir = aj.pideAbrir === false; aj.pideAbrir = abrir; e.currentTarget.textContent = abrir ? 'Cerrar las puertas' : 'Abrir las puertas'; mueve('puertas', abrir ? 1 : 0, 1.8); };
$$('[data-ala]').forEach(b => b.onclick = () => { $$('[data-ala]').forEach(x => x.setAttribute('aria-pressed', x === b)); mueve('ala', +b.dataset.ala, .45); });
$('#sonido').onclick = e => { const si = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', si); e.currentTarget.textContent = si ? 'Sonido sí' : 'Sonido no'; motor.silencia(!si); };

// ---------- taller ----------
function elige(caja, datos, pon, pinta) {
  const c = $(caja);
  for (const [k, d] of Object.entries(datos)) {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', c.childElementCount === 0);
    pinta ? pinta(b, d) : (b.textContent = d.nombre);
    b.onclick = () => { [...c.children].forEach(x => x.setAttribute('aria-pressed', x === b)); pon(d, k); }; c.append(b);
  }
}
const color = (u, hex) => { const c = new THREE.Color(hex); gsap.to(u, { r: c.r, g: c.g, b: c.b, duration: quieto ? 0 : .8, ease: 'power2.out' }); };
elige('#op-pintura', PINTURAS, d => { color(pintura.uFrente.value, d.frente); color(pintura.uBorde.value, d.borde); color(pintura.uBrillo.value, d.brillo); $('#nombre-pintura').textContent = d.nombre; },
  (b, d) => { b.setAttribute('aria-label', d.nombre); b.style.cssText = `--c1:${d.frente};--c2:${d.borde};--c3:${d.brillo}`; });
const material = n => { let m; E?.carro.traverse(o => { if (o.isMesh && o.name.endsWith('_' + n)) m = o.material; }); return m; };
elige('#op-rines', RINES, d => { const m = material('rin'); if (m) { color(m.color, d.c); m.metalness = d.m; } });
elige('#op-pinzas', PINZAS, d => { const m = material('pinza'); if (m) color(m.color, d.c); });
$$('[data-t]').forEach(b => b.onclick = () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); mueve({ puertas: 'tPuertas', aleron: 'tAleron', noche: 'tNoche' }[b.dataset.t], v ? (b.dataset.t === 'aleron' ? 2 : 1) : 0, b.dataset.t === 'aleron' ? .6 : 1.6); });
{
  const o = $('#orbita'); let x0 = 0, y0 = 0, tirando = false;
  o.onpointerdown = e => { tirando = true; x0 = e.clientX; y0 = e.clientY; o.setPointerCapture(e.pointerId); };
  o.onpointermove = e => { if (!tirando) return; const d = (e.clientX - x0) / innerWidth; aj.giro -= d * 5; aj.giroV = -d * 5; if (e.pointerType === 'mouse') aj.alza = limita(aj.alza + (e.clientY - y0) / innerHeight * 4, -.6, 3.4); x0 = e.clientX; y0 = e.clientY; };
  o.onpointerup = o.onpointercancel = () => { tirando = false; };
}
$('#foto').onclick = () => { if (!E) return; E.dibuja(1 / 60, reloj, 0); $('#lienzo').toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = '765lt.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }); };

// ---------- acelerador ----------
const barras = [];
for (let i = 0; i < 30; i++) { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); const h = 10 + i * .8; r.setAttribute('x', i * 7.35); r.setAttribute('y', 34 - h); r.setAttribute('width', 5); r.setAttribute('height', h); r.setAttribute('fill', '#fbe9c6'); r.setAttribute('opacity', .22); $('#tacometro').append(r); barras.push(r); }
let nivel = 0, nivelAnt = 0, calor = 0, llama = 0, prendidas = -1;
$('#acelerar').onclick = async e => { const b = e.currentTarget; b.disabled = true; try { await motor.acelera(); } catch (err) { console.warn(err); } b.disabled = false; };

// ---------- de 0 a 200 ----------
// Curva que pasa por los datos oficiales: 100 km/h a los 2,8 s y 200 km/h a los 7,2 s
const PASOS = [[0, 0], [1.2, 48], [2.8, 100], [4.8, 151], [7.2, 200]];
const velocidad = t => { if (t >= 7.2) return 200; let i = 0; while (t > PASOS[i + 1][0]) i++; const [a, b] = [PASOS[i], PASOS[i + 1]], m = j => { if (j === 0) return 42; if (j === 4) return 18; const p = PASOS; return (p[j + 1][1] - p[j - 1][1]) / (p[j + 1][0] - p[j - 1][0]); }; const h = b[0] - a[0], s = (t - a[0]) / h, s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * a[1] + (s3 - 2 * s2 + s) * h * m(i) + (3 * s2 - 2 * s3) * b[1] + (s3 - s2) * h * m(i + 1); };
const FRENADA = (200 / 3.6) ** 2 / (2 * 110); // m/s² para detenerse en 110 m
const carrera = { fase: 'quieto', t: 0, v: 0, x: 0, freno: 0 };
const MARCHAS = [0, 82, 128, 176, 230];
function suelta() {
  Object.assign(carrera, { fase: 'sale', t: 0, v: 0, x: 0 }); $('#soltar').disabled = true; $$('.velocimetro li').forEach(l => l.classList.remove('va')); if (E) E.suelo.u.uAvance.value = 0; motor.corre().catch(() => {});
}
function para() { if (carrera.fase === 'quieto') return; motor.calla(); carrera.fase = 'quieto'; carrera.v = 0; $('#soltar').disabled = false; $('#soltar').textContent = 'Otra vez'; }
$('#soltar').onclick = suelta;
function avanzaCarrera(dt) {
  const c = carrera;
  if (c.fase === 'sale') { c.t += dt; c.v = velocidad(c.t); if (c.v >= 100) $('#m100').classList.add('va'); if (c.t >= 7.2) { c.fase = 'frena'; $('#m200').classList.add('va'); $('#crono').textContent = '7,2'; motor.calla(); } else $('#crono').textContent = es(c.t, 1);
    const g = MARCHAS.findIndex(m => m > c.v), r = (c.v - MARCHAS[g - 1] * .62) / (MARCHAS[g] - MARCHAS[g - 1] * .62); motor.tono(limita(r, .15, 1), 1); }
  else if (c.fase === 'frena') { c.v = Math.max(0, c.v - FRENADA * 3.6 * dt); if (c.v <= 0) { $('#m0').classList.add('va'); para(); } }
  c.freno += ((c.fase === 'frena' ? 1 : 0) - c.freno) * (1 - Math.exp(-dt * 9));
  if (c.fase !== 'quieto') { c.x += c.v / 3.6 * dt; $('#kmh').textContent = Math.round(c.v); if (E) E.suelo.u.uAvance.value = c.x; }
  if (E) for (const r of E.ruedas) r.rotation.x += c.v / 3.6 / .335 * dt;
}

// ---------- DOM ligado al scroll ----------
const fijos = $$('.fijo').map(el => ({ el, sec: el.closest('section').id, de: el.dataset.de === undefined ? -1 : +el.dataset.de, a: el.dataset.a === undefined ? .55 : +el.dataset.a, capas: [...el.querySelectorAll('[data-p]')].map(c => ({ c, k: +c.dataset.p })) }));
const fotos = $$('.muro figure').map(f => ({ f, img: f.querySelector('img'), k: +f.dataset.v })), enlaces = $$('.linea a'), pines = $$('#pines span');
const CLAROS = new Set(['portada', 'taller']); let seccion = '', tono = '';
const ANCLA = { rueda: new THREE.Vector3(), butaca: new THREE.Vector3(-.36, .92, -.2), escape: new THREE.Vector3(0, 1.1, -3.9), luneta: new THREE.Vector3(0, 1.92, -1.3) }, q = new THREE.Vector3();
let alto = innerHeight, total = 1;
function mideDOM() { alto = innerHeight; total = document.documentElement.scrollHeight - alto; for (const f of fotos) { f.y = f.f.offsetTop + f.f.offsetParent.offsetTop + f.f.closest('section').offsetTop; f.h = f.f.offsetHeight; } R.mide(); E?.planta(ajustaCamara({ ...PORTADA })); }

function domScroll(s) {
  for (const f of fijos) {
    const p = R.progreso(f.sec, s), b = f.sec === 'aire' ? .035 : .045, ve = limita(suave(f.de - b, f.de + b, p) * (1 - suave(f.a - b, f.a + b, p)), 0, 1), fuera = ve < .01;
    if (f.fuera !== fuera) { f.fuera = fuera; f.el.inert = fuera; }
    if (fuera) continue;
    f.el.style.setProperty('--ve', ve.toFixed(3));
    const m = f.sec === 'portada' ? p : p - (Math.max(f.de, 0) + f.a) / 2, z = R.zonas[f.sec]; if (!quieto) for (const c of f.capas) c.c.style.setProperty('--dy', (m * c.k * z.h * .42).toFixed(1) + 'px');
  }
  const pl = R.progreso('longtail', s); if (pl > 0 && pl < 1) $('#estira').style.setProperty('--w', mezcla(60, 150, suave(.22, .68, pl)).toFixed(1) + '%');
  const pp = R.progreso('peso', s); if (pp > 0 && pp < 1) $('#kilos').textContent = es(Math.round(mezcla(1419, 1339, suave(.2, .6, pp))));
  const cz = R.zonas.calle; if (!quieto && s + alto > cz.y && s < cz.y + cz.h) {
    for (const f of fotos) { const c = (f.y + f.h / 2 - s - alto / 2) / alto; if (Math.abs(c) < 1.6) { f.f.style.setProperty('--dy', (c * f.k * alto).toFixed(1) + 'px'); f.img.style.setProperty('--iy', (-c * f.h * .085).toFixed(1) + 'px'); } }
    cz.el.style.setProperty('--dy', ((s - cz.y) * .28 % 290).toFixed(1) + 'px');
  }
  let aqui = 'portada'; for (const k in R.zonas) if (s + alto * .5 >= R.zonas[k].y) aqui = k;
  if (aqui !== seccion) { seccion = aqui; enlaces.forEach(a => { const si = a.hash === '#' + aqui; a.classList.toggle('aqui', si); si ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }); if (aqui !== 'salida') para(); }
  let arriba = 'portada'; for (const k in R.zonas) if (s + 40 >= R.zonas[k].y) arriba = k;
  const nt = CLAROS.has(arriba) && !(arriba === 'taller' && aj.tNoche > .5) && !(arriba === 'portada' && aj.alba > .45) ? 'var(--tinta)' : 'var(--crema)'; if (nt !== tono) { tono = nt; document.body.style.setProperty('--sobre', nt); }
  $('#avance').style.setProperty('--v', limita(s / total, 0, 1).toFixed(4));
}

// En pantallas angostas se abre el campo visual para que el carro quepa a lo ancho
function ajustaCamara(e) {
  const a = E.ancho / E.alto; if (a >= 1.55) return e;
  const angosta = a < .95, k = angosta ? 1.55 / a * .74 * (e.zP ?? 1) : 1.55 / a * (1 + Math.abs(e.sx) * Math.max(0, 1.5 - a) * 2.4);
  e.fov = Math.min(e.fov > 50 ? 84 : 78, 2 * Math.atan(Math.tan(e.fov * Math.PI / 360) * Math.max(1, k)) * 180 / Math.PI);
  if (angosta) { e.sy = e.syP ?? 0; e.sx = 0; }
  return e;
}

// ---------- bucle ----------
let entrada = null, reloj = 0, previo = 0, lentos = 0, cuadros = 0, sActual = scrollY;
function cuadro(ms) {
  requestAnimationFrame(cuadro);
  const dtReal = Math.min(.1, (ms - previo) / 1000 || .016), dt = Math.min(dtReal, .05); previo = ms; if (document.hidden) return;
  lenis?.raf(ms); reloj += dt;
  const s = lenis ? lenis.scroll : scrollY; domScroll(s); if (!E) return;
  if (entrada && s > 60) document.body.classList.add('entra'); // si alguien baja, los textos no esperan
  sActual = quieto ? s : sActual + (s - sActual) * (1 - Math.exp(-dt * 14)); avanzaCarrera(dt);
  const cz = R.zonas.calle; if (s > cz.y + 4 && s + alto < cz.y + cz.h - 4) { E.suelo.u.uAvance.value = 0; return; } // tapado por las fotos
  const e = E.estado; R.lee(sActual, e); e.seccion = seccion;
  const pt = suave(-.35, 0, R.progreso('taller', sActual)) * (1 - suave(.86, 1, R.progreso('taller', sActual)));
  // puertas: las abre la entrada, las manda el botón de la portada y, en el taller, su propio mando
  e.puertas = Math.max(e.puertas * aj.intro * (sActual < R.zonas.interior.y ? mezcla(aj.puertas, 1, suave(.55, .9, R.progreso('portada', sActual))) : 1), aj.tPuertas * pt);
  e.aleron = Math.max(e.aleron > .9 && seccion === 'aire' ? aj.ala : e.aleron, aj.tAleron * pt); e.noche = Math.max(e.noche, aj.tNoche * pt); if (pt > 0) e.faros = Math.max(e.faros, aj.tNoche * pt), e.traseras = Math.max(e.traseras, aj.tNoche * pt * .5);
  // amanecer de la entrada: si alguien baja antes de que termine, el recorrido manda
  const na = aj.alba * (1 - suave(.05, .5, R.progreso('portada', sActual))); if (na > 0 || aj.luz > 0) { e.noche = Math.max(e.noche, na); e.faros = Math.max(e.faros * (1 - na), aj.luz * na); }
  // giro libre en el taller
  aj.giroV *= Math.exp(-dt * 4); if (!$('#orbita').matches(':active')) aj.giro += aj.giroV * dt * 6; if (pt < .02) aj.giro = aj.alza = 0; e.giroCam = aj.giro * pt; e.py += aj.alza * pt; if (E.alto < 520) e.sy += .17 * pt;
  // carrera
  const c = carrera, v = c.v / 200, p = R.progreso('salida', sActual), en = p > -.1 && p < 1.05 ? 1 : 0;
  E.suelo.u.uLinea.value = p > 1 || c.fase !== 'quieto' && c.x > 60 ? 0 : 1; e.kmh = c.v * en; e.vel = v * 1.05 * en; e.fov += v * 16 * en; e.pz += v * 1.5 * en; e.py -= v * .4 * en; e.tiembla = v * v * .008 * en; if (en) { e.aleron = Math.max(e.aleron, c.freno * 2, v > .1 ? 1 : 0); e.disco = Math.max(e.disco, c.freno * v * 1.6); e.traseras += c.freno * 1.4; }
  // motor
  nivelAnt = nivel; nivel += (limita(motor.nivel() * 2.1, 0, 1) - nivel) * (1 - Math.exp(-dt * 16)); if (c.fase !== 'quieto') nivel = Math.min(nivel, .8);
  if (nivelAnt > .42 && nivel < nivelAnt - .012 && Math.random() < .35) llama = 1; llama *= Math.exp(-dt * 13); calor += ((nivel > .35 ? 1 : 0) - calor) * dt * (nivel > .35 ? .9 : .35); e.escape = calor * .8 * suave(.2, .6, e.noche); e.fuego = llama * .9; if (seccion === 'motor') e.tiembla = nivel * .0025;
  const n = Math.round(nivel * barras.length); if (n !== prendidas) { prendidas = n; barras.forEach((b, i) => { b.setAttribute('opacity', i < n ? 1 : .22); b.setAttribute('fill', i < n && i > 22 ? '#f5b50a' : '#fbe9c6'); }); }
  if (quieto) e.tiembla = 0;
  E.dibuja(dt, reloj, quieto ? 0 : (1 - pt) * aj.mano); ponPines(e);
  // calidad según la fluidez real
  // durante la entrada no se toca: cambiar la resolución se nota como un tirón
  if (!entrada) cuadros++; if (cuadros > 60 && dtReal < .09) { lentos = lentos * .97 + (dtReal > .024 ? .03 : 0); if (lentos > .6 && E.dpr > .8) { E.calidad(Math.max(.75, E.dpr * .82)); lentos = 0; cuadros = 0; } }
}
function ponPines(e) {
  const x = suave(.6, 1, e.explota); for (const p of pines) {
    if (x < .01) { p.style.setProperty('--o', 0); continue; }
    const k = p.dataset.pin, a = k === 'rueda' ? q.copy(E.P.ruedaDD.position).setY(.72) : q.copy(ANCLA[k]); a.project(E.camara);
    p.style.setProperty('--x', ((a.x * .5 + .5) * E.ancho - 15).toFixed(1) + 'px'); p.style.setProperty('--y', ((-a.y * .5 + .5) * E.alto - 78).toFixed(1) + 'px'); p.style.setProperty('--o', x.toFixed(2));
  }
}
if (E) { const lee0 = R.lee; R.lee = (s, e) => ajustaCamara(Object.assign(lee0(s, e), { seccion })); }

mideDOM(); addEventListener('resize', mideDOM); new ResizeObserver(mideDOM).observe($('main'));
if (!quieto) addEventListener('pointermove', e => { if (E && e.pointerType === 'mouse') { E.raton.x = e.clientX / innerWidth * 2 - 1; E.raton.y = e.clientY / innerHeight * 2 - 1; } });
requestAnimationFrame(cuadro);

// Los enlaces llevan al punto de la sección donde ya se ve completa
const PUNTO = { interior: .42, longtail: .3, peso: .5, motor: .42, salida: .3, aire: .24, taller: .3 };
function irA(id, ya = false) { const z = R.zonas[id]; if (!z) return; const y = z.y + z.h * (PUNTO[id] ?? 0); lenis ? lenis.scrollTo(y, { immediate: ya, duration: 2.4 }) : scrollTo(0, y); }
$$('.linea a, .barra a, .saltar').forEach(a => a.addEventListener('click', e => { e.preventDefault(); irA(a.hash.slice(1)); if (a.classList.contains('saltar')) { $('#ficha').tabIndex = -1; $('#ficha').focus({ preventScroll: true }); } }));

$('.linea').addEventListener('pointerenter', e => { const d = enlaces.map(a => { const r = a.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - e.clientY); }), n = d.indexOf(Math.min(...d)); enlaces.forEach((a, i) => a.style.setProperty('--i', Math.abs(i - n))); });

// ---------- entrada ----------
// La carga termina en 765, se estira el LT y se funde con la misma imagen en 3D: ahí parpadean los faros, amanece y se abren las puertas
await carga.fin(prueba || !E);
const cuerpo = document.body.classList; cuerpo.remove('cargando'); cuerpo.add('listo'); lenis?.start(); mideDOM(); setTimeout(carga.quita, 1500);
if (carga.enlace) irA(location.hash.slice(1), true); else scrollTo(0, 0);
if (directo || !E) { cuerpo.add('entra'); aj.alba = 0; aj.intro = aj.mano = 1; } else {
  // los faros asoman, se apagan y encienden del todo; con ellos llegan los textos y, después, el amanecer y las puertas
  entrada = gsap.timeline({ delay: 1.3, onComplete: () => { entrada = null; } })
    .to(aj, { luz: .5, duration: .18, ease: 'power2.out' }).to(aj, { luz: .05, duration: .32, ease: 'power2.in' })
    .to(aj, { luz: 1, duration: .8, ease: 'power2.out' }, '+=.2')
    .add(() => cuerpo.add('entra'), '<.35').to(aj, { mano: 1, duration: 3, ease: 'sine.inOut' }, '<')
    .to(aj, { alba: 0, duration: 4.4, ease: 'sine.inOut' }, '<1')
    .to(aj, { intro: 1, duration: 3.6, ease: 'power2.inOut' }, '<1.3').set(aj, { luz: 0 });
}
if (import.meta.env.DEV || prueba) window.app = { E, R, aj, carrera, suelta, get s() { return sActual; }, salta(id, f) { const z = R.zonas[id], y = z.y + f * z.h; lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); sActual = y; } };
