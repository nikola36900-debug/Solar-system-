# Solar System Explorer

An interactive 3D Solar System Explorer built with **HTML**, **CSS**, **JavaScript**, **Three.js**, and **Vite**.

## Features

- Deep-space starfield, Milky Way band, and 1,300-asteroid instanced belt
- Procedural Canvas textures for the Sun and all eight planets (zero broken external image links)
- Animated solar corona shader, subtle bloom glow, planetary rings (Saturn & Uranus), Earth's clouds and Moon
- Interactive **`P.S WORLD`** glowing 3D horizon line behind the Solar System (hover to illuminate, click to trigger a ripple pulse and cycle colors)
- Smooth `OrbitControls` camera with click-to-focus tracking on moving planets
- Searchable planet menu, scientifically accurate info panel (with clear labels for approximate/time-sensitive values), play/pause, speed controls, orbit & label toggles, and keyboard shortcuts

> **Scale Disclaimer:** Displayed sizes, distances, and orbital speeds are artistically adjusted for comfortable 3D exploration and are not to scale.

## Getting Started

```powershell
# Install dependencies
npm install

# Run the development server
npm run dev

# Build for production
npm run build
```

*(On Windows PowerShell systems with script execution disabled, use `npm.cmd` instead of `npm`.)*

## Controls

- **Left-click drag:** Rotate camera
- **Scroll wheel / Pinch:** Zoom in and out
- **Right-click drag:** Pan across space
- **Click planet or label:** Select and focus camera
- **Keys `1`–`9`:** Select Sun (`1`) through Neptune (`9`)
- **`Space`:** Pause / Resume · **`0` or `R`:** Reset view · **`O`:** Toggle orbits · **`L`:** Toggle labels · **`Esc`:** Close panel/modal
