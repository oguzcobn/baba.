import { L, modeText, upper, word } from '../i18n';
import { AIDifficulty, FormationId } from '../ai/AITypes';
import { KitPattern, TeamKitConfig } from '../characters/CharacterTypes';
import { MatchFormat } from '../gameplay/MatchTypes';
import { CLUB_CATALOG, ClubDefinition, getClubById } from '../modes/ClubCatalog';
import {
  CareerUpgrades,
  GAME_MODE_CATALOG,
  GameModeId,
  MatchLaunchConfig,
} from '../modes/GameModeTypes';
import { ProgressionStore } from '../modes/ProgressionStore';
import { getStadiumMetadata, STADIUM_CATALOG, StadiumId } from '../stadiums/StadiumRegistry';
import { WeatherConditionId } from '../vfx/VFXTypes';

export type MenuScreenId = 'hub' | 'setup' | 'kit_studio' | 'competition';

export interface PremiumMenuCallbacks {
  onLaunchMatch: (config: MatchLaunchConfig) => void;
  onPreviewStadium: (stadiumId: StadiumId, weather: WeatherConditionId) => void;
  onPreviewClub: (club: ClubDefinition, customKit: TeamKitConfig | null) => void;
  onCloseMenu: () => void;
}

const KIT_PALETTE = [
  '#16284c', '#15803d', '#b91c1c', '#f8fafc', '#111827',
  '#f59e0b', '#0284c7', '#7c3aed', '#f97316', '#0f766e',
  '#e11d48', '#facc15',
];

