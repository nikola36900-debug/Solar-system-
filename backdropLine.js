import * as THREE from 'three';

const THEME_PALETTE = [
  new THREE.Color('#5cb8ff'), // Cosmic Cyan
  new THREE.Color('#ffb347'), // Solar Gold
  new THREE.Color('#a78bfa'), // Nebula Violet
  new THREE.Color('#3be8b0'), // Aurora Mint
];

/**
 * Draws the crisp "P.S WORLD" typography and horizontal telemetry line
 * onto a high-resolution offscreen canvas for the 3D backdrop plane.
 */
function paintBackdropCanvas(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const cy = h * 0.52;
  const cx = w * 0.5;

  // Text settings (wide cinematic tracking)
  const fontSize = Math.round(h * 0.27);
  ctx.font = `700 ${fontSize}px "Orbitron", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const label = 'P.S WORLD';
  const letterSpacing = fontSize * 0.22;

  // Measure total spaced width manually for universal browser support
  const chars = [...label];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((sum, cw) => sum + cw, 0) + letterSpacing * (chars.length - 1);

  const lineGap = fontSize * 0.55;
  const leftLineEnd = cx - totalWidth * 0.5 - lineGap;
  const rightLineStart = cx + totalWidth * 0.5 + lineGap;
  const margin = w * 0.035;

  // Helper to draw a sleek tapered glowing horizontal line segment
  const drawEnergyLine = (x1, x2, y, thickness, reverseFade) => {
    const grad = ctx.createLinearGradient(x1, y, x2, y);
    if (reverseFade) {
      grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
      grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.45)');
      grad.addColorStop(0.88, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(1.0, 'rgba(255, 255, 255, 1.0)');
    } else {
      grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
      grad.addColorStop(0.12, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(0.72, 'rgba(255, 255, 255, 0.45)');
      grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    }

    // Soft halo stroke
    ctx.save();
    ctx.strokeStyle = grad;
    ctx.lineWidth = thickness * 3.6;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();

    // Crisp core stroke
    ctx.globalAlpha = 1.0;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
    ctx.restore();
  };

  // Main horizontal horizon line split neatly around "P.S WORLD"
  drawEnergyLine(margin, leftLineEnd, cy, 3.2, true);
  drawEnergyLine(rightLineStart, w - margin, cy, 3.2, false);

  // Delicate secondary offset hairlines for a high-tech look
  drawEnergyLine(leftLineEnd - w * 0.14, leftLineEnd - 24, cy + 16, 1.1, true);
  drawEnergyLine(rightLineStart + 24, rightLineStart + w * 0.14, cy + 16, 1.1, false);

  // Terminal diamond / node accents beside the title
  const drawNode = (nx, ny) => {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 18;
    ctx.translate(nx, ny);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5.5, -5.5, 11, 11);
    ctx.restore();
  };
  drawNode(leftLineEnd, cy);
  drawNode(rightLineStart, cy);

  // Draw crisp spaced "P.S WORLD" lettering with layered soft glow
  const drawSpacedText = (xCenter, yCenter) => {
    let cursorX = xCenter - totalWidth * 0.5;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const cw = widths[i];
      ctx.fillText(ch, cursorX + cw * 0.5, yCenter);
      cursorX += cw + letterSpacing;
    }
  };

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.85)';
  ctx.shadowBlur = 28;
  drawSpacedText(cx, cy + 2);
  ctx.shadowBlur = 10;
  drawSpacedText(cx, cy + 2);
  ctx.restore();

  // Subtle tiny subtitle accent beneath the title
  ctx.save();
  ctx.font = `500 ${Math.round(h * 0.048)}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.textAlign = 'center';
  const sub = 'C L I C K   T O   P U L S E';
  ctx.fillText(sub, cx, cy + fontSize * 0.72);
  ctx.restore();
}

/**
 * Creates an interactive 3D glowing horizon line reading "P.S WORLD"
 * positioned gracefully behind the entire Solar System.
 */
