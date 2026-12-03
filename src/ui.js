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

  setLoadingProgress(ratio) {
    const pct = Math.round(ratio * 100);
    this.loadingBarFill.style.width = `${pct}%`;
    this.loadingStatus.textContent =
      pct < 100 ? `작업실 공간을 불러오는 중... ${pct}%` : '모니터 및 조명 세팅 중...';
  }

  hideLoading() {
    this.loadingBarFill.style.width = '100%';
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
