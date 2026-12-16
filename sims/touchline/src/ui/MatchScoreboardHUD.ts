import { L, matchText } from '../i18n';
import { MatchRulesEngine } from '../gameplay/MatchRulesEngine';
import { MatchSnapshot } from '../gameplay/MatchTypes';

/**
 * Minimal Apple Arcade / broadcast sports match HUD:
 * - Top-left compact broadcast scoreboard (team codes + kit bars, score, live clock + stoppage, half)
 * - Center-top subtle animated event banner (KICKOFF, GOAL!, CORNER KICK, FREE KICK, HALFTIME, FULL TIME)
 * - Clean full-time / halftime match statistics overlay with instant Rematch action
 */
export class MatchScoreboardHUD {
  private readonly root: HTMLDivElement;
  private readonly homeScoreEl: HTMLSpanElement;
  private readonly awayScoreEl: HTMLSpanElement;
  private readonly clockEl: HTMLSpanElement;
  private readonly stoppageEl: HTMLSpanElement;
  private readonly halfEl: HTMLSpanElement;
  private readonly bannerEl: HTMLDivElement;
  private readonly summaryOverlay: HTMLDivElement;
  private readonly summaryBody: HTMLDivElement;
  private readonly rules: MatchRulesEngine;
  private readonly onRematch?: () => void;

  private lastSummaryPhase: string | null = null;

  constructor(container: HTMLElement, rules: MatchRulesEngine, onRematch?: () => void) {
    this.rules = rules;
    this.onRematch = onRematch;

    this.root = document.createElement('div');
    this.root.dataset.testid = 'touchline-match-hud';
    Object.assign(this.root.style, {
      position: 'absolute',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '45',
      fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
      color: '#F4F6F8',
      userSelect: 'none',
    });

    // 1. Minimal Broadcast Top-Left Scoreboard
    const bar = document.createElement('div');
    bar.dataset.testid = 'touchline-scoreboard';
    Object.assign(bar.style, {
      position: 'absolute',
      top: 'max(14px, env(safe-area-inset-top))',
      left: '50%',
      transform: 'translateX(-50%)',
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      padding: '7px 14px',
      background: 'rgba(14, 16, 19, 0.84)',
      backdropFilter: 'blur(10px)',
      border: '1px solid rgba(255, 255, 255, 0.12)',
      borderRadius: '10px',
      boxShadow: '0 6px 20px rgba(0, 0, 0, 0.35)',
    });

    const homeSwatch = this.makeColorBar(rules.config.homePrimaryColor);
    const homeCode = this.makeLabel(rules.config.homeShortCode, '700', '13px', '#F4F6F8');
    this.homeScoreEl = this.makeLabel('0', '800', '16px', '#6EE7B7');
    this.homeScoreEl.style.fontVariantNumeric = 'tabular-nums';

    const sep = this.makeLabel('—', '600', '12px', '#6B7280');

    this.awayScoreEl = this.makeLabel('0', '800', '16px', '#FCD34D');
    this.awayScoreEl.style.fontVariantNumeric = 'tabular-nums';
    const awayCode = this.makeLabel(rules.config.awayShortCode, '700', '13px', '#F4F6F8');
    const awaySwatch = this.makeColorBar(rules.config.awayPrimaryColor);

    const divider = document.createElement('span');
    Object.assign(divider.style, {
      width: '1px',
      height: '18px',
      background: 'rgba(255, 255, 255, 0.16)',
      margin: '0 2px',
    });

    this.clockEl = this.makeLabel('00:00', '700', '13px', '#F4F6F8');
    this.clockEl.style.fontVariantNumeric = 'tabular-nums';

    this.stoppageEl = this.makeLabel('', '700', '11px', '#6EE7B7');
    this.stoppageEl.style.display = 'none';

    this.halfEl = this.makeLabel(matchText('1ST HALF'), '600', '11px', '#9AA4B2');
    this.halfEl.style.letterSpacing = '0.06em';

    bar.append(
      homeSwatch,
      homeCode,
      this.homeScoreEl,
      sep,
      this.awayScoreEl,
      awayCode,
      awaySwatch,
      divider,
      this.clockEl,
      this.stoppageEl,
      this.halfEl
    );
    this.root.appendChild(bar);

    // 2. Center-Top Event Banner
    this.bannerEl = document.createElement('div');
    this.bannerEl.dataset.testid = 'touchline-match-banner';
    Object.assign(this.bannerEl.style, {
      position: 'absolute',
      top: 'calc(max(14px, env(safe-area-inset-top)) + 48px)',
      left: '50%',
      transform: 'translateX(-50%)',
      padding: '8px 20px',
      background: 'rgba(14, 16, 19, 0.88)',
      borderBottom: '2px solid #22C55E',
      borderRadius: '8px',
      fontSize: '14px',
      fontWeight: '800',
      letterSpacing: '0.08em',
      color: '#F4F6F8',
      opacity: '0',
      transition: 'opacity 0.18s ease',
      whiteSpace: 'nowrap',
    });
    this.root.appendChild(this.bannerEl);

    // 3. Full-Time / Halftime Statistics Overlay
    this.summaryOverlay = document.createElement('div');
    this.summaryOverlay.dataset.testid = 'touchline-match-summary';
    Object.assign(this.summaryOverlay.style, {
      position: 'absolute',
      inset: '0',
      display: 'none',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'rgba(10, 12, 16, 0.76)',
      backdropFilter: 'blur(8px)',
      pointerEvents: 'auto',
    });

    const panel = document.createElement('div');
    Object.assign(panel.style, {
      width: 'min(420px, 90vw)',
      padding: '22px 26px',
      background: 'rgba(18, 22, 28, 0.96)',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      borderTop: '3px solid #22C55E',
      borderRadius: '14px',
      boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55)',
    });

