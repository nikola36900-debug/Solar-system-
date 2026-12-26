import * as THREE from 'three';
import {
  createSunTexture,
  createMercuryTextures,
  createVenusTextures,
  createEarthTextures,
  createMoonTexture,
  createMarsTextures,
  createJupiterTextures,
  createSaturnTextures,
  createUranusTextures,
  createNeptuneTextures,
  createGlowSpriteTexture,
  createStarSpriteTexture,
} from './textures.js';
import { SOLAR_SYSTEM_BODIES } from '../data/solarSystemData.js';
import { createBackdropLine } from './backdropLine.js';

/**
 * Creates a deep-space navy/black backdrop dome with a subtle galactic glow.
 */
function createSpaceDome() {
  const geo = new THREE.SphereGeometry(420, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#02040d') },
      uMidColor: { value: new THREE.Color('#060c1f') },
      uBandColor: { value: new THREE.Color('#0e1a3a') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uBandColor;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float elev = abs(dir.y);
        float band = exp(-pow((dir.y * 0.92 + dir.x * 0.32) * 3.8, 2.0));
        vec3 col = mix(uMidColor, uTopColor, smoothstep(0.0, 0.85, elev));
        col += uBandColor * band * 0.38;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Multi-layered starfield with subtle realistic stellar temperatures
 * plus a tilted Milky Way star band.
 */
function createStarfield() {
  const group = new THREE.Group();
  const spriteTex = createStarSpriteTexture();

  const buildLayer = (count, minR, maxR, size, opacity, bandOnly = false) => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color('#d8e6ff'),
      new THREE.Color('#ffffff'),
      new THREE.Color('#b8d4ff'),
      new THREE.Color('#fff2d6'),
      new THREE.Color('#ffd9b3'),
    ];

    for (let i = 0; i < count; i++) {
      const r = minR + Math.random() * (maxR - minR);
      const theta = Math.random() * Math.PI * 2;
      let y;
      if (bandOnly) {
        // Concentrated around galactic plane
        y = (Math.random() - 0.5) * 2;
        y = Math.sign(y) * Math.pow(Math.abs(y), 2.8) * 0.32;
      } else {
        y = Math.random() * 2 - 1;
      }
      const sinPhi = Math.sqrt(Math.max(0, 1 - y * y));

      positions[i * 3] = r * sinPhi * Math.cos(theta);
      positions[i * 3 + 1] = r * y;
      positions[i * 3 + 2] = r * sinPhi * Math.sin(theta);

      const col = palette[Math.floor(Math.random() * palette.length)];
      const brightness = 0.65 + Math.random() * 0.35;
      colors[i * 3] = col.r * brightness;
      colors[i * 3 + 1] = col.g * brightness;
      colors[i * 3 + 2] = col.b * brightness;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size,
      map: spriteTex,
      vertexColors: true,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });

    return new THREE.Points(geo, mat);
  };

  group.add(buildLayer(4200, 195, 360, 1.45, 0.88, false));
  group.add(buildLayer(950, 210, 340, 2.5, 0.95, false));

  const milkyWay = buildLayer(1800, 230, 360, 1.9, 0.36, true);
  milkyWay.rotation.z = 0.34;
  milkyWay.rotation.x = 0.22;
  group.add(milkyWay);

  return group;
}

/**
 * Fresnel atmospheric rim glow shader for planets.
 */
