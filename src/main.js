import * as THREE from 'three';
import { CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import './style.css';
import { createRenderers, createStudioScene, loadOfficeModel } from './sceneSetup.js';
import { detectMonitorScreen } from './monitorDetector.js';
import { applyOfficeMaterials } from './materialStylizer.js';
import { CameraRig, STAGE } from './cameraRig.js';
import { UIController } from './ui.js';

const PORTFOLIO_URL = 'https://yuseok-portfolio.vercel.app';
const IFRAME_WIDTH = 1440;

const webglContainer = document.getElementById('webgl-container');
const css3dContainer = document.getElementById('css3d-container');

const { webglRenderer, cssRenderer } = createRenderers(webglContainer, css3dContainer);
const { scene: webglScene, hdrPromise } = createStudioScene(webglRenderer);
const cssScene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  1,
  2000
);

let cameraRig = null;
let monitorHitMesh = null;
let monitorHoverFrame = null;
let hoverFrameOpacity = 0;

// Monitor screen DOM & lazy iframe lifecycle state (prevents dual WebGL GPU contention)
let monitorWrapperEl = null;
let previewLoadingBadgeEl = null;
let liveIframeEl = null;
let isIframeLoaded = false;
let iframeFallbackTimer = null;
let iframeUnmountTimer = null;

// Outer 3D render loop control (paused during Stage 2 so inner portfolio runs at 100% GPU)
let rafId = null;
let isLoopPaused = false;
const clock = new THREE.Clock();

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2(0, 0);
let pointerDownPos = { x: 0, y: 0 };

const ui = new UIController({
  onBack: () => stepBack(),
});

function renderSingleFrame() {
  webglRenderer.render(webglScene, camera);
  cssRenderer.render(cssScene, camera);
}

