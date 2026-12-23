# 3D Fish Rendering — OpenGL Visualisation

## Description

A C++ OpenGL project that renders an animated 3D fish with lighting, textures and an interactive camera. Built for a computer graphics practical course.

## What it brings

A hands-on introduction to real-time 3D rendering — geometry, transformation matrices, normals and lighting, texture mapping — on a real-world subject (marine life) rather than abstract shapes.

## How it works

The fish is computed in C++: a surface of revolution for the body, ellipsoids for the head, eyes and scales, and small cylinders for the lips. Each vertex carries a normal and UV coordinates. Drawing uses OpenGL's fixed-function pipeline (immediate mode, no shaders): per-vertex Blinn-Phong lighting with Gouraud interpolation. Two JPEG textures are decoded with libjpeg. GLUT handles the window, the keyboard and the mouse.

A second version in `web/` ports the same geometry to TypeScript and WebGL 2, with per-pixel lighting and sliders for the facet count and body profile. A test compares its vertices and normals with those computed by the C++ code.

## Status

✅ Complete.

## Tech Stack

`C++` · `OpenGL` · `GLUT (freeglut)` · `libjpeg` · `Texture Mapping` · `Blinn-Phong lighting`
