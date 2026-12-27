// Reglas para reconocer las piezas sueltas de la malla. Las cajas a (mínimo) y b (máximo)
// llegan reflejadas al lado +x, así que una regla vale para las dos puertas.
export function esPuerta({ a, b, n, mat }) {
  if (mat === 'cinturon' || mat === 'faros' || mat === 'pinza') return false;
  if (a[2] < -.47 || b[2] > 1.08 || a[0] < .03) return false;
  const c = [0, 1, 2].map(i => (a[i] + b[i]) / 2);
  if (b[0] < .55 && b[1] < .9) return false;                      // tablero y cuadro de instrumentos
  if (mat === 'base') return c[1] > .74 && a[2] > -.4 && n > 2;   // empaques de la ventanilla y del medio techo; los del parabrisas y la luneta lateral, no
  if (c[1] > .74 && mat !== 'interior') return true;              // ventanilla, marco y medio techo
  if (mat === 'interior') return a[0] > .55 && c[0] > .62 && a[2] > -.36 && b[2] < .80; // tapizado de la puerta
  return a[0] > .56;
}
export function esAleron({ a, b, mat, n }) {
  if (mat === 'pintura') return a[1] > .7 && b[1] > .85 && b[2] < -1.6 && n > 1000;
  return mat === 'faros' && a[1] > .81 && b[2] < -2;              // tercera luz de freno
}
