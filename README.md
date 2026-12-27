# McLaren 765LT en 3D

Página de fan del McLaren 765LT: https://kelvinhe04.github.io/mclaren-765lt/

El carro queda fijo en una pista y la cámara lo recorre al bajar: entra a la cabina, lo mira de lado, lo desarma, lo pone a correr y termina en un taller donde se pinta.

No tiene relación con McLaren. El nombre, el diseño y las marcas son de McLaren Automotive.

## Qué se puede hacer

- Abrir y cerrar las puertas.
- Acelerar el motor desde cualquier parte de la página, con el botón de arriba o la tecla A: suena, tiembla y, al soltar, escupe fuego por el escape.
- Correr de 0 a 200 km/h en tiempo real y frenar con el alerón.
- Cambiar pintura, rines y pinzas, girar el carro, pasar a la noche y guardar una foto.

## Desarrollo

```
npm install
npm run dev
npm run publicar
```

`npm run publicar` compila y sube `dist/` a la rama `gh-pages`.

| Archivo | Qué hace |
| --- | --- |
| `src/recorrido.js` | Cámara y estado de la escena en cada punto de la página |
| `src/escena.js` | Carga el carro, las luces y los efectos |
| `src/materiales.js` | Pintura, carbono, vidrio, luces y frenos |
| `src/pista.js` | Cielo, asfalto, texto pintado, balizas y sombra |
| `src/cabina.js` | Tapicería, botones y pantallas de la cabina |
| `src/fuego.js` | Llamaradas del escape, dibujadas como volumen |
| `src/aire.js` | Líneas de aire calculadas con el perfil del modelo |
| `src/motor.js` | Sonido: ralentí, altas vueltas y detonaciones |
| `src/main.js` | Scroll, botones, acelerador, carrera y taller |
| `tools/` | Conversión del modelo, el circuito y las imágenes, simulación del fuego y publicación |

Los originales que usan los conversores van en `modelos/originales/` y no se suben. Los archivos ya convertidos están en `public/`.

## Datos

Cifras del comunicado de McLaren recogidas por [Supercars.net](https://www.supercars.net/blog/2021-mclaren-765lt-ultimate-guide/) y [Wikipedia](https://en.wikipedia.org/wiki/McLaren_720S). En la carrera, los tiempos oficiales son 100 km/h a los 2,8 s y 200 km/h a los 7,2 s; la curva entre esos puntos es una interpolación.

## Créditos y licencias

| Recurso | Autor | Licencia |
| --- | --- | --- |
| [Modelo 3D «2022 McLaren 765LT»](https://sketchfab.com/3d-models/2022-mclaren-765lt-7c1940823fe94e05b7ced7de8ff9fe48), basado en CSR2 | Ddiaz Design | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es) |
| [Circuito](https://polyhaven.com/a/zwartkops_straight_sunset) y [asfalto](https://polyhaven.com/a/asphalt_track) | Poly Haven | CC0 |
| [Motor V8 biturbo de un Mercedes-AMG S63](https://freesound.org/s/505321/) | marcelweiss | CC0 |
| [Denver, 2023](https://commons.wikimedia.org/wiki/File:2023_Denver_Auto_Show_Mike_Ward_McLaren_765LT_right_side_view.jpg) | Corqe | CC0 |
| [Amarillo](https://commons.wikimedia.org/wiki/File:McLaren_765LT_2.jpg) y [costado de MSO](https://commons.wikimedia.org/wiki/File:2022_McLaren_765LT_MSO_001_(21319).jpg) | Calreyn88 | CC BY-SA 4.0 |
| [Franja de carbono](https://commons.wikimedia.org/wiki/File:2022_McLaren_765LT_MSO1_HCC22.jpg) | MrWalkr | CC BY-SA 4.0 |
| [Verde lima](https://commons.wikimedia.org/wiki/File:McLaren_765LT_(51532481364).jpg) | Alexandre Prevot | CC BY-SA 2.0 |
| [Böblingen](https://commons.wikimedia.org/wiki/File:McLaren_765LT_in_B%C3%B6blingen_02.jpg) | Giftzwerg 88 | CC BY-SA 3.0 |
| [Cursor Bibata Modern Amber](https://github.com/ful1e5/Bibata_Cursor), copia de la licencia en `src/cursor/LICENSE` | Abdulkaiz Khatri | GPL-3.0 |
| Letras Anybody y Archivo | Sus autores en Google Fonts | OFL |

`public/765lt.glb` es una versión modificada del modelo (puertas, alerón y piezas separadas, materiales nuevos, sombra de contacto calculada) y se comparte con la misma licencia CC BY-NC-SA 4.0, sin fines comerciales. Las fotos solo se redujeron de tamaño y conservan su licencia. El favicon es un recorte de la foto de la franja de carbono, de MrWalkr, y sigue con su licencia CC BY-SA 4.0.
