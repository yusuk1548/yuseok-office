import * as THREE from 'three';

export const STAGE = {
  OVERVIEW: 0,
  DESK: 1,
  MONITOR: 2,
};

const MONITOR_ZOOM_DURATION = 0.68; // Snappy 0.68s cinematic zoom into fullscreen monitor

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * 3-stage cinematic camera rig:
 * - Stage 0: 3/4 architectural diorama overview
 * - Stage 1: Desk close-up with responsive cursor parallax
 * - Stage 2: Fast timed ease-in-out zoom dead-center into monitor screen filling 100% of viewport
 */
export class CameraRig {
  constructor(camera, monitorInfo) {
    this.camera = camera;
    this.monitor = monitorInfo;
    this.stage = STAGE.OVERVIEW;

    this.pointer = new THREE.Vector2(0, 0);
    this.smoothPointer = new THREE.Vector2(0, 0);

    this.currentPos = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();

    this.poses = {
      [STAGE.OVERVIEW]: { pos: new THREE.Vector3(), lookAt: new THREE.Vector3() },
      [STAGE.DESK]: { pos: new THREE.Vector3(), lookAt: new THREE.Vector3() },
      [STAGE.MONITOR]: { pos: new THREE.Vector3(), lookAt: new THREE.Vector3() },
    };

    // Timed transition state for exact 0.68s Stage 2 fullscreen zoom-in
    this.zoomStartPos = new THREE.Vector3();
    this.zoomStartLookAt = new THREE.Vector3();
    this.zoomElapsed = 0;
    this.isZoomingToMonitor = false;
    this.monitorZoomCompleted = false;

    this.orbit = new THREE.Spherical();
    this.yaw = 0;
    this.pitch = 0;
    this.distanceScale = 1;
    this.panOffset = new THREE.Vector3();
    this._targetPos = new THREE.Vector3();
    this._targetLookAt = new THREE.Vector3();

    this.recomputePoses();

    this.currentPos.copy(this.poses[STAGE.OVERVIEW].pos);
    this.currentLookAt.copy(this.poses[STAGE.OVERVIEW].lookAt);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  recomputePoses() {
    const aspect = this.camera.aspect;
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfFov = Math.tan(fovRad * 0.5);
    const narrowBoost = aspect < 1.35 ? 1.35 / Math.max(aspect, 0.6) : 1.0;

    // Stage 0: Full 3/4 architectural diorama overview (100% clear of chair occlusion)
    const overviewLookAt = new THREE.Vector3(-10, 82, 8);
    const overviewBaseDir = new THREE.Vector3(-135, 62, 218).normalize();
    this.overviewScale = THREE.MathUtils.lerp(1.65, 3.2, THREE.MathUtils.smoothstep(aspect, 0.65, 1.6));
    const overviewDist = 285 * Math.pow(narrowBoost, 0.72) * this.overviewScale;
    this.poses[STAGE.OVERVIEW].lookAt.copy(overviewLookAt);
    this.poses[STAGE.OVERVIEW].pos
      .copy(overviewLookAt)
      .addScaledVector(overviewBaseDir, overviewDist);

    // Stage 1: Desk close-up framing monitor, keyboard, and desk lamp cleanly
    const m = this.monitor;
    const deskDist = 85 * Math.pow(narrowBoost, 0.55);
    this.poses[STAGE.DESK].pos
      .copy(m.frontOffsetCenter)
      .addScaledVector(m.normal, deskDist)
      .addScaledVector(m.right, -14.0)
      .addScaledVector(m.up, 8.0);
    this.poses[STAGE.DESK].lookAt
      .copy(m.frontOffsetCenter)
      .addScaledVector(m.right, -5.0)
      .addScaledVector(m.up, -8.5);

    // Stage 2: Full-bleed monitor zoom-in so the screen fills 100% of the browser viewport
    // Using min(distByHeight, distByWidth) ensures edge-to-edge immersion before fullscreen iframe baton-pass
    const distByHeight = (m.height * 0.5) / tanHalfFov;
    const distByWidth = (m.width * 0.5) / (tanHalfFov * aspect);
    const focusDist = Math.min(distByHeight, distByWidth) * 0.96;

    this.poses[STAGE.MONITOR].pos
      .copy(m.frontOffsetCenter)
      .addScaledVector(m.normal, focusDist);
    this.poses[STAGE.MONITOR].lookAt.copy(m.frontOffsetCenter);
  }

  startOverviewReveal() {
    const pose = this.poses[STAGE.OVERVIEW];
    this.currentPos.copy(pose.pos).sub(pose.lookAt)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.065)
      .multiplyScalar(1.13).add(pose.lookAt);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  setStage(nextStage) {
    this.yaw = 0;
    this.pitch = 0;
    this.distanceScale = 1;
    this.panOffset.set(0, 0, 0);
    this.stage = nextStage;

    if (nextStage === STAGE.MONITOR) {
      this.zoomStartPos.copy(this.currentPos);
      this.zoomStartLookAt.copy(this.currentLookAt);
      this.zoomElapsed = 0;
      this.isZoomingToMonitor = true;
      this.monitorZoomCompleted = false;
    } else {
      this.isZoomingToMonitor = false;
      this.monitorZoomCompleted = false;
    }
  }

  rotateView(dx, dy, height) {
    const speed = Math.PI * 1.8 / height;
    this.yaw -= dx * speed;
    const pose = this.poses[this.stage];
    const baseAngle = this.orbit.setFromVector3(this._targetPos.copy(pose.pos).sub(pose.lookAt)).phi;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * speed, 0.16 - baseAngle, 1.54 - baseAngle);
  }

