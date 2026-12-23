# 3D Fish Rendering — OpenGL

## Tagline
Animated, textured 3D fish in C++ and OpenGL, with lighting and an interactive camera.

## Description
A C++ OpenGL project that renders a fish computed entirely in code, with a swinging tail, two light sources, two textures and a camera driven by mouse or keyboard. It uses the fixed-function pipeline: immediate mode, no shaders.

A browser version ports the same geometry to TypeScript and WebGL 2, with per-pixel lighting and live controls over the facet count and body profile.

## Motivation
Hands-on introduction to 3D rendering for a computer graphics course: transformations, normals and lighting, texture mapping.

## Tech Stack
- **Language**: C++
- **Graphics**: OpenGL, GLUT (freeglut)
- **Texturing**: libjpeg
- **Lighting**: per-vertex Blinn-Phong, Gouraud interpolation

## Key Features
- Fish geometry computed from surfaces of revolution, ellipsoids and cylinders
- JPEG textures mapped through UV coordinates
- Animated tail and swimming motion
- Mouse and keyboard rotation, zoom, filled / wireframe / point modes
- HSV-to-RGB conversion for a light that slowly changes hue
- Geometry tests and a rendering test on a virtual display, run by GitHub Actions

## Skills Demonstrated
- 3D geometry, normals and transformation matrices
- Texture mapping and UV coordinates
- OpenGL lighting
- C++ programming

## Category
`Computer Graphics` · `C++` · `OpenGL` · `Academic`

## Status
Complete

## Links
- Demo: https://poisson-3d.vercel.app
- GitHub: https://github.com/yanimohellebi26/poisson-OPENGL
