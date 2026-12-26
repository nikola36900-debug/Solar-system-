import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Smooth camera controller supporting:
 * - Free mouse / touch orbiting, zooming, and panning
 * - Smooth fly-to focus transitions onto any moving planet
 * - Live tracking so users can orbit around a moving planet naturally
 * - Reset back to the cinematic overview
 */
export class CameraController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 280;
    this.controls.rotateSpeed = 0.7;
    this.controls.zoomSpeed = 0.9;
    this.controls.panSpeed = 0.8;

    this.defaultPosition = new THREE.Vector3(0, 62, 134);
    this.defaultTarget = new THREE.Vector3(0, 0, 0);

    this.camera.position.copy(this.defaultPosition);
    this.controls.target.copy(this.defaultTarget);
    this.controls.update();

    // Currently tracked planet node & previous world pos
    this.trackedEntry = null;
    this.lastTrackedPos = new THREE.Vector3();
    this.currentWorldPos = new THREE.Vector3();

    // Active fly-to transition
    this.transition = null;

    // Cancel camera fly-to if user manually grabs the view
    this.controls.addEventListener('start', () => {
      if (this.transition) {
        this.transition = null;
      }
    });
  }

  focusOn(entry, duration = 1.25) {
    this.trackedEntry = entry;
    entry.bodyGroup.getWorldPosition(this.lastTrackedPos);

    const data = entry.data;
    const distance = Math.max(data.radius * data.focusDistanceMultiplier, 5.2);

    // Choose a flattering sunlit camera angle (slightly offset from the Sun->planet line)
    let offsetDir;
    if (data.id === 'sun') {
      offsetDir = new THREE.Vector3(0.42, 0.34, 0.85).normalize();
    } else {
      const fromSun = this.lastTrackedPos.clone().normalize();
      const side = new THREE.Vector3(-fromSun.z, 0, fromSun.x).normalize();
      offsetDir = side
        .multiplyScalar(0.82)
        .add(fromSun.multiplyScalar(-0.46))
        .add(new THREE.Vector3(0, 0.38, 0))
        .normalize();
    }

    this.controls.minDistance = Math.max(data.radius * 1.65, 2.8);
    this.transition = {
      elapsed: 0,
      duration,
      startPos: this.camera.position.clone(),
      startTarget: this.controls.target.clone(),
      endOffset: offsetDir.multiplyScalar(distance),
      isReset: false,
    };
  }

  resetView(duration = 1.25) {
    this.trackedEntry = null;
    this.controls.minDistance = 4;
    this.transition = {
      elapsed: 0,
      duration,
      startPos: this.camera.position.clone(),
      startTarget: this.controls.target.clone(),
      endPos: this.defaultPosition.clone(),
      endTarget: this.defaultTarget.clone(),
      isReset: true,
    };
  }

  clearTracking() {
    this.trackedEntry = null;
    this.controls.minDistance = 4;
  }

  update(dt) {
    if (this.transition) {
      this.transition.elapsed += dt;
      const rawT = Math.min(this.transition.elapsed / this.transition.duration, 1);
      // Smooth ease-in-out cubic
      const t = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

      if (this.transition.isReset) {
        this.camera.position.lerpVectors(this.transition.startPos, this.transition.endPos, t);
        this.controls.target.lerpVectors(this.transition.startTarget, this.transition.endTarget, t);
      } else if (this.trackedEntry) {
        this.trackedEntry.bodyGroup.getWorldPosition(this.currentWorldPos);
        const endPos = this.currentWorldPos.clone().add(this.transition.endOffset);
        this.camera.position.lerpVectors(this.transition.startPos, endPos, t);
        this.controls.target.lerpVectors(this.transition.startTarget, this.currentWorldPos, t);
        this.lastTrackedPos.copy(this.currentWorldPos);
      }

      if (rawT >= 1) {
        this.transition = null;
      }
    } else if (this.trackedEntry) {
      // Follow moving planet by translating both camera & target by its displacement
      this.trackedEntry.bodyGroup.getWorldPosition(this.currentWorldPos);
      const delta = this.currentWorldPos.clone().sub(this.lastTrackedPos);
      this.camera.position.add(delta);
      this.controls.target.add(delta);
      this.lastTrackedPos.copy(this.currentWorldPos);
    }

    this.controls.update();
  }

  dispose() {
    this.controls.dispose();
  }
}
