# Poisson 3D — OpenGL

[![CI](https://github.com/yanimohellebi26/poisson-OPENGL/actions/workflows/ci.yml/badge.svg)](https://github.com/yanimohellebi26/poisson-OPENGL/actions/workflows/ci.yml)

> **In English.** An animated 3D fish computed entirely in code, with no 3D model and no engine. It started as a C++ lab on OpenGL's fixed-function pipeline. The geometry was then ported to TypeScript and WebGL 2, with per-pixel lighting and live controls over the facet count and the body profile. A test compares the port's vertices and normals with the C++ code. The page opens on an aquarium: nine fish built from the same formulas swim, avoid each other and come to eat, over sand, rocks and seaweed drawn by hand-written shaders. A second view labels each part of the fish with its formula. [Try it in the browser](https://poisson-3d.vercel.app/?lang=en).

Un poisson en 3D animé, écrit en C++ avec OpenGL et GLUT pour un TP de synthèse d'images, puis porté dans le navigateur. Tout le modèle est calculé dans le code, sans fichier 3D ni moteur.

**Démo : https://poisson-3d.vercel.app**

[![L'aquarium : neuf poissons au-dessus du sable, des cailloux et des algues](docs/aquarium.jpg)](https://poisson-3d.vercel.app)

[![La seconde vue : le poisson entouré de traits de cote qui relient chaque partie à sa formule](docs/portage.png)](https://poisson-3d.vercel.app)

Le dépôt contient deux versions :

| | TP d'origine (racine du dépôt) | Portage (`web/`) |
|---|---|---|
| Langage | C++, freeglut | TypeScript, WebGL 2 |
| Dessin | pipeline fixe d'OpenGL, sans shader | shaders écrits à la main, sans bibliothèque |
| Éclairage | Blinn-Phong par sommet, interpolé (Gouraud) | Blinn-Phong par pixel, mêmes lumières |
| Forme | fixée dans le code | facettes et profil du corps réglables |
| Nage | aller-retour, sans se retourner | neuf poissons qui ondulent, s'évitent et vont manger |
| Décor | vingt cailloux | vingt cailloux, sable, algues, bulles |

## Le TP d'origine

![Le poisson vu de trois quarts, au-dessus des cailloux](docs/rendu.png)

*Capture du programme en C++, caméra tournée à la souris.*

### Compiler et lancer

Sous Ubuntu ou Debian :

```bash
sudo apt install g++ make freeglut3-dev libglu1-mesa-dev libjpeg-dev
git clone https://github.com/yanimohellebi26/poisson-OPENGL.git
cd poisson-OPENGL
g++ -O2 Poisson.cpp geometrie.cpp -o poisson -lglut -lGLU -lGL -ljpeg
./poisson
```

`make` fait la même compilation. Lancez le programme depuis la racine du dépôt : il y cherche ses deux textures. Le projet s'ouvre aussi dans Code::Blocks (`poisson.cbp`).

### Commandes

| Touche | Effet |
|---|---|
| Flèches, ou glisser avec le bouton gauche | tourner la caméra |
| `z` / `Z` | zoom avant / arrière |
| `m` | faire nager le poisson, ou l'arrêter |
| `p` / `f` / `s` | faces pleines / fil de fer / sommets |
| Échap | quitter |

### Comment c'est fait

- **Géométrie.** Le corps est une surface de révolution dont le rayon suit un sinus. La tête, les yeux, les écailles et les cailloux sont des ellipsoïdes, les lèvres un anneau de petits cylindres. Chaque sommet reçoit sa normale et ses coordonnées de texture.
- **Éclairage.** Une lumière directionnelle fait le soleil ; une seconde, au-dessus de la scène, change lentement de teinte (conversion HSV → RGB). C'est le pipeline fixe d'OpenGL : modèle de Blinn-Phong calculé par sommet, puis interpolation de Gouraud. Il n'y a pas de shader.
- **Textures.** Deux images JPEG décodées avec libjpeg : écailles et cailloux.
- **Animation.** La queue oscille de ±30° selon une sinusoïde.

```
Poisson.cpp       fenêtre, dessin, éclairage, textures, clavier et souris
geometrie.cpp/.h  calcul des maillages et des couleurs, sans OpenGL
tests/            tests de la géométrie et du rendu
```

## Le portage dans le navigateur

Avec Node.js 22.18 ou plus récent :

```bash
cd web
npm install
npm run dev
```

On tourne autour du poisson à la souris, au doigt ou avec les flèches. Trois curseurs changent le nombre de facettes, le rayon du ventre et celui de la queue. Les touches du programme (`p`, `f`, `s`, `m`, `z`, `Z`) marchent une fois le poisson sélectionné. La page suit la langue du navigateur ; un bouton passe du français à l'anglais, et `?lang=en` ou `?lang=fr` l'impose dans un lien.

```
web/src/geometrie.ts  portage de geometrie.cpp, fonction par fonction
web/src/poisson.ts    assemblage du poisson : dimensions et couleurs de Poisson.cpp
web/src/rendu.ts      shaders et dessin WebGL 2, écailles en un seul appel (instances)
web/src/planche.ts    traits de cote, à partir des points 3D projetés à l'écran
web/src/textes.ts     textes de la page, en français et en anglais
web/src/main.ts       caméra, réglages, animation
```

Aux réglages de départ, les maillages sont ceux du programme. Quand le profil change, la tête, les yeux et la nageoire dorsale suivent le corps ; dans le TP, leurs dimensions sont écrites à la main.

## Tests

```bash
make test                                                   # géométrie, sans écran
xvfb-run -a -s "-screen 0 800x700x24" make test-rendu       # rendu, sur écran virtuel
make reference && npm --prefix web test                     # portage comparé au C++
```

Le premier vérifie les maillages (points sur la surface, normales unitaires, orientation des faces) et la conversion des couleurs. Le deuxième lance le programme, capture la fenêtre et contrôle que le poisson y est ; il demande `xvfb`, `xauth` et `imagemagick`. Le troisième écrit des sommets, des normales et des couleurs calculés par `geometrie.cpp`, puis vérifie que `geometrie.ts` donne les mêmes.

## Licence

[MIT](LICENSE)