function pauseOuterRenderLoop() {
  if (isLoopPaused) return;
  isLoopPaused = true;
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function resumeOuterRenderLoop() {
  if (!isLoopPaused && rafId !== null) return;
  isLoopPaused = false;
  clock.getDelta(); // Reset elapsed delta to prevent jump after pause
  rafId = requestAnimationFrame(animate);
}

function revealLiveIframeIfReady() {
  if (!cameraRig || cameraRig.stage !== STAGE.MONITOR) return;
  if (!liveIframeEl || !isIframeLoaded) return;
  liveIframeEl.classList.add('is-active');
}

function mountLiveIframe() {
  if (!monitorWrapperEl) return;

  // Cancel any pending teardown if user re-enters Stage 2 quickly
  if (iframeUnmountTimer !== null) {
    clearTimeout(iframeUnmountTimer);
    iframeUnmountTimer = null;
  }

  if (previewLoadingBadgeEl) {
    previewLoadingBadgeEl.classList.add('is-visible');
  }

  if (liveIframeEl) {
    if (isIframeLoaded && cameraRig && cameraRig.isSettledAtMonitor()) {
      liveIframeEl.classList.add('is-active');
    }
    return;
  }

  isIframeLoaded = false;
  const iframe = document.createElement('iframe');
  iframe.className = 'monitor-screen-iframe';
  iframe.src = PORTFOLIO_URL;
  iframe.title = 'Yu-Seok Jung Interactive Portfolio';
  iframe.setAttribute('allow', 'fullscreen; clipboard-read; clipboard-write');

  const markReady = () => {
    if (iframeFallbackTimer !== null) {
      clearTimeout(iframeFallbackTimer);
      iframeFallbackTimer = null;
    }
    isIframeLoaded = true;
    // Fade in once camera has arrived (or immediately if already settled)
    if (cameraRig && cameraRig.stage === STAGE.MONITOR && cameraRig.isSettledAtMonitor()) {
      revealLiveIframeIfReady();
    }
  };

  iframe.addEventListener('load', markReady, { once: true });

  // Safety fallback in case third-party subresources delay the load event
  iframeFallbackTimer = window.setTimeout(markReady, 2200);

  monitorWrapperEl.appendChild(iframe);
  liveIframeEl = iframe;
}

function unmountLiveIframe() {
  if (iframeFallbackTimer !== null) {
    clearTimeout(iframeFallbackTimer);
    iframeFallbackTimer = null;
  }

  if (previewLoadingBadgeEl) {
    previewLoadingBadgeEl.classList.remove('is-visible');
  }

  if (!liveIframeEl) return;

  // Fade out smoothly back to lightweight CSS preview first
  liveIframeEl.classList.remove('is-active');

  if (iframeUnmountTimer !== null) {
    clearTimeout(iframeUnmountTimer);
  }

  const iframeToDestroy = liveIframeEl;
  iframeUnmountTimer = window.setTimeout(() => {
    iframeUnmountTimer = null;
    if (cameraRig && cameraRig.stage === STAGE.MONITOR) return;
    // Release inner WebGL context completely so Stages 0 & 1 stay locked at 60fps
    iframeToDestroy.src = 'about:blank';
    iframeToDestroy.remove();
    if (liveIframeEl === iframeToDestroy) {
      liveIframeEl = null;
      isIframeLoaded = false;
    }
  }, 320);
}

function setStage(nextStage) {
  if (!cameraRig) return;

  cameraRig.setStage(nextStage);
  ui.updateStage(nextStage);

  if (nextStage === STAGE.MONITOR) {
    // Keep outer 3D loop running for smooth zoom-in, and start lazy-loading live iframe
    resumeOuterRenderLoop();
    mountLiveIframe();
  } else {
    // Immediately resume outer 3D loop and fade out + destroy inner WebGL iframe
    unmountLiveIframe();
    resumeOuterRenderLoop();
  }
}

function stepBack() {
  if (!cameraRig) return;
  if (cameraRig.stage === STAGE.MONITOR) {
    setStage(STAGE.DESK);
  } else if (cameraRig.stage === STAGE.DESK) {
    setStage(STAGE.OVERVIEW);
  }
}

/**
 * Builds the ultra-lightweight CSS preview screen (Stage 0 & 1),
 * the CSS3DObject container for the lazy Stage 2 iframe,
 * the WebGL depth-cutout plane, raycast click target, and hover rim.
 */
function attachMonitorScreen(monitor) {
  const iframeHeight = Math.round(IFRAME_WIDTH / monitor.aspect);

  const wrapper = document.createElement('div');
  wrapper.className = 'monitor-screen-wrapper';
  wrapper.style.width = `${IFRAME_WIDTH}px`;
  wrapper.style.height = `${iframeHeight}px`;

  // Lightweight static image preview shown during Stages 0 & 1 (0% WebGL overhead)
  const preview = document.createElement('div');
  preview.className = 'monitor-preview';

  const previewImg = document.createElement('img');
  previewImg.className = 'monitor-preview-img';
  previewImg.src = '/monitor-preview.png';
  previewImg.alt = 'Yu-Seok Jung Portfolio Preview';
  previewImg.draggable = false;
  preview.appendChild(previewImg);

  const loadingBadge = document.createElement('div');
  loadingBadge.className = 'monitor-loading-badge';
  loadingBadge.innerHTML = '<span class="monitor-loading-dot"></span><span>포트폴리오 연결 중...</span>';
  preview.appendChild(loadingBadge);

  wrapper.appendChild(preview);

  const gloss = document.createElement('div');
  gloss.className = 'monitor-screen-gloss';
  wrapper.appendChild(gloss);

  monitorWrapperEl = wrapper;
  previewLoadingBadgeEl = loadingBadge;

  const cssObject = new CSS3DObject(wrapper);
  cssObject.position.copy(monitor.frontOffsetCenter);
  cssObject.quaternion.copy(monitor.quaternion);
  cssObject.scale.set(
    monitor.width / IFRAME_WIDTH,
    monitor.height / iframeHeight,
    1
  );
  cssScene.add(cssObject);

  // WebGL NoBlending cutout plane for true 3D depth occlusion
  const cutoutGeo = new THREE.PlaneGeometry(monitor.width, monitor.height);
  const cutoutMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    opacity: 0,
    blending: THREE.NoBlending,
    side: THREE.FrontSide,
  });
  const cutoutMesh = new THREE.Mesh(cutoutGeo, cutoutMat);
  cutoutMesh.position.copy(monitor.frontOffsetCenter);
  cutoutMesh.quaternion.copy(monitor.quaternion);
  cutoutMesh.name = 'MonitorScreenCutout';
  webglScene.add(cutoutMesh);

  // Invisible 2-triangle raycast hit plane covering monitor bezel face
  const hitGeo = new THREE.PlaneGeometry(monitor.outerWidth, monitor.outerHeight);
  const hitMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  monitorHitMesh = new THREE.Mesh(hitGeo, hitMat);
  monitorHitMesh.position
    .copy(monitor.frontOffsetCenter)
    .addScaledVector(monitor.normal, 0.08);
  monitorHitMesh.quaternion.copy(monitor.quaternion);
  monitorHitMesh.name = 'MonitorClickTarget';
  webglScene.add(monitorHitMesh);

  // Subtle warm hover rim around active screen area (Stage 1 hover cue)
  const hw = monitor.width * 0.5 + 0.18;
  const hh = monitor.height * 0.5 + 0.18;
  const borderPoints = [
    new THREE.Vector3(-hw, -hh, 0),
    new THREE.Vector3(hw, -hh, 0),
    new THREE.Vector3(hw, hh, 0),
    new THREE.Vector3(-hw, hh, 0),
  ];
  const borderGeo = new THREE.BufferGeometry().setFromPoints(borderPoints);
  const borderMat = new THREE.LineBasicMaterial({
    color: 0xf4d39a,
    transparent: true,
    opacity: 0,
    depthTest: true,
  });
  monitorHoverFrame = new THREE.LineLoop(borderGeo, borderMat);
  monitorHoverFrame.position
    .copy(monitor.frontOffsetCenter)
    .addScaledVector(monitor.normal, 0.12);
  monitorHoverFrame.quaternion.copy(monitor.quaternion);
  monitorHoverFrame.visible = false;
  webglScene.add(monitorHoverFrame);
}

