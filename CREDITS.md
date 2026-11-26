# RC CRAWLER — créditos y licencias

Demo jugable de un crawler 4x4 en un bosque otoñal, hecha por **Marcos** con ayuda de Claude. Proyecto personal, sin ánimo de lucro.

## Arte (modelos 3D incluidos en `assets/`)
- **Bosque**: «Rustic Autumn Road» de **keatura** — https://sketchfab.com/3d-models/rustic-autumn-road-b603288aab574d3ab356dffc5094a6c5 — licencia **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/). Modificado: escalado, recentrado, mallas unidas y exportado de nuevo; las colisiones se han añadido en el juego.
- **Camión**: «Low-poly truck (car "Drifter")» de **Ivan Norman** — https://sketchfab.com/3d-models/low-poly-truck-car-drifter-f3750246b6564607afbefc61cb1683b1 — licencia **CC BY-NC 4.0** (https://creativecommons.org/licenses/by-nc/4.0/), **solo uso no comercial**. Modificado: se han quitado la caja de camping, el humo y los accesorios traseros, se han separado las ruedas y el modelo se ha reescalado y reorientado.
- Los árboles del modo `?mundo=procedural`, el terreno de ese modo y el coche pequeño son procedurales y de creación propia.

## Librerías (incluidas en `lib/`)
- **Three.js** (MIT) — https://threejs.org — `lib/LICENSE-three.txt` (incluye los cargadores de `lib/jsm/`)
- **Rapier** (Apache-2.0), `@dimforge/rapier3d-compat` — https://rapier.rs — `lib/LICENSE-rapier.txt`
- **simplex-noise** (MIT) — https://github.com/jwagner/simplex-noise.js — `lib/LICENSE-simplex-noise.txt`
