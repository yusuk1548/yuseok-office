import * as THREE from 'three';
import { CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import './style.css';
import { createRenderers, createStudioScene, loadOfficeModel } from './sceneSetup.js';
import { detectMonitorScreen } from './monitorDetector.js';
import { applyOfficeMaterials } from './materialStylizer.js';
import { CameraRig, STAGE } from './cameraRig.js';
import { UIController } from './ui.js';

const PORTFOLIO_URL = 'https://yuseok-portfolio.vercel.app';
const PREVIEW_WIDTH = 1440;

const webglContainer = document.getElementById('webgl-container');
const css3dContainer = document.getElementById('css3d-container');
const fullscreenPortfolioEl = document.getElementById('fullscreen-portfolio');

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
// All raycast targets representing the monitor (dedicated screen hitbox + 3D monitor body/stand meshes)
const monitorClickTargets = [];
let monitorHoverFrame = null;
let hoverFrameOpacity = 0;

// Fullscreen Stage 2 live iframe lifecycle state
let liveIframeEl = null;
let iframeUnmountTimer = null;
let hide3DLayersTimer = null;
let is3DLayersHidden = false;
let needsResizeSync = false;

// Outer 3D render loop state (paused at 0% GPU while fullscreen portfolio is open)
let rafId = null;
let isLoopPaused = false;
const clock = new THREE.Clock();

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2(0, 0);
let drag = null;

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
  clock.getDelta();
  rafId = requestAnimationFrame(animate);
}

/**
 * Starts mounting the fullscreen live iframe in #fullscreen-portfolio while
 * the camera is zooming in (~0.68s), so it is ready right as the zoom completes.
 */
function prepareFullscreenPortfolio() {
  if (!fullscreenPortfolioEl) return;

  if (iframeUnmountTimer !== null) {
    clearTimeout(iframeUnmountTimer);
    iframeUnmountTimer = null;
  }

  if (liveIframeEl) return;

  const iframe = document.createElement('iframe');
  iframe.className = 'fullscreen-portfolio-iframe';
  iframe.src = PORTFOLIO_URL;
  iframe.title = 'Yu-Seok Jung Interactive Portfolio';
  iframe.setAttribute('allow', 'fullscreen; clipboard-read; clipboard-write');
  fullscreenPortfolioEl.appendChild(iframe);
  liveIframeEl = iframe;
}

function setOuter3DLayersVisible(visible) {
  is3DLayersHidden = !visible;
  const val = visible ? 'visible' : 'hidden';
  webglContainer.style.visibility = val;
  webglRenderer.domElement.style.visibility = val;
  css3dContainer.style.visibility = val;
}

function clearHide3DLayersTimer() {
  if (hide3DLayersTimer !== null) {
    clearTimeout(hide3DLayersTimer);
    hide3DLayersTimer = null;
  }
}

/**
 * Smoothly reveals the 100vw x 100dvh live portfolio iframe, ensures the outer 3D
 * rAF loop is cancelled, and hides WebGL + CSS3D layers (visibility: hidden) as soon
 * as the fade-in finishes so the browser GPU compositor drops them completely.
 */
function openFullscreenPortfolio() {
  if (!fullscreenPortfolioEl || !cameraRig || cameraRig.stage !== STAGE.MONITOR) return;
  prepareFullscreenPortfolio();
  clearHide3DLayersTimer();

  const finalizeHide3D = () => {
    clearHide3DLayersTimer();
    if (!cameraRig || cameraRig.stage !== STAGE.MONITOR) return;
    pauseOuterRenderLoop();
    setOuter3DLayersVisible(false);
  };

  const onFadeInEnd = (e) => {
    if (e.target !== fullscreenPortfolioEl || e.propertyName !== 'opacity') return;
    fullscreenPortfolioEl.removeEventListener('transitionend', onFadeInEnd);
    finalizeHide3D();
  };

  fullscreenPortfolioEl.addEventListener('transitionend', onFadeInEnd);
  // Safety fallback slightly longer than CSS 0.38s fade-in transition
  hide3DLayersTimer = window.setTimeout(() => {
    fullscreenPortfolioEl.removeEventListener('transitionend', onFadeInEnd);
    finalizeHide3D();
  }, 420);

  fullscreenPortfolioEl.classList.add('is-open');
  fullscreenPortfolioEl.setAttribute('aria-hidden', 'false');
}