const PATTERNS: readonly KitPattern[] = ['solid', 'stripes', 'hoops', 'sash'];
const WEATHERS: readonly { id: WeatherConditionId; label: string }[] = [
  { id: 'sunny', label: 'Sunny' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
  { id: 'overcast', label: 'Overcast' },
  { id: 'rain', label: 'Rain' },
];
const DIFFICULTIES: readonly AIDifficulty[] = ['Amateur', 'SemiPro', 'Pro', 'WorldClass'];

function renderCrestSVG(club: ClubDefinition, size = 28): string {
  const c1 = club.kit.primaryColor;
  const c2 = club.kit.accentColor;
  if (club.crestShape === 'diamond') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><polygon points="16,2 30,16 16,30 2,16" fill="${c1}" stroke="${c2}" stroke-width="2.2"/><text x="16" y="20" text-anchor="middle" fill="${club.kit.numberColor}" font-size="9" font-weight="800" font-family="sans-serif">${club.shortCode}</text></svg>`;
  }
  if (club.crestShape === 'circle') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="${c1}" stroke="${c2}" stroke-width="2.2"/><text x="16" y="19.5" text-anchor="middle" fill="${club.kit.numberColor}" font-size="9" font-weight="800" font-family="sans-serif">${club.shortCode}</text></svg>`;
  }
  if (club.crestShape === 'chevron') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><path d="M5 4 H27 V18 L16 29 L5 18 Z" fill="${c1}" stroke="${c2}" stroke-width="2.2"/><text x="16" y="18.5" text-anchor="middle" fill="${club.kit.numberColor}" font-size="9" font-weight="800" font-family="sans-serif">${club.shortCode}</text></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><path d="M6 4 H26 V16 C26 23 16 29 16 29 C16 29 6 23 6 16 Z" fill="${c1}" stroke="${c2}" stroke-width="2.2"/><text x="16" y="18.5" text-anchor="middle" fill="${club.kit.numberColor}" font-size="9" font-weight="800" font-family="sans-serif">${club.shortCode}</text></svg>`;
}

/**
 * Apple Arcade-inspired premium sports UI for TOUCHLINE.:
 * - Clean editorial typography, minimal glass panels, smooth transitions
 * - Live 3D stadium & rotating player preview visible on the right half of the viewport
 * - Full support for all 10 game modes, 16 clubs, 6 stadiums, kit customizer,
 *   and Tournament / League / Career competition hubs.
 */
export class PremiumMenuUI {
  private readonly root: HTMLDivElement;
  private readonly panel: HTMLDivElement;
  private readonly menuTriggerBtn: HTMLButtonElement;
  private readonly store: ProgressionStore;
  private readonly callbacks: PremiumMenuCallbacks;

  private visible = false;
  private screen: MenuScreenId = 'hub';
  private selectedMode: GameModeId = 'quick_match';
  private selectedFormat: MatchFormat = '5v5';
  private selectedStadium: StadiumId = 'modern_european';
  private selectedWeather: WeatherConditionId = 'sunny';
  private selectedDifficulty: AIDifficulty = 'Pro';
  private homeClubId = 'fc_solaris';
  private awayClubId = 'atletico_verde';
  private homeFormation: FormationId = '5v5_1-2-1';
  private awayFormation: FormationId = '5v5_1-2-1';
  private competitionTab: 'tournament' | 'league' | 'career' = 'tournament';
  private draftKit: TeamKitConfig;

  constructor(container: HTMLElement, store: ProgressionStore, callbacks: PremiumMenuCallbacks) {
    this.store = store;
    this.callbacks = callbacks;

    const prefs = this.store.getData().preferences;
    this.selectedMode = prefs.lastMode;
    this.selectedStadium = prefs.lastStadium;
    this.selectedWeather = prefs.lastWeather;
    this.selectedDifficulty = prefs.lastDifficulty;
    this.homeClubId = prefs.lastHomeClubId;
    this.awayClubId = prefs.lastAwayClubId;

    const homeClub = getClubById(this.homeClubId);
    this.draftKit = { ...(this.store.getCustomKit(homeClub.id) ?? homeClub.kit) };

    // Inject scoped styles once
    if (!document.getElementById('touchline-menu-styles')) {
      const style = document.createElement('style');
      style.id = 'touchline-menu-styles';
      style.textContent = `
        .tl-menu-root {
          position: absolute;
          inset: 0;
          z-index: 120;
          display: flex;
          align-items: stretch;
          pointer-events: none;
          opacity: 0;
          transition: opacity 220ms ease;
          font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          color: #F4F6F8;
        }
        .tl-menu-root.open {
          opacity: 1;
          pointer-events: auto;
          background: linear-gradient(95deg, rgba(10,12,16,0.92) 0%, rgba(10,12,16,0.78) 46%, rgba(10,12,16,0.18) 100%);
        }
        .tl-menu-panel {
          width: min(540px, 92vw);
          height: 100%;
          padding: max(20px, env(safe-area-inset-top)) 24px max(20px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left));
          display: flex;
          flex-direction: column;
          gap: 14px;
          overflow-y: auto;
          scrollbar-width: thin;
          scrollbar-color: rgba(255,255,255,0.18) transparent;
          transform: translateX(-16px);
          transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .tl-menu-root.open .tl-menu-panel {
          transform: translateX(0);
        }
        .tl-brand {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          border-bottom: 1px solid rgba(255,255,255,0.1);
          padding-bottom: 12px;
        }
        .tl-brand h1 {
          margin: 0;
          font-size: 34px;
          font-weight: 800;
          letter-spacing: -0.02em;
          line-height: 1;
        }
        .tl-brand h1 span { color: #22C55E; }
        .tl-nav-row {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }
        .tl-tab {
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.1);
          color: #CBD5E1;
          border-radius: 999px;
          padding: 6px 13px;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.04em;
          cursor: pointer;
          transition: all 140ms ease;
        }
        .tl-tab.active, .tl-tab:hover {
          background: rgba(34,197,94,0.18);
          border-color: #22C55E;
          color: #FFFFFF;
        }
        .tl-mode-list {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
        }
        .tl-mode-btn {
          text-align: left;
          background: rgba(20,24,31,0.82);
          border: 1px solid rgba(255,255,255,0.09);
          border-left: 3px solid var(--accent, #22C55E);
          border-radius: 10px;
          padding: 10px 12px;
          color: #F4F6F8;
          cursor: pointer;
          transition: transform 130ms ease, border-color 130ms ease, background 130ms ease;
        }
        .tl-mode-btn:hover, .tl-mode-btn.selected {
          background: rgba(30,37,48,0.94);
          border-color: rgba(255,255,255,0.28);
          transform: translateY(-1px);
        }
        .tl-mode-title { font-size: 13.5px; font-weight: 700; display: block; }
        .tl-mode-sub { font-size: 11px; color: #9AA4B2; display: block; margin-top: 3px; line-height: 1.35; }
        .tl-cta {
          background: #22C55E;
          color: #09110B;
          border: none;
          border-radius: 10px;
          padding: 12px 18px;
          font-size: 14px;
          font-weight: 800;
          letter-spacing: 0.04em;
          cursor: pointer;
          width: 100%;
          transition: filter 120ms ease, transform 120ms ease;
        }
        .tl-cta:hover { filter: brightness(1.08); transform: translateY(-1px); }
        .tl-cta.secondary {
          background: rgba(255,255,255,0.09);
          color: #F4F6F8;
          border: 1px solid rgba(255,255,255,0.14);
        }
        .tl-section-label {
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.08em;
          color: #9AA4B2;
          text-transform: uppercase;
          margin: 4px 0 6px;
        }
        .tl-chip-row {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }
        .tl-chip {
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.11);
          color: #D2D8E0;
          border-radius: 8px;
          padding: 6px 10px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }
        .tl-chip.active {
          background: rgba(34,197,94,0.2);
          border-color: #22C55E;
          color: #6EE7B7;
        }
        .tl-club-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 8px 10px;
          background: rgba(20,24,31,0.8);
          border: 1px solid rgba(255,255,255,0.1);
          border-radius: 10px;
        }
        .tl-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
        }
        .tl-table th {
          text-align: left;
          color: #9AA4B2;
          font-weight: 600;
          padding: 6px 4px;
          border-bottom: 1px solid rgba(255,255,255,0.12);
        }
        .tl-table td {
          padding: 6px 4px;
          border-bottom: 1px solid rgba(255,255,255,0.06);
        }
        .tl-table tr.user-row td {
          color: #6EE7B7;
          font-weight: 700;
        }
        .tl-swatch {
          width: 24px;
          height: 24px;
          border-radius: 6px;
          border: 2px solid rgba(255,255,255,0.22);
          cursor: pointer;
        }
        .tl-swatch.active {
          border-color: #6EE7B7;
          transform: scale(1.12);
        }
        .tl-floating-trigger {
          position: absolute;
          top: max(14px, env(safe-area-inset-top));
          left: max(14px, env(safe-area-inset-left));
          z-index: 90;
          background: rgba(14,16,19,0.82);
          backdrop-filter: blur(8px);
          border: 1px solid rgba(255,255,255,0.14);
          color: #F4F6F8;
          border-radius: 9px;
          padding: 7px 12px;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.06em;
          cursor: pointer;
          font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
        }
        .tl-floating-trigger span { color: #22C55E; }
      `;
      document.head.appendChild(style);
    }

    this.root = document.createElement('div');
    this.root.className = 'tl-menu-root';
    this.root.dataset.testid = 'touchline-premium-menu';

    this.panel = document.createElement('div');
    this.panel.className = 'tl-menu-panel';
    this.root.appendChild(this.panel);

    this.menuTriggerBtn = document.createElement('button');
    this.menuTriggerBtn.className = 'tl-floating-trigger';
    this.menuTriggerBtn.dataset.testid = 'touchline-menu-trigger';
    this.menuTriggerBtn.innerHTML = `TOUCHLINE<span>.</span> ${L('MENU', 'MENÜ')}`;
    this.menuTriggerBtn.addEventListener('click', () => {
      this.open('hub');
    });

    container.appendChild(this.menuTriggerBtn);
    container.appendChild(this.root);
    this.render();
  }

  public isOpen(): boolean {
    return this.visible;
  }

  public getActiveScreen(): MenuScreenId {
    return this.screen;
  }

  public open(screen: MenuScreenId = 'hub'): void {
    this.visible = true;
    this.screen = screen;
    this.root.classList.add('open');
    this.menuTriggerBtn.style.display = 'none';
    this.sync3DPreviews();
    this.render();
  }

  public close(): void {
    this.visible = false;
    this.root.classList.remove('open');
    this.menuTriggerBtn.style.display = 'block';
    this.callbacks.onCloseMenu();
  }

  public setScreen(screen: MenuScreenId): void {
    this.screen = screen;
    this.sync3DPreviews();
    this.render();
  }

  public setTriggerVisible(show: boolean): void {
    this.menuTriggerBtn.style.display = show && !this.visible ? 'block' : 'none';
  }

  private sync3DPreviews(): void {
    const club = getClubById(this.homeClubId);
    const kit = this.screen === 'kit_studio' ? this.draftKit : this.store.getCustomKit(club.id);
    this.callbacks.onPreviewClub(club, kit);
  }

  private getFormationsForFormat(format: MatchFormat): FormationId[] {
    if (format === '11v11') return ['11v11_4-3-3', '11v11_4-4-2', '11v11_3-5-2'];
    if (format === '7v7') return ['7v7_2-3-1'];
    return ['5v5_1-2-1', '5v5_2-2'];
  }

  private selectMode(modeId: GameModeId): void {
    this.selectedMode = modeId;
    const meta = GAME_MODE_CATALOG.find((m) => m.id === modeId)!;
    this.selectedFormat = meta.defaultFormat;
    this.selectedStadium = meta.defaultStadium;
    const stad = getStadiumMetadata(this.selectedStadium);
    this.selectedWeather = stad.defaultWeather;
    this.homeFormation = getClubById(this.homeClubId).defaultFormations[this.selectedFormat];
    this.awayFormation = getClubById(this.awayClubId).defaultFormations[this.selectedFormat];

    this.store.setPreferences({
      lastMode: modeId,
      lastStadium: this.selectedStadium,
      lastWeather: this.selectedWeather,
    });
    this.callbacks.onPreviewStadium(this.selectedStadium, this.selectedWeather);

    if (modeId === 'tournament' || modeId === 'league' || modeId === 'career') {
      this.competitionTab = modeId;
      this.screen = 'competition';
    } else {
      this.screen = 'setup';
    }
    this.render();
  }

  private buildLaunchConfig(override?: Partial<MatchLaunchConfig>): MatchLaunchConfig {
    const homeClub = getClubById(override?.homeClubId ?? this.homeClubId);
    const awayClub = getClubById(override?.awayClubId ?? this.awayClubId);
    const format = override?.format ?? this.selectedFormat;
    const stadiumId = override?.stadiumId ?? this.selectedStadium;
    const customKit = this.store.getCustomKit(homeClub.id);

    return {
      mode: this.selectedMode,
      format,
      stadiumId,
      weather: this.selectedWeather,
      difficulty: this.selectedDifficulty,
      homeClubId: homeClub.id,
      awayClubId: awayClub.id,
      homeFormation: this.homeFormation,
      awayFormation: this.awayFormation,
      customHomeKit: customKit,
      homeAttributeBoost: this.selectedMode === 'career' ? this.store.getCareerAttributeBoost() : 0,
      ...override,
    };
  }

  private render(): void {
    this.panel.innerHTML = '';

    // Brand Header
    const brand = document.createElement('div');
    brand.className = 'tl-brand';
    const stats = this.store.getData().stats;
    brand.innerHTML = `
      <div>
        <h1>TOUCHLINE<span>.</span></h1>
        <div style="font-size:11px;color:#9AA4B2;margin-top:3px;">${L('W', 'G')} ${stats.wins} · ${L('D', 'B')} ${stats.draws} · ${L('L', 'M')} ${stats.losses} · ${L('Trophies', 'Kupa')} ${stats.trophiesWon}</div>
      </div>
    `;
    const resumeBtn = document.createElement('button');
    resumeBtn.className = 'tl-tab';
    resumeBtn.textContent = L('RESUME', 'DEVAM');
    resumeBtn.addEventListener('click', () => this.close());
    const sdk = typeof window !== 'undefined' ? window.BABASDK : undefined;
    if (sdk?.embedded) {
      // Inside the BABA. shell: hand control back to the game library.
      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;gap:8px;';
      const exitBtn = document.createElement('button');
      exitBtn.className = 'tl-tab';
      exitBtn.dataset.testid = 'menu-exit-baba';
      exitBtn.textContent = L('LIBRARY', 'KÜTÜPHANE');
      exitBtn.title = L('Back to the BABA. game library', 'BABA. oyun kütüphanesine dön');
      exitBtn.addEventListener('click', () => sdk.exit());
      actions.appendChild(exitBtn);
      actions.appendChild(resumeBtn);
      brand.appendChild(actions);
    } else {
      brand.appendChild(resumeBtn);
    }
    this.panel.appendChild(brand);

    // Top Nav
    const nav = document.createElement('div');
    nav.className = 'tl-nav-row';
    const tabs: Array<{ id: MenuScreenId; label: string }> = [
      { id: 'hub', label: L('Modes', 'Modlar') },
      { id: 'setup', label: L('Match Setup', 'Maç Ayarları') },
      { id: 'kit_studio', label: L('Kit Studio', 'Forma Stüdyosu') },
      { id: 'competition', label: L('Competitions', 'Turnuvalar') },
    ];
    for (const t of tabs) {
      const btn = document.createElement('button');
      btn.className = `tl-tab${this.screen === t.id ? ' active' : ''}`;
      btn.dataset.testid = `menu-tab-${t.id}`;
      btn.textContent = t.label;
      btn.addEventListener('click', () => this.setScreen(t.id));
      nav.appendChild(btn);
    }
    this.panel.appendChild(nav);

    if (this.screen === 'hub') this.renderHub();
    else if (this.screen === 'setup') this.renderSetup();
    else if (this.screen === 'kit_studio') this.renderKitStudio();
    else this.renderCompetitionHub();
  }

  private renderHub(): void {
    const label = document.createElement('div');
    label.className = 'tl-section-label';
    label.textContent = L('Select Game Mode (10 Formats & Competitions)', 'Oyun Modu Seç (10 format ve turnuva)');
    this.panel.appendChild(label);

    const grid = document.createElement('div');
    grid.className = 'tl-mode-list';
    for (const mode of GAME_MODE_CATALOG) {
      const btn = document.createElement('button');
      btn.className = `tl-mode-btn${this.selectedMode === mode.id ? ' selected' : ''}`;
      btn.dataset.testid = `mode-btn-${mode.id}`;
      btn.style.setProperty('--accent', mode.accent);
      const [mTitle, mSub] = modeText(mode.id, mode.title, mode.subtitle);
      btn.innerHTML = `<span class="tl-mode-title">${mTitle}</span><span class="tl-mode-sub">${mSub}</span>`;
      btn.addEventListener('click', () => this.selectMode(mode.id));
      grid.appendChild(btn);
    }
    this.panel.appendChild(grid);

    const quickKickoff = document.createElement('button');
    quickKickoff.className = 'tl-cta';
    quickKickoff.dataset.testid = 'menu-quick-kickoff';
    quickKickoff.textContent = L('KICK OFF SELECTED MODE', 'SEÇİLİ MODU BAŞLAT');
    quickKickoff.addEventListener('click', () => {
      this.close();
      this.callbacks.onLaunchMatch(this.buildLaunchConfig());
    });
    this.panel.appendChild(quickKickoff);
  }

  private renderSetup(): void {
    const modeMeta = GAME_MODE_CATALOG.find((m) => m.id === this.selectedMode)!;

    const header = document.createElement('div');
    const [hTitle, hSub] = modeText(modeMeta.id, modeMeta.title, modeMeta.subtitle);
    header.innerHTML = `<div style="font-size:17px;font-weight:800;color:#6EE7B7;">${hTitle}</div><div style="font-size:12px;color:#9AA4B2;">${hSub}</div>`;
    this.panel.appendChild(header);

    // Format picker (for Quick Match)
    if (this.selectedMode === 'quick_match') {
      const fl = document.createElement('div');
      fl.className = 'tl-section-label';
      fl.textContent = L('Match Format', 'Maç Formatı');
      this.panel.appendChild(fl);

      const frow = document.createElement('div');
      frow.className = 'tl-chip-row';
      for (const fmt of ['5v5', '7v7', '11v11'] as MatchFormat[]) {
        const c = document.createElement('button');
        c.className = `tl-chip${this.selectedFormat === fmt ? ' active' : ''}`;
        c.textContent = fmt;
        c.addEventListener('click', () => {
          this.selectedFormat = fmt;
          this.homeFormation = getClubById(this.homeClubId).defaultFormations[fmt];
          this.awayFormation = getClubById(this.awayClubId).defaultFormations[fmt];
          this.render();
        });
        frow.appendChild(c);
      }
      this.panel.appendChild(frow);
    }

    // Club Selectors (Home & Away)
    const tl = document.createElement('div');
    tl.className = 'tl-section-label';
    tl.textContent = L('Teams (16 Original Clubs)', 'Takımlar (16 özgün kulüp)');
    this.panel.appendChild(tl);

    this.panel.appendChild(this.makeClubStepper(L('HOME', 'EV SAHİBİ'), this.homeClubId, (nextId) => {
      this.homeClubId = nextId;
      const club = getClubById(nextId);
      this.draftKit = { ...(this.store.getCustomKit(club.id) ?? club.kit) };
      this.store.setPreferences({ lastHomeClubId: nextId });
      this.sync3DPreviews();
      this.render();
    }));

    this.panel.appendChild(this.makeClubStepper(L('AWAY', 'DEPLASMAN'), this.awayClubId, (nextId) => {
      this.awayClubId = nextId;
      this.store.setPreferences({ lastAwayClubId: nextId });
      this.render();
    }));

    // Formation picker
    const forms = this.getFormationsForFormat(this.selectedFormat);
    const formLabel = document.createElement('div');
    formLabel.className = 'tl-section-label';
    formLabel.textContent = `${L('Home Formation', 'Ev Sahibi Dizilişi')} (${this.selectedFormat})`;
    this.panel.appendChild(formLabel);
    const formRow = document.createElement('div');
    formRow.className = 'tl-chip-row';
    for (const f of forms) {
      const btn = document.createElement('button');
      btn.className = `tl-chip${this.homeFormation === f ? ' active' : ''}`;
      btn.textContent = f.replace(/^\d+v\d+_/, '');
      btn.addEventListener('click', () => {
        this.homeFormation = f;
        this.render();
      });
      formRow.appendChild(btn);
    }
    this.panel.appendChild(formRow);

    // 6 Stadiums live preview switcher
    const sl = document.createElement('div');
    sl.className = 'tl-section-label';
    sl.textContent = L('Stadium Environment (Live 3D Preview)', 'Stadyum (canlı 3D önizleme)');
    this.panel.appendChild(sl);
    const srow = document.createElement('div');
    srow.className = 'tl-chip-row';
    for (const st of STADIUM_CATALOG) {
      const btn = document.createElement('button');
      btn.className = `tl-chip${this.selectedStadium === st.id ? ' active' : ''}`;
      btn.dataset.testid = `stadium-btn-${st.id}`;
      btn.textContent = st.name;
      btn.addEventListener('click', () => {
        this.selectedStadium = st.id;
        this.selectedWeather = st.defaultWeather;
        this.store.setPreferences({ lastStadium: st.id, lastWeather: st.defaultWeather });
        this.callbacks.onPreviewStadium(st.id, st.defaultWeather);
        this.render();
      });
      srow.appendChild(btn);
    }
    this.panel.appendChild(srow);

    // Weather & Difficulty
    const wl = document.createElement('div');
    wl.className = 'tl-section-label';
    wl.textContent = L('Weather & AI Difficulty', 'Hava Durumu ve Yapay Zekâ Zorluğu');
    this.panel.appendChild(wl);

    const wrow = document.createElement('div');
    wrow.className = 'tl-chip-row';
    for (const w of WEATHERS) {
      const btn = document.createElement('button');
      btn.className = `tl-chip${this.selectedWeather === w.id ? ' active' : ''}`;
      btn.textContent = word(w.label);
      btn.addEventListener('click', () => {
        this.selectedWeather = w.id;
        this.store.setPreferences({ lastWeather: w.id });
        this.callbacks.onPreviewStadium(this.selectedStadium, w.id);
        this.render();
      });
      wrow.appendChild(btn);
    }
    this.panel.appendChild(wrow);

    const drow = document.createElement('div');
    drow.className = 'tl-chip-row';
    for (const d of DIFFICULTIES) {
      const btn = document.createElement('button');
      btn.className = `tl-chip${this.selectedDifficulty === d ? ' active' : ''}`;
      btn.textContent = word(d);
      btn.addEventListener('click', () => {
        this.selectedDifficulty = d;
        this.store.setPreferences({ lastDifficulty: d });
        this.render();
      });
      drow.appendChild(btn);
    }
    this.panel.appendChild(drow);

    const playBtn = document.createElement('button');
    playBtn.className = 'tl-cta';
    playBtn.dataset.testid = 'menu-start-match';
    playBtn.textContent = L(`PLAY ${modeMeta.title.toUpperCase()}`, `${upper(hTitle)} OYNA`);
    playBtn.addEventListener('click', () => {
      this.close();
      this.callbacks.onLaunchMatch(this.buildLaunchConfig());
    });
    this.panel.appendChild(playBtn);
  }

  private makeClubStepper(sideLabel: string, clubId: string, onChange: (id: string) => void): HTMLDivElement {
    const idx = CLUB_CATALOG.findIndex((c) => c.id === clubId);
    const club = CLUB_CATALOG[idx >= 0 ? idx : 0]!;

    const row = document.createElement('div');
    row.className = 'tl-club-row';

    const prev = document.createElement('button');
    prev.className = 'tl-chip';
    prev.textContent = '‹';
    prev.addEventListener('click', () => {
      const nextIdx = (idx - 1 + CLUB_CATALOG.length) % CLUB_CATALOG.length;
      onChange(CLUB_CATALOG[nextIdx]!.id);
    });

    const info = document.createElement('div');
    info.style.cssText = 'display:flex;align-items:center;gap:10px;flex:1;';
    info.innerHTML = `
      ${renderCrestSVG(club, 30)}
      <div>
        <div style="font-size:10px;color:#9AA4B2;font-weight:700;letter-spacing:0.06em;">${sideLabel} · ${L('OVR', 'GNL')} ${club.rating.overall}</div>
        <div style="font-size:14px;font-weight:800;">${club.name}</div>
        <div style="font-size:11px;color:#9AA4B2;">ATK ${club.rating.attack} · MID ${club.rating.midfield} · DEF ${club.rating.defense}</div>
      </div>
    `;

    const next = document.createElement('button');
    next.className = 'tl-chip';
    next.textContent = '›';
    next.addEventListener('click', () => {
      const nextIdx = (idx + 1) % CLUB_CATALOG.length;
      onChange(CLUB_CATALOG[nextIdx]!.id);
    });

    row.append(prev, info, next);
    return row;
  }

  private renderKitStudio(): void {
    const club = getClubById(this.homeClubId);
    const title = document.createElement('div');
    title.innerHTML = `<div style="font-size:17px;font-weight:800;color:#6EE7B7;">${L('Kit Studio', 'Forma Stüdyosu')} · ${club.name}</div><div style="font-size:12px;color:#9AA4B2;">${L('Changes update the rotating 3D player live and save locally.', 'Değişiklikler dönen 3D oyuncuda anında görünür ve bu cihaza kaydedilir.')}</div>`;
    this.panel.appendChild(title);

    // Pattern selector
    const pl = document.createElement('div');
    pl.className = 'tl-section-label';
    pl.textContent = L('Jersey Pattern', 'Forma Deseni');
    this.panel.appendChild(pl);
    const prow = document.createElement('div');
    prow.className = 'tl-chip-row';
    for (const p of PATTERNS) {
      const b = document.createElement('button');
      b.className = `tl-chip${this.draftKit.pattern === p ? ' active' : ''}`;
      b.textContent = word(p.toUpperCase());
      b.addEventListener('click', () => {
        this.draftKit = { ...this.draftKit, pattern: p };
        this.callbacks.onPreviewClub(club, this.draftKit);
        this.render();
      });
      prow.appendChild(b);
    }
    this.panel.appendChild(prow);

    const addSwatchGroup = (label: string, key: 'primaryColor' | 'secondaryColor' | 'accentColor' | 'shortsColor') => {
      const l = document.createElement('div');
      l.className = 'tl-section-label';
      l.textContent = label;
      this.panel.appendChild(l);

      const row = document.createElement('div');
      row.className = 'tl-chip-row';
      for (const hex of KIT_PALETTE) {
        const sw = document.createElement('button');
        sw.className = `tl-swatch${this.draftKit[key].toLowerCase() === hex.toLowerCase() ? ' active' : ''}`;
        sw.style.background = hex;
        sw.addEventListener('click', () => {
          this.draftKit = {
            ...this.draftKit,
            [key]: hex,
            ...(key === 'primaryColor' ? { socksColor: hex } : {}),
            ...(key === 'accentColor' ? { crestColor: hex } : {}),
          };
          this.callbacks.onPreviewClub(club, this.draftKit);
          this.render();
        });
        row.appendChild(sw);
      }
      this.panel.appendChild(row);
    };

    addSwatchGroup(L('Primary Jersey Color', 'Ana Forma Rengi'), 'primaryColor');
    addSwatchGroup(L('Secondary Pattern Color', 'Desen Rengi'), 'secondaryColor');
    addSwatchGroup(L('Trim & Crest Accent', 'Şerit ve Arma Rengi'), 'accentColor');
    addSwatchGroup(L('Shorts Color', 'Şort Rengi'), 'shortsColor');

    const saveBtn = document.createElement('button');
    saveBtn.className = 'tl-cta';
    saveBtn.dataset.testid = 'kit-save-btn';
    saveBtn.textContent = L('SAVE CUSTOM KIT', 'FORMAYI KAYDET');
    saveBtn.addEventListener('click', () => {
      this.store.setCustomKit(club.id, this.draftKit);
      this.callbacks.onPreviewClub(club, this.draftKit);
      saveBtn.textContent = L('SAVED TO CLUB PROFILE', 'KULÜP PROFİLİNE KAYDEDİLDİ');
    });
    this.panel.appendChild(saveBtn);

    const resetBtn = document.createElement('button');
    resetBtn.className = 'tl-cta secondary';
    resetBtn.textContent = L('RESET TO DEFAULT KIT', 'VARSAYILAN FORMAYA DÖN');
    resetBtn.addEventListener('click', () => {
      this.store.clearCustomKit(club.id);
      this.draftKit = { ...club.kit };
      this.callbacks.onPreviewClub(club, null);
      this.render();
    });
    this.panel.appendChild(resetBtn);
  }

  private renderCompetitionHub(): void {
    const subNav = document.createElement('div');
    subNav.className = 'tl-chip-row';
    for (const c of ['tournament', 'league', 'career'] as const) {
      const b = document.createElement('button');
      b.className = `tl-chip${this.competitionTab === c ? ' active' : ''}`;
      b.dataset.testid = `comp-tab-${c}`;
      b.textContent = c === 'tournament' ? L('Tournament Cup', 'Turnuva Kupası') : c === 'league' ? L('League Table', 'Puan Tablosu') : L('Career Mode', 'Kariyer');
      b.addEventListener('click', () => {
        this.competitionTab = c;
        this.render();
      });
      subNav.appendChild(b);
    }
    this.panel.appendChild(subNav);

    if (this.competitionTab === 'tournament') this.renderTournamentView();
    else if (this.competitionTab === 'league') this.renderLeagueView();
    else this.renderCareerView();
  }

  private renderTournamentView(): void {
    let t = this.store.getData().tournament;
    if (!t) {
      const startBtn = document.createElement('button');
      startBtn.className = 'tl-cta';
      startBtn.dataset.testid = 'start-tournament-btn';
      startBtn.textContent = L(`START 8-CLUB CUP AS ${getClubById(this.homeClubId).name.toUpperCase()}`, `${upper(getClubById(this.homeClubId).name)} İLE 8 KULÜPLÜ KUPAYA BAŞLA`);
      startBtn.addEventListener('click', () => {
        this.store.startTournament(this.homeClubId, this.selectedFormat, this.selectedDifficulty);
        this.render();
      });
      this.panel.appendChild(startBtn);
      return;
    }

    const head = document.createElement('div');
    head.innerHTML = `<div style="font-size:16px;font-weight:800;color:#FCD34D;">${t.name}</div><div style="font-size:12px;color:#9AA4B2;">${L('Round', 'Tur')}: ${t.currentRound}${t.championClubId ? ` · ${L('Champion', 'Şampiyon')}: ${getClubById(t.championClubId).name}` : ''}</div>`;
    this.panel.appendChild(head);

    const table = document.createElement('table');
    table.className = 'tl-table';
    table.innerHTML = `<thead><tr><th>${L('Rnd', 'Tur')}</th><th>${L('Home', 'Ev')}</th><th>${L('Score', 'Skor')}</th><th>${L('Away', 'Dep.')}</th></tr></thead>`;
    const tbody = document.createElement('tbody');
    for (const m of t.matches) {
      const tr = document.createElement('tr');
      if (m.homeClubId === t.userClubId || m.awayClubId === t.userClubId) tr.className = 'user-row';
      const hn = m.homeClubId ? getClubById(m.homeClubId).shortCode : 'TBD';
      const an = m.awayClubId ? getClubById(m.awayClubId).shortCode : 'TBD';
      const sc = m.played ? `${m.homeScore} - ${m.awayScore}` : 'vs';
      tr.innerHTML = `<td>${m.round}</td><td>${hn}</td><td>${sc}</td><td>${an}</td>`;
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    this.panel.appendChild(table);

    const nextMatch = this.store.getNextTournamentUserMatch();
    if (nextMatch && nextMatch.homeClubId && nextMatch.awayClubId) {
      const playNext = document.createElement('button');
      playNext.className = 'tl-cta';
      playNext.textContent = L(`PLAY ${nextMatch.round} TIE`, `${nextMatch.round} MAÇINI OYNA`);
      playNext.addEventListener('click', () => {
        const oppId = nextMatch.homeClubId === t!.userClubId ? nextMatch.awayClubId! : nextMatch.homeClubId!;
        this.selectedMode = 'tournament';
        this.close();
        this.callbacks.onLaunchMatch(
          this.buildLaunchConfig({
            mode: 'tournament',
            homeClubId: t!.userClubId,
            awayClubId: oppId,
            format: t!.format,
            allowExtraTime: true,
            penaltiesOnDraw: true,
            competitionContext: { kind: 'tournament', fixtureId: nextMatch.id },
          })
        );
      });
      this.panel.appendChild(playNext);
    } else {
      const restart = document.createElement('button');
      restart.className = 'tl-cta secondary';
      restart.textContent = L('START NEW TOURNAMENT', 'YENİ TURNUVA BAŞLAT');
      restart.addEventListener('click', () => {
        this.store.startTournament(this.homeClubId, this.selectedFormat, this.selectedDifficulty);
        this.render();
      });
      this.panel.appendChild(restart);
    }
  }

  private renderLeagueView(): void {
    const league = this.store.getData().league;
    if (!league) {
      const startBtn = document.createElement('button');
      startBtn.className = 'tl-cta';
      startBtn.dataset.testid = 'start-league-btn';
      startBtn.textContent = L(`START LEAGUE SEASON AS ${getClubById(this.homeClubId).name.toUpperCase()}`, `${upper(getClubById(this.homeClubId).name)} İLE LİG SEZONUNA BAŞLA`);
      startBtn.addEventListener('click', () => {
        this.store.startLeague(this.homeClubId, this.selectedFormat, this.selectedDifficulty);
        this.render();
      });
      this.panel.appendChild(startBtn);
      return;
    }

    const head = document.createElement('div');
    head.innerHTML = `<div style="font-size:16px;font-weight:800;color:#6EE7B7;">${league.name}</div><div style="font-size:12px;color:#9AA4B2;">${L('Matchday', 'Hafta')} ${league.currentMatchday} / ${league.totalMatchdays}${league.completed && league.championClubId ? ` · ${L('Champion', 'Şampiyon')}: ${getClubById(league.championClubId).name}` : ''}</div>`;
    this.panel.appendChild(head);

    this.panel.appendChild(this.renderStandingsTable(league.table, league.userClubId));

    const nextFix = this.store.getNextLeagueUserFixture(league);
    if (nextFix) {
      const oppId = nextFix.homeClubId === league.userClubId ? nextFix.awayClubId : nextFix.homeClubId;
      const playNext = document.createElement('button');
      playNext.className = 'tl-cta';
      playNext.textContent = L(`PLAY MD ${nextFix.matchday} vs ${getClubById(oppId).name.toUpperCase()}`, `${nextFix.matchday}. HAFTA: ${upper(getClubById(oppId).name)} MAÇINI OYNA`);
      playNext.addEventListener('click', () => {
        this.selectedMode = 'league';
        this.close();
        this.callbacks.onLaunchMatch(
          this.buildLaunchConfig({
            mode: 'league',
            homeClubId: league.userClubId,
            awayClubId: oppId,
            format: league.format,
            competitionContext: { kind: 'league', fixtureId: nextFix.id },
          })
        );
      });
      this.panel.appendChild(playNext);
    } else {
      const newSeason = document.createElement('button');
      newSeason.className = 'tl-cta secondary';
      newSeason.textContent = L('START NEW LEAGUE SEASON', 'YENİ LİG SEZONU BAŞLAT');
      newSeason.addEventListener('click', () => {
        this.store.startLeague(this.homeClubId, this.selectedFormat, this.selectedDifficulty);
        this.render();
      });
      this.panel.appendChild(newSeason);
    }
  }

  private renderCareerView(): void {
    const career = this.store.getData().career;
    if (!career) {
      const startBtn = document.createElement('button');
      startBtn.className = 'tl-cta';
      startBtn.dataset.testid = 'start-career-btn';
      startBtn.textContent = L(`BEGIN CAREER WITH ${getClubById(this.homeClubId).name.toUpperCase()}`, `${upper(getClubById(this.homeClubId).name)} İLE KARİYERE BAŞLA`);
      startBtn.addEventListener('click', () => {
        this.store.startCareer(this.homeClubId, 'Head Coach', this.selectedFormat, this.selectedDifficulty);
        this.render();
      });
      this.panel.appendChild(startBtn);
      return;
    }

    const club = getClubById(career.clubId);
    const head = document.createElement('div');
    head.innerHTML = `
      <div style="font-size:17px;font-weight:800;color:#A78BFA;">${club.name} · ${L('Season', 'Sezon')} ${career.season}</div>
      <div style="font-size:12px;color:#9AA4B2;">${L('Budget', 'Bütçe')} $${career.budget} · XP ${career.xp} · ${L('Boost', 'Gelişim')} +${this.store.getCareerAttributeBoost()} ${L('OVR', 'GNL')} · ${L('Trophies', 'Kupa')} ${career.trophies.length}</div>
    `;
    this.panel.appendChild(head);

    // Squad upgrades
    const ul = document.createElement('div');
    ul.className = 'tl-section-label';
    ul.textContent = L('Squad Training Upgrades', 'Kadro Antrenman Geliştirmeleri');
    this.panel.appendChild(ul);

    const urow = document.createElement('div');
    urow.className = 'tl-chip-row';
    const keys: Array<{ key: keyof CareerUpgrades; label: string }> = [
      { key: 'attackLevel', label: L('ATK', 'HÜC') },
      { key: 'midfieldLevel', label: L('MID', 'OS') },
      { key: 'defenseLevel', label: L('DEF', 'SAV') },
      { key: 'fitnessLevel', label: L('FIT', 'KON') },
    ];
    for (const item of keys) {
      const lvl = career.upgrades[item.key];
      const cost = 400 + lvl * 300;
      const b = document.createElement('button');
      b.className = 'tl-chip';
      b.textContent = lvl >= 5 ? `${item.label} ${L('MAX', 'TAM')}` : `${item.label} ${L('Lv', 'Sv')}${lvl} ($${cost})`;
      b.addEventListener('click', () => {
        this.store.purchaseCareerUpgrade(item.key);
        this.render();
      });
      urow.appendChild(b);
    }
    this.panel.appendChild(urow);

    this.panel.appendChild(this.renderStandingsTable(career.league.table, career.clubId));

    const nextFix = this.store.getNextLeagueUserFixture(career.league);
    if (nextFix) {
      const oppId = nextFix.homeClubId === career.clubId ? nextFix.awayClubId : nextFix.homeClubId;
      const playNext = document.createElement('button');
      playNext.className = 'tl-cta';
      playNext.textContent = L(`PLAY CAREER MD ${nextFix.matchday} vs ${getClubById(oppId).name.toUpperCase()}`, `KARİYER ${nextFix.matchday}. HAFTA: ${upper(getClubById(oppId).name)} MAÇINI OYNA`);
      playNext.addEventListener('click', () => {
        this.selectedMode = 'career';
        this.close();
        this.callbacks.onLaunchMatch(
          this.buildLaunchConfig({
            mode: 'career',
            homeClubId: career.clubId,
            awayClubId: oppId,
            format: career.league.format,
            homeAttributeBoost: this.store.getCareerAttributeBoost(),
            competitionContext: { kind: 'career', fixtureId: nextFix.id },
          })
        );
      });
      this.panel.appendChild(playNext);
    } else {
      const nextSeason = document.createElement('button');
      nextSeason.className = 'tl-cta';
      nextSeason.textContent = L(`START SEASON ${career.season + 1}`, `${career.season + 1}. SEZONU BAŞLAT`);
      nextSeason.addEventListener('click', () => {
        this.store.advanceCareerSeason();
        this.render();
      });
      this.panel.appendChild(nextSeason);
    }
  }

  private renderStandingsTable(rows: readonly { clubId: string; played: number; won: number; drawn: number; lost: number; goalsFor: number; goalsAgainst: number; points: number }[], userClubId: string): HTMLTableElement {
    const table = document.createElement('table');
    table.className = 'tl-table';
    table.innerHTML = `<thead><tr><th>#</th><th>${L('Club', 'Kulüp')}</th><th>${L('P', 'O')}</th><th>${L('W', 'G')}</th><th>${L('D', 'B')}</th><th>${L('L', 'M')}</th><th>${L('GD', 'AV')}</th><th>${L('Pts', 'P')}</th></tr></thead>`;
    const tbody = document.createElement('tbody');
    rows.forEach((r, idx) => {
      const tr = document.createElement('tr');
      if (r.clubId === userClubId) tr.className = 'user-row';
      const gd = r.goalsFor - r.goalsAgainst;
      tr.innerHTML = `<td>${idx + 1}</td><td>${getClubById(r.clubId).name}</td><td>${r.played}</td><td>${r.won}</td><td>${r.drawn}</td><td>${r.lost}</td><td>${gd >= 0 ? `+${gd}` : gd}</td><td>${r.points}</td>`;
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    return table;
  }

  public dispose(): void {
    this.root.remove();
    this.menuTriggerBtn.remove();
  }
}