  zoomView(pixels) {
    const baseScale = this.stage === STAGE.OVERVIEW ? this.overviewScale : 1;
    this.distanceScale = THREE.MathUtils.clamp(this.distanceScale * Math.exp(pixels * 0.0014), 0.42 / baseScale, 3.2 / baseScale);
  }

  panView(dx, dy, height) {
    const scale = 2 * this.currentPos.distanceTo(this.currentLookAt)
      * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) / height;
    this.panOffset.addScaledVector(this._targetPos.setFromMatrixColumn(this.camera.matrix, 0), -dx * scale);
    this.panOffset.addScaledVector(this._targetPos.setFromMatrixColumn(this.camera.matrix, 1), dy * scale);
    this.panOffset.clampLength(0, this.stage === STAGE.OVERVIEW ? 120 : 40);
  }

  setPointer(ndcX, ndcY) {
    this.pointer.set(
      THREE.MathUtils.clamp(ndcX, -1, 1),
      THREE.MathUtils.clamp(ndcY, -1, 1)
    );
  }

  update(dt) {
    const clampedDt = Math.min(dt, 0.05);

    // Fast timed cubic ease-in-out zoom into the monitor screen (0.68s)
    if (this.stage === STAGE.MONITOR) {
      if (this.isZoomingToMonitor) {
        this.zoomElapsed += clampedDt;
        const rawT = Math.min(1, this.zoomElapsed / MONITOR_ZOOM_DURATION);
        const easedT = easeInOutCubic(rawT);

        this.currentPos.lerpVectors(
          this.zoomStartPos,
          this.poses[STAGE.MONITOR].pos,
          easedT
        );
        this.currentLookAt.lerpVectors(
          this.zoomStartLookAt,
          this.poses[STAGE.MONITOR].lookAt,
          easedT
        );

        this.camera.position.copy(this.currentPos);
        this.camera.lookAt(this.currentLookAt);

        if (rawT >= 1) {
          this.isZoomingToMonitor = false;
          this.monitorZoomCompleted = true;
        }
      }
      return;
    }

    // Smooth pointer tracking for Stage 0 & Stage 1 parallax
    const pointerAlpha = 1 - Math.exp(-5.8 * clampedDt);
    this.smoothPointer.lerp(this.pointer, pointerAlpha);

    const base = this.poses[this.stage];
    this.orbit.setFromVector3(this._targetPos.copy(base.pos).sub(base.lookAt));
    this.orbit.theta += this.yaw;
    this.orbit.phi += this.pitch;
    this.orbit.radius *= this.distanceScale;
    this._targetLookAt.copy(base.lookAt).add(this.panOffset);
    this._targetPos.setFromSpherical(this.orbit).add(this._targetLookAt);

    if (this.stage === STAGE.OVERVIEW) {
      this._targetPos.x += this.smoothPointer.x * 5.0;
      this._targetPos.y += this.smoothPointer.y * 2.5;
    } else if (this.stage === STAGE.DESK) {
      const m = this.monitor;
      this._targetPos
        .addScaledVector(m.right, this.smoothPointer.x * 11.0)
        .addScaledVector(m.up, this.smoothPointer.y * 5.0);
      this._targetLookAt
        .addScaledVector(m.right, this.smoothPointer.x * 4.2)
        .addScaledVector(m.up, this.smoothPointer.y * 2.2);
    }

    const camAlpha = 1 - Math.exp(-4.8 * clampedDt);
    this.currentPos.lerp(this._targetPos, camAlpha);
    this.currentLookAt.lerp(this._targetLookAt, camAlpha);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  isSettledAtMonitor() {
    return this.stage === STAGE.MONITOR && this.monitorZoomCompleted;
  }

  snapToCurrentStage() {
    const base = this.poses[this.stage];
    this.currentPos.copy(base.pos);
    this.currentLookAt.copy(base.lookAt);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }
}
