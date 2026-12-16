import { afterEach, describe, expect, it, vi } from 'vitest';

async function loadWith(search: string, babaLang: string | null) {
  vi.resetModules();
  vi.stubGlobal('window', {
    location: { search },
    localStorage: { getItem: (k: string) => (k === 'baba_lang' ? babaLang : null) },
  });
  return import('../src/i18n');
}

describe('BABA. localisation (TR / EN)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('stays English outside a browser so engine strings asserted by other suites are unchanged', async () => {
    vi.resetModules();
    const i18n = await import('../src/i18n');
    expect(i18n.LANG).toBe('en');
    expect(i18n.matchText('GOAL! VEGA')).toBe('GOAL! VEGA');
  });

  it('follows the BABA. shell language and defaults to Turkish', async () => {
    expect((await loadWith('', null)).LANG).toBe('tr');
    expect((await loadWith('', 'en')).LANG).toBe('en');
    expect((await loadWith('?lang=en', 'tr')).LANG).toBe('en');
  });

  it('translates match banners, set pieces and half labels for display', async () => {
    const { matchText, word, modeText, upper } = await loadWith('', 'tr');
    expect(matchText('KICKOFF')).toBe('BAŞLAMA VURUŞU');
    expect(matchText('GOAL! İLKER')).toBe('GOL! İLKER');
    expect(matchText('CORNER KICK · SOL')).toBe('KORNER · SOL');
    expect(matchText('2ND HALF')).toBe('2. YARI');
    expect(matchText('SOL vs ATV')).toBe('SOL - ATV');
    expect(word('SHOOT')).toBe('ŞUT');
    expect(word('WorldClass')).toBe('Dünya yıldızı');
    expect(modeText('penalty_shootout', 'Penalty Shootout', '')[0]).toBe('Penaltı Atışları');
    expect(upper('istanbul')).toBe('İSTANBUL');
  });

  it('has a Turkish title and subtitle for every game mode in the catalog', async () => {
    const { modeText } = await loadWith('', 'tr');
    const { GAME_MODE_CATALOG } = await import('../src/modes/GameModeTypes');
    for (const m of GAME_MODE_CATALOG) {
      const [title, sub] = modeText(m.id, m.title, m.subtitle);
      expect(title, m.id).not.toBe(m.title);
      expect(sub, m.id).not.toBe(m.subtitle);
    }
  });
});
