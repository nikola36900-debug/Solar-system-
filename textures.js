import * as THREE from 'three';

/**
 * Deterministic pseudo-random generator & periodic value noise
 * so procedural planetary textures wrap seamlessly around longitude.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(x, y, z, seed) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 1597334677) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function valueNoise3D(x, y, z, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = smoothstep(x - xi);
  const yf = smoothstep(y - yi);
  const zf = smoothstep(z - zi);

  const c000 = hash3(xi, yi, zi, seed);
  const c100 = hash3(xi + 1, yi, zi, seed);
  const c010 = hash3(xi, yi + 1, zi, seed);
  const c110 = hash3(xi + 1, yi + 1, zi, seed);
  const c001 = hash3(xi, yi, zi + 1, seed);
  const c101 = hash3(xi + 1, yi, zi + 1, seed);
  const c011 = hash3(xi, yi + 1, zi + 1, seed);
  const c111 = hash3(xi + 1, yi + 1, zi + 1, seed);

  const x00 = lerp(c000, c100, xf);
  const x10 = lerp(c010, c110, xf);
  const x01 = lerp(c001, c101, xf);
  const x11 = lerp(c011, c111, xf);

  const y0 = lerp(x00, x10, yf);
  const y1 = lerp(x01, x11, yf);
  return lerp(y0, y1, zf);
}

function fbm3D(x, y, z, seed, octaves = 5) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise3D(x * freq, y * freq, z * freq, seed + i * 31);
    norm += amp;
    freq *= 2.02;
    amp *= 0.5;
  }
  return value / norm;
}

function mixRGB(c1, c2, t) {
  const k = clamp01(t);
  return [
    Math.round(lerp(c1[0], c2[0], k)),
    Math.round(lerp(c1[1], c2[1], k)),
    Math.round(lerp(c1[2], c2[2], k)),
  ];
}

function paletteLookup(stops, t) {
  const k = clamp01(t);
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (k >= a.pos && k <= b.pos) {
      const localT = (k - a.pos) / (b.pos - a.pos || 1);
      return mixRGB(a.color, b.color, localT);
    }
  }
  return stops[stops.length - 1].color;
}

/**
 * Helper to create a seamless equirectangular sphere texture
 * by sampling 3D noise on unit sphere coordinates (sx, sy, sz).
 */
function createSphereCanvasTexture(width, height, pixelFn, isColor = true) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const phi = v * Math.PI; // 0 (north pole) to PI (south pole)
    const sinPhi = Math.sin(phi);
    const sy = Math.cos(phi);
    const lat = 1 - Math.abs(sy); // 0 at poles, 1 at equator

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const theta = u * Math.PI * 2;
      const sx = sinPhi * Math.cos(theta);
      const sz = sinPhi * Math.sin(theta);

      const idx = (y * width + x) * 4;
      const rgba = pixelFn(sx, sy, sz, u, v, lat);
      data[idx] = rgba[0];
      data[idx + 1] = rgba[1];
      data[idx + 2] = rgba[2];
      data[idx + 3] = rgba.length > 3 ? rgba[3] : 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  if (isColor) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  texture.anisotropy = 4;
  return { texture, canvas };
}