function createAtmosphereMesh(radius, hexColor, intensity = 0.65, power = 3.2) {
  const geo = new THREE.SphereGeometry(radius, 40, 32);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uIntensity: { value: intensity },
      uPower: { value: power },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      void main() {
        float rim = pow(clamp(0.72 - dot(vNormal, vViewDir), 0.0, 1.0), uPower);
        gl_FragColor = vec4(uColor, rim * uIntensity);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Animated solar corona shell shader surrounding the Sun.
 */
function createSunCoronaShader(radius) {
  const geo = new THREE.SphereGeometry(radius, 48, 36);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    uniforms: {
      uTime: { value: 0 },
      uInnerColor: { value: new THREE.Color('#ffbe55') },
      uOuterColor: { value: new THREE.Color('#ff4e0a') },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vObjPos;
      void main() {
        vObjPos = normalize(position);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vObjPos;
      uniform float uTime;
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
      void main() {
        float rim = clamp(0.68 - dot(vNormal, vViewDir), 0.0, 1.0);
        float flare = 0.88 + 0.12 * sin(vObjPos.x * 9.0 + uTime * 1.4) * cos(vObjPos.y * 8.0 - uTime * 1.1);
        float glow = pow(rim, 2.2) * flare * 1.15;
        vec3 col = mix(uOuterColor, uInnerColor, pow(rim, 0.85));
        gl_FragColor = vec4(col, glow);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Builds a RingGeometry with radial UVs (u=0 inner edge, u=1 outer edge).
 */
function createPlanetaryRingMesh(innerRadius, outerRadius, ringTexture, opacity = 0.92) {
  const geo = new THREE.RingGeometry(innerRadius, outerRadius, 128, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const v3 = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v3.fromBufferAttribute(pos, i);
    const radius = v3.length();
    const u = (radius - innerRadius) / (outerRadius - innerRadius);
    uv.setXY(i, u, 0.5);
  }

  const mat = new THREE.MeshStandardMaterial({
    map: ringTexture,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0.05,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds a thin, crisp orbital path ellipse/circle line.
 */
function createOrbitLine(radius, accentHex) {
  const segments = 192;
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#7ca8e8'),
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const line = new THREE.LineLoop(geo, mat);
  line.userData.accent = new THREE.Color(accentHex);
  line.userData.baseColor = new THREE.Color('#7ca8e8');
  return line;
}

/**
 * Lightweight instanced asteroid belt between Mars and Jupiter.
 */
function createAsteroidBelt() {
  const count = 1300;
  const geo = new THREE.DodecahedronGeometry(0.14, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: '#9b9388',
    roughness: 0.92,
    metalness: 0.08,
  });

  const belt = new THREE.InstancedMesh(geo, mat, count);
  belt.instanceMatrix.setUsage(THREE.StaticDrawUsage);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 38.8 + Math.random() * 5.6 + (Math.random() - 0.5) * 0.8;
    const y = (Math.random() - 0.5) * 1.65;

    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    const sx = 0.5 + Math.random() * 1.6;
    const sy = 0.45 + Math.random() * 1.3;
    const sz = 0.5 + Math.random() * 1.5;
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    belt.setMatrixAt(i, dummy.matrix);

    const shade = 0.58 + Math.random() * 0.42;
    color.setRGB(0.62 * shade, 0.58 * shade, 0.54 * shade);
    belt.setColorAt(i, color);
  }

  belt.instanceMatrix.needsUpdate = true;
  if (belt.instanceColor) belt.instanceColor.needsUpdate = true;
  return belt;
}

/**
 * Builds the entire interactive 3D Solar System scene.
 * Accepts an optional onProgress(pct, message) callback for the loading screen.
 */
export function buildSolarSystemScene(onProgress = () => {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#030612');

  onProgress(15, 'Illuminating deep-space starfield…');
  scene.add(createSpaceDome());
  const starfield = createStarfield();
  scene.add(starfield);

  // Interactive glowing horizon line reading "P.S WORLD" behind the Solar System
  const backdropLine = createBackdropLine();
  scene.add(backdropLine.group);

  // Subtle fill lighting so night hemispheres remain readable & cinematic
  const ambientLight = new THREE.AmbientLight('#273a66', 0.42);
  scene.add(ambientLight);
  const hemiLight = new THREE.HemisphereLight('#5c82c2', '#10182b', 0.22);
  scene.add(hemiLight);

  // Strong warm Sunlight at origin
  const sunLight = new THREE.PointLight('#fff4de', 3.4, 0, 0.08);
  sunLight.position.set(0, 0, 0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 6;
  sunLight.shadow.camera.far = 160;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const entries = [];
  const entriesById = new Map();
  const clickableTargets = [];
  const orbitLines = [];

  let sunCoronaMesh = null;
  let sunGlowInner = null;
  let sunGlowOuter = null;
  let earthCloudsMesh = null;
  let moonPivot = null;

  const generateTextures = (id) => {
    switch (id) {
      case 'sun':
        return { map: createSunTexture() };
      case 'mercury':
        return createMercuryTextures();
      case 'venus':
        return createVenusTextures();
      case 'earth':
        return createEarthTextures();
      case 'mars':
        return createMarsTextures();
      case 'jupiter':
        return createJupiterTextures();
      case 'saturn':
        return createSaturnTextures();
      case 'uranus':
        return createUranusTextures();
      case 'neptune':
        return createNeptuneTextures();
      default:
        return {};
    }
  };

  SOLAR_SYSTEM_BODIES.forEach((data, index) => {
    const pct = 22 + Math.round((index / SOLAR_SYSTEM_BODIES.length) * 62);
    onProgress(pct, `Synthesizing ${data.name}…`);

    const orbitTiltGroup = new THREE.Group();
    orbitTiltGroup.rotation.z = data.orbitInclination || 0;
    scene.add(orbitTiltGroup);

    let orbitLine = null;
    if (data.orbitRadius > 0) {
      orbitLine = createOrbitLine(data.orbitRadius, data.accent);
      orbitTiltGroup.add(orbitLine);
      orbitLines.push(orbitLine);
    }

    const bodyGroup = new THREE.Group();
    const angle = data.initialAngle || 0;
    bodyGroup.position.set(
      Math.cos(angle) * data.orbitRadius,
      0,
      Math.sin(angle) * data.orbitRadius
    );
    orbitTiltGroup.add(bodyGroup);

    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.z = THREE.MathUtils.degToRad(data.axialTiltDeg || 0);
    bodyGroup.add(tiltGroup);

    const tex = generateTextures(data.id);
    const sphereGeo = new THREE.SphereGeometry(data.radius, 56, 42);
    let mesh;

    if (data.id === 'sun') {
      const sunMat = new THREE.MeshBasicMaterial({
        map: tex.map,
        color: new THREE.Color('#fff2cf'),
      });
      mesh = new THREE.Mesh(sphereGeo, sunMat);
      tiltGroup.add(mesh);

      // Animated Fresnel corona shader
      sunCoronaMesh = createSunCoronaShader(data.radius * 1.18);
      bodyGroup.add(sunCoronaMesh);

      // Layered additive glow sprites
      const innerTex = createGlowSpriteTexture([
        { pos: 0.0, color: 'rgba(255, 240, 190, 0.9)' },
        { pos: 0.25, color: 'rgba(255, 178, 66, 0.52)' },
        { pos: 0.6, color: 'rgba(255, 108, 22, 0.14)' },
        { pos: 1.0, color: 'rgba(0, 0, 0, 0)' },
      ]);
      const outerTex = createGlowSpriteTexture([
        { pos: 0.0, color: 'rgba(255, 190, 95, 0.42)' },
        { pos: 0.35, color: 'rgba(255, 128, 35, 0.16)' },
        { pos: 0.72, color: 'rgba(180, 68, 12, 0.04)' },
        { pos: 1.0, color: 'rgba(0, 0, 0, 0)' },
      ]);

      sunGlowInner = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: innerTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        })
      );
      sunGlowInner.scale.set(data.radius * 4.0, data.radius * 4.0, 1);
      bodyGroup.add(sunGlowInner);

      sunGlowOuter = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: outerTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        })
      );
      sunGlowOuter.scale.set(data.radius * 6.8, data.radius * 6.8, 1);
      bodyGroup.add(sunGlowOuter);
    } else {
      const matParams = {
        map: tex.map,
        roughness: data.id === 'earth' ? 0.95 : data.type === 'Terrestrial Planet' ? 0.9 : 0.78,
        metalness: 0.04,
      };
      if (tex.bumpMap) {
        matParams.bumpMap = tex.bumpMap;
        matParams.bumpScale = data.id === 'mercury' ? 0.06 : 0.04;
      }
      if (tex.roughnessMap) {
        matParams.roughnessMap = tex.roughnessMap;
      }

      const planetMat = new THREE.MeshStandardMaterial(matParams);
      mesh = new THREE.Mesh(sphereGeo, planetMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      tiltGroup.add(mesh);

      // Earth clouds + orbiting Moon
      if (data.id === 'earth') {
        const cloudsGeo = new THREE.SphereGeometry(data.radius * 1.018, 48, 36);
        const cloudsMat = new THREE.MeshStandardMaterial({
          map: tex.cloudsMap,
          transparent: true,
          opacity: 0.82,
          roughness: 0.95,
          depthWrite: false,
        });
        earthCloudsMesh = new THREE.Mesh(cloudsGeo, cloudsMat);
        tiltGroup.add(earthCloudsMesh);

        // Orbiting Moon
        moonPivot = new THREE.Group();
        moonPivot.rotation.z = 0.09;
        bodyGroup.add(moonPivot);
        const moonMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.4, 28, 20),
          new THREE.MeshStandardMaterial({
            map: createMoonTexture(),
            roughness: 0.94,
            metalness: 0.02,
          })
        );
        moonMesh.position.set(3.25, 0, 0);
        moonMesh.castShadow = true;
        moonMesh.receiveShadow = true;
        moonPivot.add(moonMesh);
      }

      // Atmospheric glow halos
      const atmosphereConfigs = {
        venus: { color: '#f2c57e', scale: 1.08, intensity: 0.42, power: 3.0 },
        earth: { color: '#58b0ff', scale: 1.09, intensity: 0.72, power: 3.1 },
        mars: { color: '#e87e54', scale: 1.06, intensity: 0.28, power: 3.4 },
        jupiter: { color: '#d8ad82', scale: 1.045, intensity: 0.24, power: 3.8 },
        saturn: { color: '#ebd5a2', scale: 1.045, intensity: 0.22, power: 3.8 },
        uranus: { color: '#86e8f2', scale: 1.07, intensity: 0.45, power: 3.2 },
        neptune: { color: '#4d8aff', scale: 1.08, intensity: 0.52, power: 3.0 },
      };
      const atmo = atmosphereConfigs[data.id];
      if (atmo) {
        bodyGroup.add(createAtmosphereMesh(data.radius * atmo.scale, atmo.color, atmo.intensity, atmo.power));
      }

      // Ring systems (Saturn & Uranus)
      if (data.rings && tex.ringMap) {
        const ringMesh = createPlanetaryRingMesh(
          data.rings.innerRadius,
          data.rings.outerRadius,
          tex.ringMap,
          data.rings.type === 'saturn' ? 0.94 : 0.72
        );
        tiltGroup.add(ringMesh);
      }
    }

    // Invisible forgiving hit target for effortless clicking from afar
    const hitRadius = Math.max(data.radius * 1.45, 2.35);
    const hitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(hitRadius, 16, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.userData.bodyId = data.id;
    bodyGroup.add(hitMesh);
    clickableTargets.push(hitMesh);

    const entry = {
      data,
      angle,
      orbitTiltGroup,
      bodyGroup,
      tiltGroup,
      mesh,
      orbitLine,
      hitMesh,
    };

    entries.push(entry);
    entriesById.set(data.id, entry);
  });

  onProgress(90, 'Scattering main asteroid belt…');
  const asteroidBelt = createAsteroidBelt();
  scene.add(asteroidBelt);

  onProgress(100, 'Ready for launch');

  function update(dt, elapsedTime, speedMultiplier, isPlaying, pointerX = 0, pointerY = 0) {
    // Subtle deep-space drift even when paused
    starfield.rotation.y += dt * 0.0025;
    backdropLine.update(dt, elapsedTime, pointerX, pointerY);

    // Gentle living pulse on the Sun's corona
    if (sunCoronaMesh) {
      sunCoronaMesh.material.uniforms.uTime.value = elapsedTime;
    }
    if (sunGlowInner) {
      const s = 7.4 * (3.95 + Math.sin(elapsedTime * 1.8) * 0.14);
      sunGlowInner.scale.set(s, s, 1);
    }
    if (sunGlowOuter) {
      const s = 7.4 * (6.75 + Math.cos(elapsedTime * 1.15) * 0.22);
      sunGlowOuter.scale.set(s, s, 1);
    }

    if (!isPlaying) return;

    const simDt = dt * speedMultiplier;

    for (const entry of entries) {
      const d = entry.data;
      // Continuous self-rotation
      entry.mesh.rotation.y += d.rotationSpeed * simDt * 0.65;

      // Orbit around the Sun
      if (d.orbitRadius > 0) {
        entry.angle += d.orbitSpeed * 0.26 * simDt;
        entry.bodyGroup.position.set(
          Math.cos(entry.angle) * d.orbitRadius,
          0,
          Math.sin(entry.angle) * d.orbitRadius
        );
      }
    }

    if (earthCloudsMesh) {
      earthCloudsMesh.rotation.y += 0.36 * simDt;
    }
    if (moonPivot) {
      moonPivot.rotation.y += 1.25 * simDt;
    }
    asteroidBelt.rotation.y += 0.018 * simDt;
  }

  function setOrbitsVisible(visible) {
    for (const line of orbitLines) {
      line.visible = visible;
    }
  }

  function highlightOrbit(selectedId) {
    for (const entry of entries) {
      if (!entry.orbitLine) continue;
      const mat = entry.orbitLine.material;
      if (entry.data.id === selectedId) {
        mat.color.copy(entry.orbitLine.userData.accent);
        mat.opacity = 0.78;
      } else {
        mat.color.copy(entry.orbitLine.userData.baseColor);
        mat.opacity = selectedId ? 0.14 : 0.22;
      }
    }
  }

  return {
    scene,
    entries,
    entriesById,
    clickableTargets,
    backdropLine,
    update,
    setOrbitsVisible,
    highlightOrbit,
  };
}