/**
 * Immediately restores visibility of WebGL + CSS3D layers, fades out the fullscreen iframe,
 * resumes the 3D zoom-out loop, and destroys the iframe after fade-out.
 */
function closeFullscreenPortfolio() {
  clearHide3DLayersTimer();

  if (is3DLayersHidden) {
    setOuter3DLayersVisible(true);
    if (needsResizeSync && cameraRig) {
      needsResizeSync = false;
      const width = window.innerWidth;
      const height = window.innerHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      webglRenderer.setSize(width, height);
      cssRenderer.setSize(width, height);
      cameraRig.recomputePoses();
      cameraRig.snapToCurrentStage();
    }
    renderSingleFrame();
  }

  if (!fullscreenPortfolioEl) return;

  fullscreenPortfolioEl.classList.remove('is-open');
  fullscreenPortfolioEl.setAttribute('aria-hidden', 'true');

  if (!liveIframeEl) return;

  if (iframeUnmountTimer !== null) {
    clearTimeout(iframeUnmountTimer);
  }

  const iframeToDestroy = liveIframeEl;
  iframeUnmountTimer = window.setTimeout(() => {
    iframeUnmountTimer = null;
    if (cameraRig && cameraRig.stage === STAGE.MONITOR) return;
    iframeToDestroy.src = 'about:blank';
    iframeToDestroy.remove();
    if (liveIframeEl === iframeToDestroy) {
      liveIframeEl = null;
    }
  }, 400);
}