// Pointer & keyboard interaction handlers
function updatePointerCoords(clientX, clientY) {
  pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
  if (cameraRig) {
    cameraRig.setPointer(pointerNDC.x, pointerNDC.y);
  }
}

function isPointerOverMonitor() {
  if (!monitorHitMesh || !cameraRig) return false;
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObject(monitorHitMesh, false);
  return hits.length > 0;
}

window.addEventListener('pointermove', (e) => {
  if (isLoopPaused) return;
  updatePointerCoords(e.clientX, e.clientY);
  if (cameraRig && cameraRig.stage === STAGE.DESK) {
    ui.setMonitorHover(isPointerOverMonitor());
  }
});

webglContainer.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

webglContainer.addEventListener('click', (e) => {
  if (!cameraRig) return;

  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dist > 8) return;

  updatePointerCoords(e.clientX, e.clientY);

  if (cameraRig.stage === STAGE.OVERVIEW) {
    setStage(STAGE.DESK);
  } else if (cameraRig.stage === STAGE.DESK) {
    if (isPointerOverMonitor()) {
      setStage(STAGE.MONITOR);
    }
  }
});

// In Stage 2, clicking the studio margin outside the monitor smoothly steps back to Stage 1
document.getElementById('app').addEventListener('click', (e) => {
  if (!cameraRig || cameraRig.stage !== STAGE.MONITOR) return;
  if (e.target.closest('.hud-top') || e.target.closest('.monitor-screen-wrapper')) return;
  setStage(STAGE.DESK);
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    stepBack();
  }
});

window.addEventListener('resize', () => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  webglRenderer.setSize(width, height);
  cssRenderer.setSize(width, height);

  if (cameraRig) {
    cameraRig.recomputePoses();
    if (isLoopPaused) {
      // Keep Stage 2 framing crisp on resize without waking the continuous loop
      cameraRig.snapToCurrentStage();
      renderSingleFrame();
    }
  }
});

// Main 60fps animation loop (automatically pauses when settled in Stage 2)
function animate() {
  if (isLoopPaused) {
    rafId = null;
    return;
  }

  rafId = requestAnimationFrame(animate);
  const dt = clock.getDelta();

  if (cameraRig) {
    cameraRig.update(dt);
  }

  if (monitorHoverFrame) {
    const targetOpacity = ui.isHoveringMonitor ? 0.85 : 0;
    hoverFrameOpacity +=
      (targetOpacity - hoverFrameOpacity) * (1 - Math.exp(-10 * Math.min(dt, 0.05)));
    monitorHoverFrame.material.opacity = hoverFrameOpacity;
    monitorHoverFrame.visible = hoverFrameOpacity > 0.01;
  }

  // Once Stage 2 zoom-in settles cleanly on the monitor:
  // 1) Snap exact final frame, 2) Pause outer 3D loop (0% outer GPU usage), 3) Reveal live iframe
  if (cameraRig && cameraRig.isSettledAtMonitor()) {
    cameraRig.snapToCurrentStage();
    if (monitorHoverFrame) {
      hoverFrameOpacity = 0;
      monitorHoverFrame.visible = false;
    }
    renderSingleFrame();
    pauseOuterRenderLoop();
    revealLiveIframeIfReady();
    return;
  }

  renderSingleFrame();
}

// Bootstrap: load studio.hdr + office.glb, detect monitor, apply PBR materials, bake static shadow once
async function init() {
  try {
    const [model] = await Promise.all([
      loadOfficeModel((ratio) => ui.setLoadingProgress(ratio)),
      hdrPromise,
    ]);

    webglScene.add(model);

    // 1. Detect monitor screen from original geometry/materials first
    const monitorInfo = detectMonitorScreen(model);

    // 2. Apply curated part-level PBR materials across all 64 meshes & sub-parts
    applyOfficeMaterials(model);

    attachMonitorScreen(monitorInfo);

    cameraRig = new CameraRig(camera, monitorInfo);

    window.__officePortfolio = {
      setStage,
      getStage: () => cameraRig.stage,
      isLoopPaused: () => isLoopPaused,
      monitorInfo,
      camera,
      cameraRig,
    };

    // 3. Bake static furniture shadows exactly ONCE (0 shadow passes on subsequent frames)
    webglRenderer.shadowMap.autoUpdate = false;
    webglRenderer.shadowMap.needsUpdate = true;
    renderSingleFrame();

    ui.hideLoading();
    resumeOuterRenderLoop();
  } catch (error) {
    console.error('Failed to initialize 3D workspace:', error);
    const status = document.getElementById('loading-status');
    if (status) {
      status.textContent = '3D 모델을 불러오는 중 오류가 발생했습니다. 콘솔을 확인해 주세요.';
    }
  }
}

init();