export function createBackdropLine() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 420;
  paintBackdropCanvas(canvas);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  // Refresh typography cleanly once Orbitron webfont finishes loading
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      paintBackdropCanvas(canvas);
      texture.needsUpdate = true;
    });
  }

  let themeIndex = 0;
  const targetAccent = THEME_PALETTE[0].clone();

  const uniforms = {
    uMap: { value: texture },
    uTime: { value: 0 },
    uHover: { value: 0 },
    uBaseColor: { value: new THREE.Color('#dbeeff') },
    uAccent: { value: THEME_PALETTE[0].clone() },
    uRippleProgress: { value: 2.0 }, // >1.5 = inactive
    uRippleOrigin: { value: 0.5 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uHover;
      uniform vec3 uBaseColor;
      uniform vec3 uAccent;
      uniform float uRippleProgress;
      uniform float uRippleOrigin;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.01) discard;

        // Smooth ambient light sweep gliding across the line
        float sweepPos = fract(uTime * 0.075);
        float sweep = exp(-pow((vUv.x - sweepPos) * 7.5, 2.0)) * 0.65;

        // Expanding ripple wave triggered on click
        float distFromClick = abs(vUv.x - uRippleOrigin);
        float ring = exp(-pow((distFromClick - uRippleProgress) * 16.0, 2.0));
        float rippleFade = clamp(1.0 - uRippleProgress * 0.9, 0.0, 1.0);
        float ripple = ring * rippleFade * 1.45;

        // Gentle breathing pulse
        float breathe = 0.88 + 0.12 * sin(uTime * 1.25);

        vec3 tint = mix(uAccent, uBaseColor, 0.42);
        vec3 col = tint * (0.58 + uHover * 0.48) * breathe;
        col += mix(uAccent, vec3(1.0), 0.55) * (sweep * (0.55 + uHover * 0.6) + ripple);

        float alpha = tex.a * clamp(0.46 + uHover * 0.36 + sweep * 0.28 + ripple * 0.55, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  // Wide cinematic plane behind Neptune's orbit (radius 96 -> z = -152)
  const planeWidth = 230;
  const planeHeight = planeWidth * (canvas.height / canvas.width);
  const geo = new THREE.PlaneGeometry(planeWidth, planeHeight);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(0, 12, -152);
  mesh.rotation.x = -0.14; // slightly tilted toward default elevated camera
  mesh.renderOrder = -1;

  // Forgiving invisible hit box for hover/click interactions
  const hitMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(planeWidth * 0.86, planeHeight * 0.56),
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
  );
  hitMesh.userData.isBackdropLine = true;
  mesh.add(hitMesh);

  // Subtle horizontal parallax anchor
  const group = new THREE.Group();
  group.add(mesh);

  let isHovered = false;

  function setHovered(hovered) {
    isHovered = hovered;
  }

  function triggerPulse(hitUvX = 0.5) {
    uniforms.uRippleOrigin.value = THREE.MathUtils.clamp(hitUvX, 0.05, 0.95);
    uniforms.uRippleProgress.value = 0.0;
    themeIndex = (themeIndex + 1) % THEME_PALETTE.length;
    targetAccent.copy(THEME_PALETTE[themeIndex]);
  }

  function update(dt, elapsedTime, pointerX = 0, pointerY = 0) {
    uniforms.uTime.value = elapsedTime;

    // Smooth hover fade
    const targetHover = isHovered ? 1.0 : 0.0;
    uniforms.uHover.value += (targetHover - uniforms.uHover.value) * Math.min(dt * 8, 1);

    // Smooth accent color transition
    uniforms.uAccent.value.lerp(targetAccent, Math.min(dt * 5, 1));

    // Advance click ripple wave
    if (uniforms.uRippleProgress.value < 1.6) {
      uniforms.uRippleProgress.value += dt * 1.15;
    }

    // Very subtle parallax float reacting to mouse position
    const targetX = -pointerX * 3.2;
    const targetY = -pointerY * 1.8;
    group.position.x += (targetX - group.position.x) * Math.min(dt * 2.5, 1);
    group.position.y += (targetY - group.position.y) * Math.min(dt * 2.5, 1);
  }

  return {
    group,
    mesh,
    hitMesh,
    setHovered,
    triggerPulse,
    update,
  };
}