function setStage(nextStage) {
  if (!cameraRig) return;

  cameraRig.setStage(nextStage);
  ui.updateStage(nextStage);

  if (nextStage === STAGE.MONITOR) {
    // Pre-mount fullscreen iframe during the 0.68s 3D zoom-in for seamless baton-pass
    resumeOuterRenderLoop();
    prepareFullscreenPortfolio();
  } else {
    // Fade out fullscreen iframe & immediately resume 3D camera glide back to desk/overview
    closeFullscreenPortfolio();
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
 * Attaches the lightweight /monitor-preview.png screen inside the 3D monitor bezel,
 * creates a dedicated DoubleSide front hitbox plane + registers the 3D monitor body
 * meshes so clicking anywhere on the monitor screen, bezel, or body is 100% detected.
 */
function attachMonitorScreen(monitor, model) {
  const previewHeight = Math.round(PREVIEW_WIDTH / monitor.aspect);

  const wrapper = document.createElement('div');
  wrapper.className = 'monitor-screen-wrapper';
  wrapper.style.width = `${PREVIEW_WIDTH}px`;
  wrapper.style.height = `${previewHeight}px`;

  const preview = document.createElement('div');
  preview.className = 'monitor-preview';

  const previewImg = document.createElement('img');
  previewImg.className = 'monitor-preview-img';
  previewImg.src = '/monitor-preview.png';
  previewImg.alt = 'Yu-Seok Jung Portfolio Preview';
  previewImg.draggable = false;
  preview.appendChild(previewImg);

  wrapper.appendChild(preview);

  const gloss = document.createElement('div');
  gloss.className = 'monitor-screen-gloss';
  wrapper.appendChild(gloss);

  const cssObject = new CSS3DObject(wrapper);
  cssObject.position.copy(monitor.frontOffsetCenter);
  cssObject.quaternion.copy(monitor.quaternion);
  cssObject.scale.set(
    monitor.width / PREVIEW_WIDTH,
    monitor.height / previewHeight,
    1
  );
  cssScene.add(cssObject);

  // WebGL NoBlending cutout plane for physically accurate 3D depth occlusion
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

  // Dedicated transparent click hitbox slightly in front of the screen (DoubleSide, covers full screen + bezel)
  const hitGeo = new THREE.PlaneGeometry(monitor.outerWidth + 2, monitor.outerHeight + 2);
  const hitMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const monitorHitPlane = new THREE.Mesh(hitGeo, hitMat);
  monitorHitPlane.position
    .copy(monitor.frontOffsetCenter)
    .addScaledVector(monitor.normal, 0.25);
  monitorHitPlane.quaternion.copy(monitor.quaternion);
  monitorHitPlane.name = 'MonitorClickHitbox';
  monitorHitPlane.updateMatrixWorld(true);
  webglScene.add(monitorHitPlane);

  // Register BOTH the dedicated screen hitbox AND the actual 3D monitor body/bezel/stand meshes
  monitorClickTargets.length = 0;
  monitorClickTargets.push(monitorHitPlane);
  const monitorBodyNames = new Set(['Object_61', 'Object_63', 'Object_64']);
  model.traverse((child) => {
    if (child.isMesh && monitorBodyNames.has(child.name)) {
      monitorClickTargets.push(child);
    }
  });

  // Subtle warm hover rim around the active screen area (Stage 1 hover feedback)
  const hw = monitor.width * 0.5 + 0.22;
  const hh = monitor.height * 0.5 + 0.22;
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
    .addScaledVector(monitor.normal, 0.16);
  monitorHoverFrame.quaternion.copy(monitor.quaternion);
  monitorHoverFrame.visible = false;
  webglScene.add(monitorHoverFrame);
}

// Accurate NDC pointer coordinates relative to WebGL canvas bounds
function updatePointerCoords(clientX, clientY) {
  const rect = webglRenderer.domElement.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  if (cameraRig) {
    cameraRig.setPointer(pointerNDC.x, pointerNDC.y);
  }
}

function isPointerOverMonitor() {
  if (monitorClickTargets.length === 0 || !cameraRig) return false;
  camera.updateMatrixWorld();
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(monitorClickTargets, false);
  return hits.some(
    (hit) => hit.object.name === 'MonitorClickHitbox' || hit.point.x < 40
  );
}

function canExplore() {
  return cameraRig && !isLoopPaused && cameraRig.stage !== STAGE.MONITOR;
}

webglContainer.addEventListener('pointerdown', (e) => {
  if (!canExplore() || drag || !e.isPrimary || (e.button !== 0 && e.button !== 2)) return;
  drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY,
    moved: false, pan: e.button === 2 || e.shiftKey, primary: e.button === 0 };
  webglContainer.setPointerCapture(e.pointerId);
});

webglContainer.addEventListener('pointermove', (e) => {
  if (!canExplore()) return;
  if (drag && drag.id === e.pointerId) {
    if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 5) return;
    drag.moved = true;
    webglContainer.classList.add('is-dragging');
    ui.setMonitorHover(false);
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const h = Math.max(1, webglContainer.clientHeight);
    if (drag.pan) cameraRig.panView(dx, dy, h);
    else cameraRig.rotateView(dx, dy, h);
    drag.x = e.clientX;
    drag.y = e.clientY;
    return;
  }
  updatePointerCoords(e.clientX, e.clientY);
  if (cameraRig.stage === STAGE.DESK) ui.setMonitorHover(isPointerOverMonitor());
});

function clearDrag() {
  drag = null;
  webglContainer.classList.remove('is-dragging');
}
webglContainer.addEventListener('lostpointercapture', clearDrag);
webglContainer.addEventListener('pointercancel', clearDrag);
webglContainer.addEventListener('pointerup', (e) => {
  if (drag?.id !== e.pointerId) return;
  const tapped = drag.primary && !drag.pan && !drag.moved &&
    Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 5;
  clearDrag();
  if (!tapped || !canExplore()) return;
  updatePointerCoords(e.clientX, e.clientY);
  if (cameraRig.stage === STAGE.OVERVIEW) setStage(STAGE.DESK);
  else if (isPointerOverMonitor()) setStage(STAGE.MONITOR);
});

