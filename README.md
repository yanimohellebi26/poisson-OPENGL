# Poisson — OpenGL

Simulation graphique d'un **poisson en 3D** réalisée avec **OpenGL** et **C++**, dans le cadre d'un TP de synthèse d'images.

## Contenu

```
├── Poisson.cpp                    # Code source principal OpenGL
├── resized_texture_256x256.jpeg   # Texture appliquée au modèle
├── image.jpeg                     # Image de référence
└── poisson.cbp                    # Projet Code::Blocks
```

## Compilation

Requiert : `OpenGL`, `GLUT` / `freeglut`, `Code::Blocks` ou `g++`.

```bash
g++ Poisson.cpp -o poisson -lGL -lGLU -lglut
./poisson
```

## Technologies

`C++` · `OpenGL` · `GLUT` · Synthèse d'images 3D
