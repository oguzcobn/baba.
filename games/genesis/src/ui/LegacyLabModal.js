/**
 * LegacyLabModal
 * Orijinal GENESIS-04 eğitim laboratuvarını birebir korunmuş ayrı bir mod olarak açar
 * ve localStorage ('genesis.agent.v4') üzerinden 3B ortam ile beyin ağırlıklarını senkronize eder.
 */
export class LegacyLabModal {
  constructor(env, onSyncBack) {
    this.env = env;
    this.onSyncBack = onSyncBack;
    this.isOpen = false;

    this.overlay = document.getElementById('legacy-modal');
    this.frame = document.getElementById('legacy-frame');
    this.closeBtn = document.getElementById('legacy-close');

    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', () => this.close());
    }
  }

  open() {
    if (!this.overlay || !this.frame) return;
    // Save live Stage 05 brain into GENESIS-04 storage key so Original Lab opens with current weights
    this.env.saveState(true);
    this.frame.src = './GENESIS-04.html?sync=' + Date.now();
    this.overlay.classList.add('open');
    this.overlay.setAttribute('aria-hidden', 'false');
    this.isOpen = true;
  }

  close() {
    if (!this.overlay || !this.frame) return;
    this.overlay.classList.remove('open');
    this.overlay.setAttribute('aria-hidden', 'true');
    this.isOpen = false;

    // Pull any training/changes performed inside Original GENESIS-04 Lab back into 3D GEN-01
    try {
      const raw = localStorage.getItem('genesis.agent.v4');
      if (raw) {
        this.env.loadState(JSON.parse(raw));
      }
    } catch (err) {
      console.warn('GENESIS-04 senkronizasyon uyarısı:', err);
    }

    this.frame.src = 'about:blank';
    if (typeof this.onSyncBack === 'function') {
      this.onSyncBack();
    }
  }
}