webglContainer.addEventListener('contextmenu', (e) => e.preventDefault());
webglContainer.addEventListener('wheel', (e) => {
  if (!canExplore()) return;
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? webglContainer.clientHeight : 1;
  cameraRig.zoomView(THREE.MathUtils.clamp(e.deltaY * unit, -500, 500));
}, { passive: false });

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    stepBack();
  }
});

window.addEventListener('resize', () => {
  if (is3DLayersHidden) {
    // Defer 3D resize while fullscreen portfolio is active so outer GPU stays 0% idle
    needsResizeSync = true;
    return;
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  webglRenderer.setSize(width, height);
  cssRenderer.setSize(width, height);

  if (cameraRig) {
    cameraRig.recomputePoses();
    if (isLoopPaused) {
      cameraRig.snapToCurrentStage();
      renderSingleFrame();
    }
  }
});

// Main 60fps 3D animation loop (auto-pauses at 0% GPU while Stage 2 fullscreen portfolio is open)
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
    const targetOpacity = ui.isHoveringMonitor ? 0.9 : 0;
    hoverFrameOpacity +=
      (targetOpacity - hoverFrameOpacity) * (1 - Math.exp(-12 * Math.min(dt, 0.05)));
    monitorHoverFrame.material.opacity = hoverFrameOpacity;
    monitorHoverFrame.visible = hoverFrameOpacity > 0.01;
  }

  // Stage 2 baton-pass: once 0.68s zoom fills viewport, pause 3D loop & fade in 100vw fullscreen iframe
  if (cameraRig && cameraRig.isSettledAtMonitor()) {
    cameraRig.snapToCurrentStage();
    if (monitorHoverFrame) {
      hoverFrameOpacity = 0;
      monitorHoverFrame.visible = false;
    }
    renderSingleFrame();
    pauseOuterRenderLoop();
    openFullscreenPortfolio();
    return;
  }

  renderSingleFrame();
}

// Bootstrap: load studio.hdr + office.glb, detect monitor, apply PBR materials, bake static shadow once
async function init() {
  try {
    ui.setLoadingProgress(2);
    const [model] = await Promise.all([
      loadOfficeModel((ratio) => ui.setLoadingProgress(2 + ratio * 88)),
      hdrPromise,
    ]);

    ui.setLoadingProgress(95);
    webglScene.add(model);

    // 1. Detect monitor screen from original geometry/materials first
    const monitorInfo = detectMonitorScreen(model);

    // 2. Apply curated part-level PBR materials across all 64 meshes & sub-parts
    applyOfficeMaterials(model);

    attachMonitorScreen(monitorInfo, model);

    cameraRig = new CameraRig(camera, monitorInfo);

    window.__officePortfolio = {
      setStage,
      getStage: () => cameraRig.stage,
      isLoopPaused: () => isLoopPaused,
      is3DLayersHidden: () => is3DLayersHidden,
      monitorClickTargets,
      monitorInfo,
      camera,
      cameraRig,
    };

    // 3. Bake static furniture shadows exactly ONCE (0 shadow passes on subsequent frames)
    webglRenderer.shadowMap.autoUpdate = false;
    webglRenderer.shadowMap.needsUpdate = true;
    renderSingleFrame();

    await ui.finishLoading();
    if (cameraRig.stage === STAGE.OVERVIEW && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cameraRig.startOverviewReveal();
    }
    resumeOuterRenderLoop();
  } catch (error) {
    console.error('Failed to initialize 3D workspace:', error);
    cancelAnimationFrame(ui.loadingFrame);
    const status = document.getElementById('loading-status');
    if (status) {
      status.textContent = '3D 모델을 불러오는 중 오류가 발생했습니다. 콘솔을 확인해 주세요.';
    }
  }
}

init();
