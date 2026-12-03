# RC CRAWLER — créditos y licencias

Demo jugable de un crawler 4x4 en un bosque, hecha por **Marcos** con ayuda de Claude. Proyecto personal, sin ánimo de lucro.

## Arte (modelos 3D incluidos en `assets/`)
- **Coche (FJ40 amarillo, `assets/fj40.glb`)**: derivado de «Desert road» de **Vanya Dzhus (@dzhusione)** — https://sketchfab.com/3d-models/desert-road-48b076dadec243cbb7b7d7d37de097d3 — licencia **CC Attribution (CC BY)** (https://creativecommons.org/licenses/by/4.0/), comprobada en la ficha el 30-nov; la ficha indica que el coche parte de un concepto de **danishanwar** (https://sketchfab.com/danishanwar). Muy modificado: separado en piezas, puertas y capó cerrados, techo bajado, pintura y cristales nuevos, ruedas, parrilla, luces, traseras, baca con carga, escalera y antena rehechas, motor de batería, ejes, amortiguadores y piezas articuladas; sin marcas ni logotipos.
- **Creación propia (sin material de terceros)**: terreno procedural (montañas y río), puente de tablones, ciclo de día y noche, estrellas, luna, halos de luz y foco de los faros. La vegetación, los árboles, troncos y piedras los está creando otro departamento y se añadirán más adelante.
- **Texturas del suelo** (hierba, tierra, roca): generadas con **Google Flow** a partir de un texto; sin material de terceros.
- Referencia de estilo: el tráiler de «Over the Hill» (Funselektor); no se ha copiado ningún recurso suyo.

## Prueba de puentes (`puentes/`)
- Puentes, pasarelas y postes: creación propia. Rocas: creación propia. El coche es el mismo FJ40 de arriba.

## Librerías (incluidas en `lib/`)
- **Three.js** (MIT) — https://threejs.org — `lib/LICENSE-three.txt` (incluye los cargadores de `lib/jsm/`)
- **Rapier** (Apache-2.0), `@dimforge/rapier3d-compat` — https://rapier.rs — `lib/LICENSE-rapier.txt`
- **simplex-noise** (MIT) — https://github.com/jwagner/simplex-noise.js — `lib/LICENSE-simplex-noise.txt`