function addCraters(canvas, count, seed, darkAlpha = 0.25, rimAlpha = 0.16) {
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(seed);
  const w = canvas.width;
  const h = canvas.height;

  for (let i = 0; i < count; i++) {
    const cx = rand() * w;
    const cy = (0.08 + rand() * 0.84) * h;
    const r = (0.005 + Math.pow(rand(), 2.6) * 0.036) * h;

    const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.15);
    grad.addColorStop(0, `rgba(38, 35, 32, ${darkAlpha * 0.7})`);
    grad.addColorStop(0.68, `rgba(42, 39, 36, ${darkAlpha})`);
    grad.addColorStop(0.86, `rgba(215, 208, 198, ${rimAlpha})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function createSunTexture() {
  const palette = [
    { pos: 0.0, color: [160, 38, 5] },
    { pos: 0.28, color: [235, 102, 14] },
    { pos: 0.56, color: [255, 178, 48] },
    { pos: 0.82, color: [255, 228, 128] },
    { pos: 1.0, color: [255, 250, 220] },
  ];

  const { texture } = createSphereCanvasTexture(512, 256, (sx, sy, sz) => {
    const gran = fbm3D(sx * 4.5, sy * 4.5, sz * 4.5, 101, 5);
    const fine = fbm3D(sx * 12, sy * 12, sz * 12, 202, 3);
    const spots = fbm3D(sx * 2.6, sy * 2.6, sz * 2.6, 303, 3);
    let heat = gran * 0.65 + fine * 0.35;
    if (spots < 0.28) {
      heat -= (0.28 - spots) * 1.9;
    }
    return paletteLookup(palette, clamp01(heat));
  });
  return texture;
}

export function createMercuryTextures() {
  const palette = [
    { pos: 0.0, color: [72, 68, 65] },
    { pos: 0.4, color: [122, 117, 111] },
    { pos: 0.72, color: [162, 155, 147] },
    { pos: 1.0, color: [198, 192, 184] },
  ];

  const { texture, canvas } = createSphereCanvasTexture(512, 256, (sx, sy, sz) => {
    const n = fbm3D(sx * 3.4, sy * 3.4, sz * 3.4, 11, 5);
    const d = fbm3D(sx * 11, sy * 11, sz * 11, 17, 3);
    return paletteLookup(palette, n * 0.7 + d * 0.3);
  });
  addCraters(canvas, 130, 1234, 0.32, 0.2);
  texture.needsUpdate = true;

  const bump = new THREE.CanvasTexture(canvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.anisotropy = 2;
  return { map: texture, bumpMap: bump };
}

export function createVenusTextures() {
  const palette = [
    { pos: 0.0, color: [148, 96, 48] },
    { pos: 0.32, color: [198, 144, 78] },
    { pos: 0.62, color: [228, 188, 118] },
    { pos: 0.85, color: [242, 214, 158] },
    { pos: 1.0, color: [250, 232, 192] },
  ];

  const { texture } = createSphereCanvasTexture(512, 256, (sx, sy, sz) => {
    const swirl = fbm3D(sx * 2.5, sy * 5.2, sz * 2.5, 21, 5);
    const band = Math.sin((sy * 6.5 + swirl * 2.4) * Math.PI) * 0.5 + 0.5;
    const fine = fbm3D(sx * 6 + swirl * 1.4, sy * 8, sz * 6, 29, 4);
    const t = swirl * 0.48 + band * 0.28 + fine * 0.24;
    return paletteLookup(palette, t);
  });
  return { map: texture };
}

export function createEarthTextures() {
  const width = 640;
  const height = 320;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const cCtx = colorCanvas.getContext('2d');
  const cImg = cCtx.createImageData(width, height);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(width, height);

  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = width;
  cloudCanvas.height = height;
  const clCtx = cloudCanvas.getContext('2d');
  const clImg = clCtx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const sy = Math.cos(phi);
    const absLat = Math.abs(sy);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const theta = u * Math.PI * 2;
      const sx = sinPhi * Math.cos(theta);
      const sz = sinPhi * Math.sin(theta);

      const cont = fbm3D(sx * 2.35, sy * 2.35, sz * 2.35, 42, 6);
      const detail = fbm3D(sx * 8.5, sy * 8.5, sz * 8.5, 91, 4);
      const elev = cont * 0.8 + detail * 0.2;
      const moisture = fbm3D(sx * 3.1 + 4, sy * 3.1, sz * 3.1 - 2, 77, 4);

      const idx = (y * width + x) * 4;
      let rgb;
      let roughVal;

      const polarIce = absLat + (detail - 0.5) * 0.14 > 0.86;
      if (polarIce) {
        rgb = mixRGB([224, 236, 248], [248, 252, 255], detail);
        roughVal = 215;
      } else if (elev < 0.505) {
        // Ocean
        const depth = clamp01(elev / 0.505);
        rgb = paletteLookup(
          [
            { pos: 0.0, color: [8, 30, 74] },
            { pos: 0.65, color: [16, 62, 128] },
            { pos: 0.92, color: [24, 98, 166] },
            { pos: 1.0, color: [48, 146, 188] },
          ],
          depth
        );
        roughVal = 72; // glossy water reflection
      } else {
        // Land
        const landH = clamp01((elev - 0.505) / 0.34);
        const desertBelt = Math.exp(-Math.pow((absLat - 0.36) / 0.16, 2));
        const greenLand = mixRGB([40, 108, 48], [86, 132, 60], moisture);
        const aridLand = mixRGB([172, 146, 98], [202, 174, 122], detail);
        rgb = mixRGB(greenLand, aridLand, desertBelt * (1 - moisture * 0.65));
        if (landH > 0.62) {
          rgb = mixRGB(rgb, [132, 122, 112], (landH - 0.62) * 2.2);
        }
        if (landH > 0.82) {
          rgb = mixRGB(rgb, [238, 242, 246], (landH - 0.82) * 4.5);
        }
        roughVal = 228; // matte continents
      }

      cImg.data[idx] = rgb[0];
      cImg.data[idx + 1] = rgb[1];
      cImg.data[idx + 2] = rgb[2];
      cImg.data[idx + 3] = 255;

      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;

      // Swirling cloud layer
      const w = fbm3D(sx * 2.8, sy * 3.6, sz * 2.8, 133, 5);
      const cl = fbm3D(sx * 5.2 + w * 1.1, sy * 6.0, sz * 5.2, 155, 4);
      const cloudAlpha = clamp01((cl - 0.49) * 3.4);
      clImg.data[idx] = 248;
      clImg.data[idx + 1] = 251;
      clImg.data[idx + 2] = 255;
      clImg.data[idx + 3] = Math.round(cloudAlpha * 205);
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  clCtx.putImageData(clImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;

  const cloudsMap = new THREE.CanvasTexture(cloudCanvas);
  cloudsMap.wrapS = THREE.RepeatWrapping;
  cloudsMap.colorSpace = THREE.SRGBColorSpace;

  return { map, roughnessMap, cloudsMap };
}

export function createMoonTexture() {
  const palette = [
    { pos: 0.0, color: [92, 92, 96] },
    { pos: 0.45, color: [148, 148, 150] },
    { pos: 0.8, color: [192, 192, 194] },
    { pos: 1.0, color: [222, 222, 224] },
  ];
  const { texture, canvas } = createSphereCanvasTexture(256, 128, (sx, sy, sz) => {
    const maria = fbm3D(sx * 2.5, sy * 2.5, sz * 2.5, 505, 4);
    const fine = fbm3D(sx * 9, sy * 9, sz * 9, 509, 3);
    return paletteLookup(palette, maria * 0.72 + fine * 0.28);
  });
  addCraters(canvas, 85, 991, 0.3, 0.18);
  texture.needsUpdate = true;
  return texture;
}

export function createMarsTextures() {
  const palette = [
    { pos: 0.0, color: [92, 36, 22] },
    { pos: 0.35, color: [148, 62, 36] },
    { pos: 0.65, color: [196, 98, 56] },
    { pos: 0.9, color: [220, 134, 84] },
    { pos: 1.0, color: [236, 168, 118] },
  ];

  const { texture, canvas } = createSphereCanvasTexture(512, 256, (sx, sy, sz) => {
    const absLat = Math.abs(sy);
    const base = fbm3D(sx * 2.8, sy * 2.8, sz * 2.8, 61, 5);
    const fine = fbm3D(sx * 9.5, sy * 9.5, sz * 9.5, 73, 3);
    if (absLat + (fine - 0.5) * 0.08 > 0.91) {
      return mixRGB([224, 212, 202], [248, 244, 240], fine);
    }
    // Subtle dark equatorial canyon / basalt region
    const canyon = Math.exp(-Math.pow((sy + 0.1) / 0.09, 2)) * (sx > 0.2 ? 0.18 : 0);
    return paletteLookup(palette, clamp01(base * 0.72 + fine * 0.28 - canyon));
  });
  addCraters(canvas, 70, 4431, 0.2, 0.1);
  texture.needsUpdate = true;

  const bump = new THREE.CanvasTexture(canvas);
  bump.wrapS = THREE.RepeatWrapping;
  return { map: texture, bumpMap: bump };
}

export function createJupiterTextures() {
  const palette = [
    { pos: 0.0, color: [110, 82, 62] },
    { pos: 0.22, color: [176, 128, 86] },
    { pos: 0.44, color: [214, 178, 136] },
    { pos: 0.68, color: [236, 216, 184] },
    { pos: 0.85, color: [192, 138, 92] },
    { pos: 1.0, color: [148, 96, 68] },
  ];

  const { texture } = createSphereCanvasTexture(640, 320, (sx, sy, sz, u, v) => {
    const turb = fbm3D(sx * 3.8, sy * 10, sz * 3.8, 82, 5);
    const fine = fbm3D(sx * 9, sy * 18, sz * 9, 88, 3);
    const warpedY = sy + (turb - 0.5) * 0.085;
    const bands =
      Math.sin(warpedY * 22) * 0.34 +
      Math.sin(warpedY * 44 + 1.2) * 0.16 +
      Math.cos(warpedY * 11 - 0.4) * 0.22;
    let t = clamp01(0.5 + bands + (fine - 0.5) * 0.22);
    let rgb = paletteLookup(palette, t);

    // Subtle polar darkening
    const pole = clamp01((Math.abs(sy) - 0.72) / 0.28);
    rgb = mixRGB(rgb, [104, 88, 76], pole * 0.55);

    // Iconic Great Red Spot around southern tropical belt
    const du = Math.min(Math.abs(u - 0.62), 1 - Math.abs(u - 0.62));
    const dv = v - 0.62;
    const distSpot = Math.sqrt((du / 0.055) ** 2 + (dv / 0.036) ** 2);
    if (distSpot < 1.15) {
      const swirlRing = Math.sin(distSpot * 8 + turb * 3) * 0.5 + 0.5;
      const spotCol = mixRGB([196, 86, 56], [228, 138, 96], swirlRing * 0.65);
      const mask = smoothstep(clamp01(1 - distSpot / 1.15));
      rgb = mixRGB(rgb, spotCol, mask * 0.9);
    }

    return rgb;
  });

  return { map: texture };
}

export function createSaturnTextures() {
  const palette = [
    { pos: 0.0, color: [138, 118, 86] },
    { pos: 0.28, color: [192, 168, 122] },
    { pos: 0.58, color: [224, 202, 152] },
    { pos: 0.84, color: [242, 226, 184] },
    { pos: 1.0, color: [212, 186, 136] },
  ];

  const { texture } = createSphereCanvasTexture(512, 256, (sx, sy, sz) => {
    const turb = fbm3D(sx * 3.0, sy * 9.0, sz * 3.0, 94, 4);
    const wy = sy + (turb - 0.5) * 0.03;
    const band = Math.sin(wy * 24) * 0.28 + Math.cos(wy * 46) * 0.12;
    let rgb = paletteLookup(palette, clamp01(0.55 + band + (turb - 0.5) * 0.15));
    const pole = clamp01((Math.abs(sy) - 0.72) / 0.28);
    rgb = mixRGB(rgb, [118, 112, 92], pole * 0.5);
    return rgb;
  });

  const ringTexture = createRingTexture('saturn');
  return { map: texture, ringMap: ringTexture };
}

export function createUranusTextures() {
  const palette = [
    { pos: 0.0, color: [110, 198, 210] },
    { pos: 0.5, color: [158, 228, 236] },
    { pos: 1.0, color: [198, 242, 246] },
  ];

  const { texture } = createSphereCanvasTexture(512, 256, (sx, sy, sz) => {
    const haze = fbm3D(sx * 2.4, sy * 6.0, sz * 2.4, 121, 3);
    const band = Math.sin(sy * 12) * 0.12;
    return paletteLookup(palette, clamp01(0.52 + band + (haze - 0.5) * 0.18));
  });

  const ringTexture = createRingTexture('uranus');
  return { map: texture, ringMap: ringTexture };
}

export function createNeptuneTextures() {
  const palette = [
    { pos: 0.0, color: [22, 48, 138] },
    { pos: 0.35, color: [38, 78, 188] },
    { pos: 0.7, color: [62, 116, 224] },
    { pos: 1.0, color: [130, 178, 246] },
  ];

  const { texture } = createSphereCanvasTexture(512, 256, (sx, sy, sz, u, v) => {
    const turb = fbm3D(sx * 3.2, sy * 8.0, sz * 3.2, 147, 4);
    const wy = sy + (turb - 0.5) * 0.05;
    const band = Math.sin(wy * 18) * 0.25 + Math.cos(wy * 34) * 0.1;
    let rgb = paletteLookup(palette, clamp01(0.46 + band + (turb - 0.5) * 0.2));

    // Bright high-altitude methane cirrus streaks
    const streak = fbm3D(sx * 2.5, sy * 16.0, sz * 2.5, 167, 3);
    if (streak > 0.72) {
      rgb = mixRGB(rgb, [215, 232, 255], (streak - 0.72) * 2.6);
    }

    // Great Dark Spot
    const du = Math.min(Math.abs(u - 0.4), 1 - Math.abs(u - 0.4));
    const dv = v - 0.58;
    const dSpot = Math.sqrt((du / 0.05) ** 2 + (dv / 0.032) ** 2);
    if (dSpot < 1.0) {
      rgb = mixRGB(rgb, [16, 32, 92], smoothstep(1 - dSpot) * 0.7);
    }

    return rgb;
  });

  return { map: texture };
}

/**
 * Generates a 1D radial texture mapped across RingGeometry UVs (u: inner -> outer).
 */
function createRingTexture(type) {
  const width = 512;
  const height = 16;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const rand = mulberry32(type === 'saturn' ? 777 : 888);

  for (let x = 0; x < width; x++) {
    const t = x / (width - 1); // 0 = inner edge, 1 = outer edge
    let r = 220;
    let g = 200;
    let b = 160;
    let a = 0;

    if (type === 'saturn') {
      const fineNoise = Math.sin(t * 240) * 0.1 + Math.sin(t * 530) * 0.06 + (rand() - 0.5) * 0.06;
      if (t < 0.08) {
        a = smoothstep(t / 0.08) * 0.22;
        [r, g, b] = [148, 134, 114];
      } else if (t < 0.22) {
        // C Ring (faint dusky inner ring)
        a = 0.26 + fineNoise * 0.35;
        [r, g, b] = mixRGB([148, 132, 110], [186, 168, 136], (t - 0.08) / 0.14);
      } else if (t < 0.58) {
        // B Ring (bright dense golden-cream ring)
        a = 0.84 + fineNoise * 0.45;
        [r, g, b] = mixRGB([212, 190, 146], [244, 232, 200], Math.sin(((t - 0.22) / 0.36) * Math.PI));
      } else if (t < 0.65) {
        // Cassini Division (famous dark gap)
        a = 0.05;
        [r, g, b] = [90, 82, 70];
      } else if (t < 0.88) {
        // A Ring (slightly cooler silver-gold)
        a = 0.64 + fineNoise * 0.4;
        [r, g, b] = mixRGB([206, 194, 168], [184, 172, 148], (t - 0.65) / 0.23);
        // Encke Gap
        if (t > 0.81 && t < 0.825) a = 0.08;
      } else if (t < 0.96) {
        // Soft taper & delicate F ring
        a = t > 0.91 && t < 0.925 ? 0.32 : 0.04;
        [r, g, b] = [208, 198, 178];
      } else {
        a = 0;
      }
    } else {
      // Uranus: delicate, faint icy-cyan narrow rings
      [r, g, b] = [178, 228, 238];
      const rings = [0.16, 0.3, 0.46, 0.62, 0.78, 0.9];
      for (const pos of rings) {
        const d = Math.abs(t - pos);
        if (d < 0.025) {
          a = Math.max(a, (1 - d / 0.025) * (pos === 0.9 ? 0.46 : 0.24));
        }
      }
    }

    const alphaByte = Math.round(clamp01(a) * 255);
    for (let y = 0; y < height; y++) {
      const idx = (y * width + x) * 4;
      img.data[idx] = r;
      img.data[idx + 1] = g;
      img.data[idx + 2] = b;
      img.data[idx + 3] = alphaByte;
    }
  }

  ctx.putImageData(img, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Radial glow sprite for the Sun corona & subtle star flare.
 */
export function createGlowSpriteTexture(stops) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  for (const s of stops) {
    grad.addColorStop(s.pos, s.color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createStarSpriteTexture() {
  return createGlowSpriteTexture([
    { pos: 0.0, color: 'rgba(255, 255, 255, 1)' },
    { pos: 0.22, color: 'rgba(235, 244, 255, 0.85)' },
    { pos: 0.52, color: 'rgba(180, 210, 255, 0.18)' },
    { pos: 1.0, color: 'rgba(0, 0, 0, 0)' },
  ]);
}