    this.summaryBody = document.createElement('div');
    panel.appendChild(this.summaryBody);
    this.summaryOverlay.appendChild(panel);
    this.root.appendChild(this.summaryOverlay);

    container.appendChild(this.root);
    this.sync();
  }

  private makeColorBar(color: string): HTMLSpanElement {
    const el = document.createElement('span');
    Object.assign(el.style, {
      width: '4px',
      height: '16px',
      borderRadius: '2px',
      background: color,
      display: 'inline-block',
    });
    return el;
  }

  private makeLabel(text: string, weight: string, size: string, color: string): HTMLSpanElement {
    const el = document.createElement('span');
    el.textContent = text;
    el.style.fontWeight = weight;
    el.style.fontSize = size;
    el.style.color = color;
    return el;
  }

  public sync(): void {
    const snap = this.rules.getSnapshot();
    this.homeScoreEl.textContent = String(snap.homeScore);
    this.awayScoreEl.textContent = String(snap.awayScore);
    this.clockEl.textContent = snap.clockDisplay;
    this.halfEl.textContent = snap.shootout?.active
      ? `${L('PENS', 'PEN')} ${snap.shootout.homeScore}-${snap.shootout.awayScore}`
      : matchText(snap.halfLabel);

    if (snap.stoppageMinutesDisplay > 0 && snap.phase === 'live') {
      this.stoppageEl.textContent = `+${snap.stoppageMinutesDisplay}'`;
      this.stoppageEl.style.display = 'inline';
    } else {
      this.stoppageEl.style.display = 'none';
    }

    if (snap.bannerText) {
      this.bannerEl.textContent = matchText(snap.bannerText);
      this.bannerEl.style.borderBottomColor =
        snap.bannerAccent === 'amber' ? '#F59E0B' : snap.bannerAccent === 'emerald' ? '#22C55E' : '#9AA4B2';
      this.bannerEl.style.opacity = '1';
    } else {
      this.bannerEl.style.opacity = '0';
    }

    // Show clean match stats overlay on Full-Time
    if (snap.phase === 'fulltime') {
      this.summaryOverlay.style.display = 'flex';
      if (this.lastSummaryPhase !== 'fulltime') {
        this.renderSummary(snap);
        this.lastSummaryPhase = 'fulltime';
      }
    } else {
      this.summaryOverlay.style.display = 'none';
      this.lastSummaryPhase = null;
    }
  }

  private renderSummary(snap: MatchSnapshot): void {
    const h = snap.stats.home;
    const a = snap.stats.away;
    const cfg = this.rules.config;

    const rows: Array<[string, string, string]> = [
      [`${h.possessionPct}%`, L('Possession', 'Topa sahip olma'), `${a.possessionPct}%`],
      [`${h.shots} (${h.shotsOnTarget})`, L('Shots (On Target)', 'Şut (isabetli)'), `${a.shots} (${a.shotsOnTarget})`],
      [h.xG.toFixed(2), L('Expected Goals (xG)', 'Gol beklentisi (xG)'), a.xG.toFixed(2)],
      [`${h.passAccuracyPct}%`, L('Pass Accuracy', 'Pas isabeti'), `${a.passAccuracyPct}%`],
      [String(h.tacklesWon), L('Tackles Won', 'Kazanılan müdahale'), String(a.tacklesWon)],
      [String(h.saves), L('GK Saves', 'Kaleci kurtarışı'), String(a.saves)],
    ];

    const rowsHtml = rows
      .map(
        ([lv, label, rv]) => `
        <div style="display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.08);font-size:13px;">
          <span style="font-weight:700;color:#6EE7B7;font-variant-numeric:tabular-nums;">${lv}</span>
          <span style="color:#9AA4B2;font-size:12px;padding:0 12px;">${label}</span>
          <span style="font-weight:700;color:#FCD34D;text-align:right;font-variant-numeric:tabular-nums;">${rv}</span>
        </div>`
      )
      .join('');

    const penNote = snap.shootout?.winner
      ? `<div style="text-align:center;font-size:12px;color:#FCD34D;margin-top:4px;">${L('Penalties', 'Penaltılar')}: ${snap.shootout.homeScore} — ${snap.shootout.awayScore}</div>`
      : '';

    this.summaryBody.innerHTML = `
      <div style="text-align:center;font-size:11px;font-weight:700;letter-spacing:0.12em;color:#9AA4B2;margin-bottom:6px;">${L('FULL TIME', 'MAÇ SONU')} · ${cfg.format.toUpperCase()}</div>
      <div style="display:flex;justify-content:center;align-items:baseline;gap:14px;margin-bottom:4px;">
        <span style="font-size:14px;font-weight:700;">${cfg.homeShortCode}</span>
        <span style="font-size:32px;font-weight:800;color:#F4F6F8;font-variant-numeric:tabular-nums;">${snap.homeScore} — ${snap.awayScore}</span>
        <span style="font-size:14px;font-weight:700;">${cfg.awayShortCode}</span>
      </div>
      ${penNote}
      <div style="margin:14px 0 18px;">${rowsHtml}</div>
      <div style="display:flex;justify-content:center;">
        <button data-testid="touchline-rematch-btn" style="padding:10px 26px;background:#22C55E;color:#0E1013;border:none;border-radius:8px;font-weight:800;font-size:13px;letter-spacing:0.06em;cursor:pointer;">${L('REMATCH', 'RÖVANŞ')}</button>
      </div>
    `;

    const btn = this.summaryBody.querySelector<HTMLButtonElement>('[data-testid="touchline-rematch-btn"]');
    if (btn) {
      btn.addEventListener('click', () => {
        if (this.onRematch) this.onRematch();
        else this.rules.rematch();
        this.sync();
      });
    }
  }

  public dispose(): void {
    this.root.remove();
  }
}
