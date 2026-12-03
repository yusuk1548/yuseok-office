import { STAGE } from './cameraRig.js';

export class UIController {
  constructor({ onBack }) {
    this.loadingOverlay = document.getElementById('loading-overlay');
    this.loadingBarFill = document.getElementById('loading-bar-fill');
    this.loadingStatus = document.getElementById('loading-status');

    this.backBtn = document.getElementById('back-btn');
    this.backBtnLabel = document.getElementById('back-btn-label');
    this.stage0Prompt = document.getElementById('stage0-prompt');
    this.monitorHoverHint = document.getElementById('monitor-hover-hint');
    this.stage1Hint = document.getElementById('stage1-hint');

    this.stage = STAGE.OVERVIEW;
    this.isHoveringMonitor = false;

    this.backBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (onBack) onBack();
    });
  }

  loadingPercent = 0;
  loadingTarget = 0;
  loadingFrame = null;

  setLoadingProgress(percent) {
    this.loadingTarget = Math.max(this.loadingTarget, Math.min(100, Math.round(percent)));
    if (this.loadingFrame !== null || this.loadingPercent >= this.loadingTarget) return;

    let previousTime = performance.now();
    const advance = (now) => {
      const elapsed = Math.min(50, now - previousTime);
      previousTime = now;
      this.loadingPercent = Math.min(this.loadingTarget, this.loadingPercent + elapsed * 0.16);
      const shown = Math.floor(this.loadingPercent);
      this.loadingBarFill.style.width = shown + '%';
      this.loadingStatus.textContent = '작업실 공간을 불러오는 중... ' + shown + '%';
      this.loadingFrame = this.loadingPercent < this.loadingTarget ? requestAnimationFrame(advance) : null;
    };
    this.loadingFrame = requestAnimationFrame(advance);
  }

  async finishLoading() {
    this.setLoadingProgress(100);
    while (this.loadingPercent < 100) {
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
    await new Promise(resolve => requestAnimationFrame(resolve));
    await new Promise(resolve => setTimeout(resolve, 350));
    this.loadingOverlay.classList.add('is-loaded');
    this.updateStage(this.stage);
  }

  updateStage(stage) {
    this.stage = stage;
    document.body.classList.remove('stage-0', 'stage-1', 'stage-2');
    document.body.classList.add(`stage-${stage}`);

    if (stage === STAGE.OVERVIEW) {
      this.backBtn.classList.add('is-hidden');
      this.stage0Prompt.classList.remove('is-hidden');
      this.stage1Hint.classList.add('is-hidden');
      this.setMonitorHover(false);
    } else if (stage === STAGE.DESK) {
      this.backBtnLabel.textContent = '전체 보기';
      this.backBtn.classList.remove('is-hidden');
      this.stage0Prompt.classList.add('is-hidden');
      this._syncStage1Hints();
    } else if (stage === STAGE.MONITOR) {
      this.backBtnLabel.textContent = '책상으로';
      this.backBtn.classList.remove('is-hidden');
      this.stage0Prompt.classList.add('is-hidden');
      this.stage1Hint.classList.add('is-hidden');
      this.setMonitorHover(false);
    }
  }

  setMonitorHover(hovering) {
    const effective = hovering && this.stage === STAGE.DESK;
    if (this.isHoveringMonitor === effective) return;
    this.isHoveringMonitor = effective;

    document.body.classList.toggle('hovering-monitor', effective);
    this._syncStage1Hints();
  }

  _syncStage1Hints() {
    if (this.stage !== STAGE.DESK) {
      this.monitorHoverHint.classList.add('is-hidden');
      this.stage1Hint.classList.add('is-hidden');
      return;
    }

    if (this.isHoveringMonitor) {
      this.monitorHoverHint.classList.remove('is-hidden');
      this.stage1Hint.classList.add('is-hidden');
    } else {
      this.monitorHoverHint.classList.add('is-hidden');
      this.stage1Hint.classList.remove('is-hidden');
    }
  }
}
