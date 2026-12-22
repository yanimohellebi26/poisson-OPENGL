# Poisson 3D — OpenGL

[![CI](https://github.com/yanimohellebi26/poisson-OPENGL/actions/workflows/ci.yml/badge.svg)](https://github.com/yanimohellebi26/poisson-OPENGL/actions/workflows/ci.yml)

Un poisson en 3D animé, écrit en **C++** avec **OpenGL** et **GLUT** pour un TP de synthèse d'images. Tout le modèle est calculé dans le code, sans fichier 3D ni moteur.

![Le poisson vu de trois quarts, au-dessus des cailloux](docs/rendu.png)

*Capture du programme, caméra tournée à la souris.*

## Compiler et lancer

Sous Ubuntu ou Debian :

```bash
sudo apt install g++ make freeglut3-dev libglu1-mesa-dev libjpeg-dev
git clone https://github.com/yanimohellebi26/poisson-OPENGL.git
cd poisson-OPENGL
g++ -O2 Poisson.cpp geometrie.cpp -o poisson -lglut -lGLU -lGL -ljpeg
./poisson
```

`make` fait la même compilation. Lancez le programme depuis la racine du dépôt : il y cherche ses deux textures. Le projet s'ouvre aussi dans Code::Blocks (`poisson.cbp`).

## Commandes

| Touche | Effet |
|---|---|
| Flèches, ou glisser avec le bouton gauche | tourner la caméra |
| `z` / `Z` | zoom avant / arrière |
| `m` | faire nager le poisson, ou l'arrêter |
| `p` / `f` / `s` | faces pleines / fil de fer / sommets |
| Échap | quitter |

## Comment c'est fait

- **Géométrie.** Le corps est une surface de révolution dont le rayon suit un sinus. La tête, les yeux, les écailles et les cailloux sont des ellipsoïdes, les lèvres un anneau de petits cylindres. Chaque sommet reçoit sa normale et ses coordonnées de texture.
- **Éclairage.** Une lumière directionnelle fait le soleil ; une seconde, au-dessus de la scène, change lentement de teinte (conversion HSV → RGB). C'est le pipeline fixe d'OpenGL : modèle de Blinn-Phong calculé par sommet, puis interpolation de Gouraud. Il n'y a pas de shader.
- **Textures.** Deux images JPEG décodées avec libjpeg : écailles et cailloux.
- **Animation.** La queue oscille de ±30° selon une sinusoïde.

```
Poisson.cpp       fenêtre, dessin, éclairage, textures, clavier et souris
geometrie.cpp/.h  calcul des maillages et des couleurs, sans OpenGL
tests/            tests de la géométrie et du rendu
```

## Tests

```bash
make test                                                   # géométrie, sans écran
xvfb-run -a -s "-screen 0 800x700x24" make test-rendu       # rendu, sur écran virtuel
```

Le premier vérifie les maillages (points sur la surface, normales unitaires, orientation des faces) et la conversion des couleurs. Le second lance le programme, capture la fenêtre et contrôle que le poisson y est ; il demande `xvfb`, `xauth` et `imagemagick`.

## Licence

[MIT](LICENSE)
