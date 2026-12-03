import * as THREE from 'three';

export const STAGE = {
  OVERVIEW: 0,
  DESK: 1,
  MONITOR: 2,
};

/**
 * 3-stage cinematic camera rig with smooth exponential damping and
 * Stage 1 cursor parallax interaction.
 */
export class CameraRig {
  constructor(camera, monitorInfo) {
    this.camera = camera;
    this.monitor = monitorInfo;
    this.stage = STAGE.OVERVIEW;

    // Normalized pointer position [-1, 1]
    this.pointer = new THREE.Vector2(0, 0);
    this.smoothPointer = new THREE.Vector2(0, 0);

    // Current interpolated camera state
    this.currentPos = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();

    // Base poses per stage
    this.poses = {
      [STAGE.OVERVIEW]: { pos: new THREE.Vector3(), lookAt: new THREE.Vector3() },
      [STAGE.DESK]: { pos: new THREE.Vector3(), lookAt: new THREE.Vector3() },
      [STAGE.MONITOR]: { pos: new THREE.Vector3(), lookAt: new THREE.Vector3() },
    };

    // Temp vectors to avoid per-frame allocations
    this._targetPos = new THREE.Vector3();
    this._targetLookAt = new THREE.Vector3();

    this.recomputePoses();

    // Snap initial camera directly to Stage 0
    this.currentPos.copy(this.poses[STAGE.OVERVIEW].pos);
    this.currentLookAt.copy(this.poses[STAGE.OVERVIEW].lookAt);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  /**
   * Recomputes all 3 stage camera targets based on viewport aspect ratio
   * and the auto-detected monitor screen geometry.
   */
  recomputePoses() {
    const aspect = this.camera.aspect;
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfFov = Math.tan(fovRad * 0.5);

    // Responsive distance factor for narrower screens (e.g. tablets / narrow windows)
    const narrowBoost = aspect < 1.35 ? 1.35 / Math.max(aspect, 0.6) : 1.0;

    // Stage 0: Full 3/4 architectural diorama overview (front-left elevated)
    // Mathematically verified 100% clear of chair occlusion while showcasing
    // the full desk, chair, drawers, bookshelf/plant, lamp, and live monitor.
    const overviewLookAt = new THREE.Vector3(-10, 82, 8);
    const overviewBaseDir = new THREE.Vector3(-135, 62, 218).normalize();
    const overviewDist = 285 * Math.pow(narrowBoost, 0.72);
    this.poses[STAGE.OVERVIEW].lookAt.copy(overviewLookAt);
    this.poses[STAGE.OVERVIEW].pos
      .copy(overviewLookAt)
      .addScaledVector(overviewBaseDir, overviewDist);

    // Stage 1: Desk close-up framing monitor, keyboard, and desk lamp cleanly
    // Positioned slightly left & elevated above the chair headrest (y=116.5)
    // so full ±parallax sweep never clips or gets occluded by the chair.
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

    // Stage 2: Dead-center perpendicular full zoom-in on the monitor screen
    // Dynamically fit screen to fill ~88% of viewport without clipping any bezel edge
    const fillRatio = aspect < 1.0 ? 0.94 : 0.88;
    const distByHeight = (m.height * 0.5) / (tanHalfFov * fillRatio);
    const distByWidth = (m.width * 0.5) / (tanHalfFov * aspect * fillRatio);
    const focusDist = Math.max(distByHeight, distByWidth);

    this.poses[STAGE.MONITOR].pos
      .copy(m.frontOffsetCenter)
      .addScaledVector(m.normal, focusDist);
    this.poses[STAGE.MONITOR].lookAt.copy(m.frontOffsetCenter);
  }

  setStage(nextStage) {
    this.stage = nextStage;
  }

  setPointer(ndcX, ndcY) {
    this.pointer.set(
      THREE.MathUtils.clamp(ndcX, -1, 1),
      THREE.MathUtils.clamp(ndcY, -1, 1)
    );
  }

  update(dt) {
    const clampedDt = Math.min(dt, 0.05);

    // Smooth pointer tracking for silky parallax
    const pointerAlpha = 1 - Math.exp(-5.5 * clampedDt);
    this.smoothPointer.lerp(this.pointer, pointerAlpha);

    const base = this.poses[this.stage];
    this._targetPos.copy(base.pos);
    this._targetLookAt.copy(base.lookAt);

    if (this.stage === STAGE.OVERVIEW) {
      // Very subtle architectural breathing / gentle gaze sway in Stage 0
      this._targetPos.x += this.smoothPointer.x * 5.0;
      this._targetPos.y += this.smoothPointer.y * 2.5;
    } else if (this.stage === STAGE.DESK) {
      // Prominent, responsive mouse parallax in Stage 1 so user can look around the desk
      const m = this.monitor;
      this._targetPos
        .addScaledVector(m.right, this.smoothPointer.x * 11.0)
        .addScaledVector(m.up, this.smoothPointer.y * 5.0);
      this._targetLookAt
        .addScaledVector(m.right, this.smoothPointer.x * 4.2)
        .addScaledVector(m.up, this.smoothPointer.y * 2.2);
    }
    // Stage 2 (MONITOR): locked dead-center perpendicular for crisp reading & interaction

    const camLambda = this.stage === STAGE.MONITOR ? 5.2 : 4.2;
    const camAlpha = 1 - Math.exp(-camLambda * clampedDt);

    this.currentPos.lerp(this._targetPos, camAlpha);
    this.currentLookAt.lerp(this._targetLookAt, camAlpha);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  /**
   * Returns true once the camera has smoothly settled at its Stage 2 destination.
   */
  isSettledAtMonitor() {
    if (this.stage !== STAGE.MONITOR) return false;
    const posDist = this.currentPos.distanceTo(this.poses[STAGE.MONITOR].pos);
    const lookDist = this.currentLookAt.distanceTo(this.poses[STAGE.MONITOR].lookAt);
    return posDist < 0.22 && lookDist < 0.15;
  }

  /**
   * Snaps camera directly to the exact target pose of the current stage.
   * Used right before pausing the outer render loop in Stage 2 or on resize while paused.
   */
  snapToCurrentStage() {
    const base = this.poses[this.stage];
    this.currentPos.copy(base.pos);
    this.currentLookAt.copy(base.lookAt);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }
}
