import './style.css';
import * as THREE from 'three';
import {
  SOLAR_SYSTEM_BODIES,
  BASE_EARTH_DAYS_PER_SECOND,
} from './data/solarSystemData.js';
import { buildSolarSystemScene } from './scene/createSolarSystem.js';
import { createPostProcessing } from './scene/postProcessing.js';
import { CameraController } from './scene/cameraController.js';

// ---------------------------------------------------------------------------
// Application State
// ---------------------------------------------------------------------------
const state = {
  isPlaying: true,
  speedMultiplier: 1.0,
  showOrbits: true,
  showLabels: true,
  selectedId: null,
  searchQuery: '',
  hoveredId: null,
};

// ---------------------------------------------------------------------------
// DOM References
// ---------------------------------------------------------------------------
const el = {
  container: document.getElementById('scene-container'),
  labelsLayer: document.getElementById('labels-layer'),
  loadingScreen: document.getElementById('loading-screen'),
  loadingStatus: document.getElementById('loading-status'),
  loadingBar: document.getElementById('loading-bar'),
  webglError: document.getElementById('webgl-error'),
  webglErrorMessage: document.getElementById('webgl-error-message'),

  // Top nav
  navExplore: document.getElementById('nav-explore'),
  navAbout: document.getElementById('nav-about'),
  navControls: document.getElementById('nav-controls'),
  mobileMenuBtn: document.getElementById('mobile-menu-btn'),

  // Left panel
  leftPanel: document.getElementById('left-panel'),
  bodyCount: document.getElementById('body-count'),
  searchInput: document.getElementById('planet-search'),
  searchClear: document.getElementById('search-clear'),
  planetList: document.getElementById('planet-list'),

  // Right panel
  rightPanel: document.getElementById('right-panel'),
  closeInfoBtn: document.getElementById('close-info-btn'),
  infoAccentBar: document.getElementById('info-accent-bar'),
  infoSwatch: document.getElementById('info-swatch'),
  infoOrder: document.getElementById('info-order'),
  infoName: document.getElementById('info-name'),
  infoType: document.getElementById('info-type'),
  infoSummary: document.getElementById('info-summary'),
  btnFocusPlanet: document.getElementById('btn-focus-planet'),
  btnPrevPlanet: document.getElementById('btn-prev-planet'),
  btnNextPlanet: document.getElementById('btn-next-planet'),
  infoStats: document.getElementById('info-stats'),
  infoDataNote: document.getElementById('info-data-note'),
  infoFacts: document.getElementById('info-facts'),

  // Bottom dock
  btnPlayPause: document.getElementById('btn-play-pause'),
  playIcon: document.getElementById('play-icon'),
  pauseIcon: document.getElementById('pause-icon'),
  playPauseLabel: document.getElementById('play-pause-label'),
  btnResetView: document.getElementById('btn-reset-view'),
  speedSlider: document.getElementById('speed-slider'),
  speedIndicator: document.getElementById('speed-indicator'),
  presetBtns: Array.from(document.querySelectorAll('.preset-btn')),
  btnToggleOrbits: document.getElementById('btn-toggle-orbits'),
  btnToggleLabels: document.getElementById('btn-toggle-labels'),
  statusDot: document.getElementById('status-dot'),
  simRateText: document.getElementById('sim-rate-text'),

  // Welcome & Modals
  welcomeCard: document.getElementById('welcome-card'),
  welcomeDismiss: document.getElementById('welcome-dismiss'),
  aboutModal: document.getElementById('about-modal'),
  controlsModal: document.getElementById('controls-modal'),
};

function updateLoading(pct, text) {
  if (el.loadingBar) el.loadingBar.style.width = `${pct}%`;
  if (el.loadingStatus) el.loadingStatus.textContent = text;
}

function showWebGLError(message) {
  el.loadingScreen.classList.add('fade-out');
  if (message) el.webglErrorMessage.textContent = message;
  el.webglError.classList.remove('hidden');
}

