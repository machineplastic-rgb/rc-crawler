# RC CRAWLER — créditos y licencias

Demo jugable de un crawler 4x4 en un bosque otoñal, hecha por **Marcos** con ayuda de Claude. Proyecto personal, sin ánimo de lucro.

## Arte (modelos 3D incluidos en `assets/`)
- **Coche por defecto (v0.9)**: FJ40 amarillo (`assets/fj40.glb`), derivado de «Desert road» de **Dzhusi one** — https://sketchfab.com/3d-models/desert-road-48b076dadec243cbb7b7d7d37de097d3 — licencia **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/). Muy modificado: se ha separado en piezas, cerrado puertas y capó, bajado el techo, cambiado la pintura y los cristales, rehecho ruedas, parrilla, luces, traseras, baca con carga, escalera y antena, y añadido el motor de batería, ejes, amortiguadores y piezas articuladas; sin marcas ni logotipos. **?coche=mostaza**: «Trail», modelado propio en Blender (sin licencia ajena; sin marcas). **?coche=desierto**: «Desert road» de **Dzhusi one** — https://sketchfab.com/3d-models/desert-road-48b076dadec243cbb7b7d7d37de097d3 — licencia **CC BY 4.0**. Modificado: se ha extraído el coche del resto de la escena, **cerrado la puerta y el capó**, separado las 4 ruedas, reducido de 37.000 a ~16.000 triángulos, y se conserva su textura original; se ha reescalado y reorientado.
- **Más árboles y rincones**: «Forest Scene» de **Dries Deryckere** (https://sketchfab.com/3d-models/forest-scene-e5eb4867faba465d99deda487c56fbd6) y «Low Poly Forest» de **mikeW** (https://sketchfab.com/3d-models/low-poly-forest-74e0a8f713bb4998a678bffe0e40a455), ambos **CC BY 4.0**. Modificados: piezas sueltas, muy reducidas (copas de ~450 triángulos), texturas a 512 px y color tirado al verde oliva.
- **Texturas del suelo** (hierba, tierra, roca): generadas con **Google Flow** a partir de un texto; sin material de terceros.
- **Árboles, rocas, troncos, hierba y hoguera del mundo principal**: «Forest» de **P3POLYGON** — https://sketchfab.com/3d-models/forest-44572b5a16fe41a7bc8afc9c482e2e1a — licencia **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/). Modificado: se han separado las piezas (9 árboles, 5 peñascos, piedras, troncos, hierba y hoguera) y se reutilizan repetidas sobre un terreno procedural propio (montañas y río), con físicas añadidas.
- **Paleta del modo antiguo (`?mundo=procedural`)**: inspirada en «Rustic Autumn Road» de **keatura** — https://sketchfab.com/3d-models/rustic-autumn-road-b603288aab574d3ab356dffc5094a6c5 — licencia **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/). Modificado: escalado, recentrado, mallas unidas y exportado de nuevo; las colisiones se han añadido en el juego.
- **Camión**: «Low-poly truck (car "Drifter")» de **Ivan Norman** — https://sketchfab.com/3d-models/low-poly-truck-car-drifter-f3750246b6564607afbefc61cb1683b1 — licencia **CC BY-NC 4.0** (https://creativecommons.org/licenses/by-nc/4.0/), **solo uso no comercial**. Modificado: se ha quitado el humo, se han separado las ruedas y los amortiguadores y el modelo se ha reescalado y reorientado (la caja de camping se conserva).
- Los árboles del modo `?mundo=procedural`, el terreno de ese modo y el coche pequeño son procedurales y de creación propia.

- **Hierba en macollas, puente de tablones, ciclo de día y noche, estrellas, luna, halos de luz y foco de los faros (v0.9)**: creación propia por código, sin material de terceros. Referencia de estilo: el tráiler de «Over the Hill» (Funselektor); no se ha copiado ningún recurso suyo.

## Librerías (incluidas en `lib/`)
- **Three.js** (MIT) — https://threejs.org — `lib/LICENSE-three.txt` (incluye los cargadores de `lib/jsm/`)
- **Rapier** (Apache-2.0), `@dimforge/rapier3d-compat` — https://rapier.rs — `lib/LICENSE-rapier.txt`
- **simplex-noise** (MIT) — https://github.com/jwagner/simplex-noise.js — `lib/LICENSE-simplex-noise.txt`