function isWebGLSupported() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Initialize Renderer, Scene, Camera & UI
// ---------------------------------------------------------------------------
function init() {
  if (!isWebGLSupported()) {
    showWebGLError('WebGL is disabled or unsupported in this browser.');
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.error('Failed to create WebGLRenderer:', err);
    showWebGLError('Could not initialize the WebGL 3D renderer on this device.');
    return;
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  el.container.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(48, width / height, 0.25, 900);
  const cameraController = new CameraController(camera, renderer.domElement);

  // Build scene on next frame so the loading screen paints smoothly first
  requestAnimationFrame(() => {
    setTimeout(() => {
      try {
        const solar = buildSolarSystemScene(updateLoading);
        const post = createPostProcessing(renderer, solar.scene, camera, width, height);

        wireApplication(renderer, camera, cameraController, solar, post);
      } catch (err) {
        console.error('Scene build error:', err);
        showWebGLError('An unexpected error occurred while building the 3D scene.');
      }
    }, 60);
  });
}

function wireApplication(renderer, camera, cameraController, solar, post) {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const projected = new THREE.Vector3();
  const labelWorldPos = new THREE.Vector3();

  // Build floating 3D HTML labels
  const labelElements = new Map();
  for (const entry of solar.entries) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'planet-label';
    btn.style.setProperty('--label-accent', entry.data.accent);
    btn.innerHTML = `<span class="planet-label-dot"></span><span>${entry.data.name}</span>`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      selectBody(entry.data.id, true);
    });
    el.labelsLayer.appendChild(btn);
    labelElements.set(entry.data.id, btn);
  }

  // Render Left Planet List
  function renderPlanetList() {
    const q = state.searchQuery.trim().toLowerCase();
    const filtered = SOLAR_SYSTEM_BODIES.filter((b) => {
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.type.toLowerCase().includes(q) ||
        b.shortType.toLowerCase().includes(q)
      );
    });

    el.bodyCount.textContent = String(filtered.length);
    el.planetList.innerHTML = '';

    if (filtered.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty-search';
      li.textContent = `No celestial body matches "${state.searchQuery}"`;
      el.planetList.appendChild(li);
      return;
    }

    filtered.forEach((body) => {
      const keyNum = SOLAR_SYSTEM_BODIES.indexOf(body) + 1;
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `planet-item${state.selectedId === body.id ? ' active' : ''}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', state.selectedId === body.id ? 'true' : 'false');
      btn.style.setProperty('--item-accent', body.accent);

      const swatch = document.createElement('span');
      swatch.className = `planet-swatch${body.hasRingIcon ? ' has-ring' : ''}`;
      swatch.style.background = body.swatchGradient;

      const meta = document.createElement('span');
      meta.className = 'planet-item-meta';
      const name = document.createElement('span');
      name.className = 'planet-item-name';
      name.textContent = body.name;
      const type = document.createElement('span');
      type.className = 'planet-item-type';
      type.textContent = body.shortType;
      meta.append(name, type);

      const key = document.createElement('span');
      key.className = 'planet-item-key';
      key.textContent = String(keyNum);

      btn.append(swatch, meta, key);
      btn.addEventListener('click', () => {
        selectBody(body.id, true);
        el.leftPanel.classList.remove('open');
      });

      li.appendChild(btn);
      el.planetList.appendChild(li);
    });
  }

  // Update Right Information Panel
  function populateInfoPanel(body) {
    el.infoAccentBar.style.background = body.accent;
    el.infoAccentBar.style.boxShadow = `0 0 14px ${body.accent}`;
    el.infoSwatch.style.background = body.swatchGradient;
    el.infoSwatch.className = `info-swatch${body.hasRingIcon ? ' has-ring' : ''}`;
    el.infoOrder.textContent = body.orderLabel;
    el.infoName.textContent = body.name;
    el.infoType.textContent = body.type;
    el.infoSummary.textContent = body.summary;

    el.infoStats.innerHTML = '';
    for (const st of body.stats) {
      const card = document.createElement('div');
      card.className = 'stat-card';
      card.innerHTML = `
        <span class="stat-label">${st.label}</span>
        <span class="stat-value">${st.value}</span>
        <span class="stat-note">${st.note}</span>
      `;
      el.infoStats.appendChild(card);
    }

    el.infoDataNote.textContent = body.dataNote;

    el.infoFacts.innerHTML = '';
    for (const fact of body.facts) {
      const li = document.createElement('li');
      li.style.setProperty('--fact-accent', body.accent);
      li.textContent = fact;
      el.infoFacts.appendChild(li);
    }

    el.rightPanel.classList.remove('collapsed');
    el.rightPanel.scrollTop = 0;
  }

  function selectBody(id, shouldFocus = true) {
    const entry = solar.entriesById.get(id);
    if (!entry) return;

    state.selectedId = id;
    populateInfoPanel(entry.data);
    renderPlanetList();
    solar.highlightOrbit(id);

    labelElements.forEach((lbl, lid) => {
      lbl.classList.toggle('active', lid === id);
    });

    if (shouldFocus) {
      cameraController.focusOn(entry);
    }
  }

  function clearSelection(resetCam = false) {
    state.selectedId = null;
    el.rightPanel.classList.add('collapsed');
    renderPlanetList();
    solar.highlightOrbit(null);
    labelElements.forEach((lbl) => lbl.classList.remove('active'));
    if (resetCam) {
      cameraController.resetView();
    } else {
      cameraController.clearTracking();
    }
  }

  function stepSelection(delta) {
    const idx = SOLAR_SYSTEM_BODIES.findIndex((b) => b.id === state.selectedId);
    const nextIdx =
      idx === -1
        ? 0
        : (idx + delta + SOLAR_SYSTEM_BODIES.length) % SOLAR_SYSTEM_BODIES.length;
    selectBody(SOLAR_SYSTEM_BODIES[nextIdx].id, true);
  }

  // Controls sync helpers
  function syncSpeedUI() {
    el.speedSlider.value = String(state.speedMultiplier);
    el.speedIndicator.textContent = `${state.speedMultiplier.toFixed(1)}×`;
    el.presetBtns.forEach((btn) => {
      const preset = parseFloat(btn.dataset.speed);
      btn.classList.toggle('active', Math.abs(preset - state.speedMultiplier) < 0.05);
    });
    const daysPerSec = Math.round(BASE_EARTH_DAYS_PER_SECOND * state.speedMultiplier);
    el.simRateText.textContent = state.isPlaying ? `~${daysPerSec} days/s` : 'Paused';
  }

  function setSpeed(val) {
    state.speedMultiplier = Math.max(0.1, Math.min(15, Number(val) || 1));
    syncSpeedUI();
  }

  function setPlaying(playing) {
    state.isPlaying = playing;
    el.playIcon.classList.toggle('hidden', playing);
    el.pauseIcon.classList.toggle('hidden', !playing);
    el.playPauseLabel.textContent = playing ? 'Pause' : 'Play';
    el.btnPlayPause.classList.toggle('paused', !playing);
    el.statusDot.classList.toggle('paused', !playing);
    el.statusDot.classList.toggle('running', playing);
    syncSpeedUI();
  }

  function setOrbits(visible) {
    state.showOrbits = visible;
    solar.setOrbitsVisible(visible);
    el.btnToggleOrbits.classList.toggle('active', visible);
    el.btnToggleOrbits.setAttribute('aria-pressed', String(visible));
  }

  function setLabels(visible) {
    state.showLabels = visible;
    el.labelsLayer.style.display = visible ? 'block' : 'none';
    el.btnToggleLabels.classList.toggle('active', visible);
    el.btnToggleLabels.setAttribute('aria-pressed', String(visible));
  }

  // Modal helpers
  function setActiveNav(which) {
    el.navExplore.classList.toggle('active', which === 'explore');
    el.navAbout.classList.toggle('active', which === 'about');
    el.navControls.classList.toggle('active', which === 'controls');
  }

  function openModal(id) {
    el.aboutModal.classList.toggle('hidden', id !== 'about-modal');
    el.controlsModal.classList.toggle('hidden', id !== 'controls-modal');
    if (id === 'about-modal') setActiveNav('about');
    else if (id === 'controls-modal') setActiveNav('controls');
    else setActiveNav('explore');
  }

  // Event listeners — Top Nav & Modals
  el.navExplore.addEventListener('click', () => openModal(null));
  el.navAbout.addEventListener('click', () => openModal('about-modal'));
  el.navControls.addEventListener('click', () => openModal('controls-modal'));

  document.querySelectorAll('.modal-close').forEach((btn) => {
    btn.addEventListener('click', () => openModal(null));
  });
  [el.aboutModal, el.controlsModal].forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) openModal(null);
    });
  });

  el.mobileMenuBtn.addEventListener('click', () => {
    el.leftPanel.classList.toggle('open');
  });

  el.welcomeDismiss.addEventListener('click', () => {
    el.welcomeCard.classList.add('hidden');
  });

  // Search box
  el.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    el.searchClear.classList.toggle('hidden', !state.searchQuery);
    renderPlanetList();
  });
  el.searchClear.addEventListener('click', () => {
    state.searchQuery = '';
    el.searchInput.value = '';
    el.searchClear.classList.add('hidden');
    renderPlanetList();
    el.searchInput.focus();
  });

  // Info panel actions
  el.closeInfoBtn.addEventListener('click', () => clearSelection(false));
  el.btnFocusPlanet.addEventListener('click', () => {
    if (state.selectedId) {
      const entry = solar.entriesById.get(state.selectedId);
      if (entry) cameraController.focusOn(entry);
    }
  });
  el.btnPrevPlanet.addEventListener('click', () => stepSelection(-1));
  el.btnNextPlanet.addEventListener('click', () => stepSelection(1));

  // Bottom dock controls
  el.btnPlayPause.addEventListener('click', () => setPlaying(!state.isPlaying));
  el.btnResetView.addEventListener('click', () => clearSelection(true));
  el.speedSlider.addEventListener('input', (e) => setSpeed(e.target.value));
  el.presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => setSpeed(btn.dataset.speed));
  });
  el.btnToggleOrbits.addEventListener('click', () => setOrbits(!state.showOrbits));
  el.btnToggleLabels.addEventListener('click', () => setLabels(!state.showLabels));

  // Pointer raycasting for click & hover (distinguish click from drag)
  let pointerDownPos = { x: 0, y: 0 };
  let isHoveringBackdrop = false;
  const dom = renderer.domElement;

  const updatePointer = (event) => {
    const rect = dom.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  };

  dom.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  dom.addEventListener('pointermove', (e) => {
    updatePointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(solar.clickableTargets, false);
    const hitId = hits.length > 0 ? hits[0].object.userData.bodyId : null;

    let backdropHit = false;
    if (!hitId && solar.backdropLine) {
      const bgHits = raycaster.intersectObject(solar.backdropLine.hitMesh, false);
      backdropHit = bgHits.length > 0;
    }

    if (backdropHit !== isHoveringBackdrop) {
      isHoveringBackdrop = backdropHit;
      solar.backdropLine?.setHovered(backdropHit);
    }

    if (hitId !== state.hoveredId) {
      state.hoveredId = hitId;
    }
    el.container.classList.toggle('hovering-planet', Boolean(hitId || backdropHit));
  });

  dom.addEventListener('pointerup', (e) => {
    const dx = e.clientX - pointerDownPos.x;
    const dy = e.clientY - pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return; // user dragged camera, not a click

    updatePointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(solar.clickableTargets, false);
    if (hits.length > 0) {
      selectBody(hits[0].object.userData.bodyId, true);
      el.welcomeCard.classList.add('hidden');
      return;
    }

    if (solar.backdropLine) {
      const bgHits = raycaster.intersectObject(solar.backdropLine.hitMesh, false);
      if (bgHits.length > 0) {
        const hitU = bgHits[0].uv ? 0.07 + bgHits[0].uv.x * 0.86 : 0.5;
        solar.backdropLine.triggerPulse(hitU);
      }
    }
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target === el.searchInput) {
      if (e.key === 'Escape') {
        el.searchInput.blur();
      }
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      setPlaying(!state.isPlaying);
    } else if (e.key === 'r' || e.key === 'R' || e.key === '0') {
      clearSelection(true);
    } else if (e.key === 'o' || e.key === 'O') {
      setOrbits(!state.showOrbits);
    } else if (e.key === 'l' || e.key === 'L') {
      setLabels(!state.showLabels);
    } else if (e.key === 'Escape') {
      if (!el.aboutModal.classList.contains('hidden') || !el.controlsModal.classList.contains('hidden')) {
        openModal(null);
      } else {
        clearSelection(false);
      }
    } else if (e.key >= '1' && e.key <= '9') {
      const idx = parseInt(e.key, 10) - 1;
      const body = SOLAR_SYSTEM_BODIES[idx];
      if (body) selectBody(body.id, true);
    }
  });

  // Handle window resizing smoothly
  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    post.resize(w, h);
  }
  window.addEventListener('resize', onResize);

  // Project 3D planet positions to floating HTML labels
  function updateLabels() {
    if (!state.showLabels) return;
    const w = window.innerWidth;
    const h = window.innerHeight;

    for (const entry of solar.entries) {
      const lbl = labelElements.get(entry.data.id);
      if (!lbl) continue;

      entry.bodyGroup.getWorldPosition(labelWorldPos);
      // Float label cleanly above the planet (accounting for ring height on Saturn/Uranus)
      const yOffset = entry.data.radius * 1.45 + 0.9;
      labelWorldPos.y += yOffset;

      projected.copy(labelWorldPos).project(camera);

      const inFront = projected.z > -1 && projected.z < 1;
      const sx = (projected.x * 0.5 + 0.5) * w;
      const sy = (-projected.y * 0.5 + 0.5) * h;
      const onScreen = sx > -40 && sx < w + 40 && sy > -20 && sy < h + 20;

      if (!inFront || !onScreen) {
        lbl.style.opacity = '0';
        lbl.style.pointerEvents = 'none';
        continue;
      }

      const dist = camera.position.distanceTo(labelWorldPos);
      // Fade very close labels slightly unless selected so they don't obstruct close-ups
      const alpha =
        entry.data.id === state.selectedId
          ? 1
          : dist < 10
          ? Math.max(0.18, (dist - 4) / 6)
          : dist > 260
          ? 0.45
          : 0.92;

      lbl.style.transform = `translate(-50%, -100%) translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
      lbl.style.opacity = alpha.toFixed(2);
      lbl.style.pointerEvents = alpha > 0.25 ? 'auto' : 'none';
    }
  }

  // Initial UI render
  renderPlanetList();
  syncSpeedUI();
  setPlaying(true);

  // Smoothly reveal the app and welcome card
  setTimeout(() => {
    el.loadingScreen.classList.add('fade-out');
    el.welcomeCard.classList.remove('hidden');
  }, 350);

  // Animation loop
  let lastTime = performance.now();
  let elapsedTime = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsedTime += dt;

    solar.update(dt, elapsedTime, state.speedMultiplier, state.isPlaying, pointer.x, pointer.y);
    cameraController.update(dt);
    updateLabels();
    post.render();
  }

  requestAnimationFrame(animate);
}

init();
