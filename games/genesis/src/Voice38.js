// GENESIS · Aşama 38 — İsteğe bağlı ses: seslendirme (TTS) ve bas-konuş mikrofon
// Varsayılan: ikisi de KAPALI. Yazılı deneyim sessiz de eksiksizdir. Dış model ve API anahtarı yoktur.
// Seslendirme tarayıcının kendi konuşma sentezini kullanır. Mikrofon tarayıcının ses tanımasını kullanır;
// Chrome bu tanıma için sesi Google sunucularına gönderebilir, bu yüzden yalnız kullanıcı açıkça açarsa çalışır.

export const VOICE_KEY = 'genesis.voice38';
export const PROFILES = [{ pitch: 0.8, rate: 0.98 }, { pitch: 1.2, rate: 1.07 }];   // GEN-01 alçak ve düzenli, Ulaş canlı
export const MIC_NOTE = 'Mikrofon varsayılan olarak kapalı. Açarsan yalnız “Bas-konuş” düğmesine bastığında bir cümle dinlenir. Chrome gibi tarayıcılar ses tanıma için sesini kendi sunucularına (Google) gönderebilir; GENESIS bu sesi saklamaz ve başka bir yere göndermez.';
export const MODEL_NOTE = 'Dış yapay zekâ modeli kullanılmıyor; konuşmalar tarayıcıda, kurallarla anlaşılıyor. İleride ayrıca istenirse anahtar tarayıcıya gömülmeden, bir sunucu üzerinden eklenebilir.';

export function loadSettings(storage) {
  const d = { tts: false, mic: false, volume: 1 };
  try { const o = JSON.parse(storage?.getItem(VOICE_KEY) || 'null'); if (o) { d.tts = o.tts === true; d.mic = o.mic === true; if (Number.isFinite(o.volume)) d.volume = Math.min(1, Math.max(0, o.volume)); } } catch { /* bozuk */ }
  return d;
}
/** Seslendirilecek metni sadeleştirir: parantezli “Anladığım” notu, simgeler ve uzun sayılar okunmaz. */
export function speakable(text) {
  return String(text).replace(/^\(Anladığım: “[^”]*”\)\s*/, '').replace(/N·s/g, 'Newton saniye').replace(/[✓✕○⚡“”]/g, '').replace(/·/g, ',').replace(/\s+/g, ' ').trim().slice(0, 240);
}

export class Voice {
  constructor({ storage, synth = globalThis.speechSynthesis, Utter = globalThis.SpeechSynthesisUtterance, Recog = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition } = {}) {
    this.storage = storage; this.synth = synth; this.Utter = Utter; this.Recog = Recog; this.s = loadSettings(storage);
    this.level = [0, 0]; this.speakingWho = null; this.queue = 0; this.listening = false; this.lastError = '';
  }
  save() { try { this.storage?.setItem(VOICE_KEY, JSON.stringify(this.s)); } catch { /* kota */ } }
  canSpeak() { return !!(this.synth && this.Utter); }
  canListen() { return !!this.Recog; }
  set(key, val) { this.s[key] = val; if (key === 'tts' && !val) this.stop(); this.save(); }
  voiceTr() { try { return (this.synth.getVoices() || []).find((v) => /^tr/i.test(v.lang)) || null; } catch { return null; } }
  /** Karakter cümlesini seslendirir; kapalıysa hiçbir şey yapmaz. Kuyruk 3'ü aşarsa eskileri atlar. */
  speak(who, text) {
    if (!this.s.tts || !this.canSpeak()) return false;
    const t = speakable(text); if (!t) return false;
    if (this.queue >= 3) { try { this.synth.cancel(); } catch { /* yok */ } this.queue = 0; }
    const u = new this.Utter(t), p = PROFILES[who] || PROFILES[0];
    u.lang = 'tr-TR'; u.pitch = p.pitch; u.rate = p.rate; u.volume = this.s.volume; const v = this.voiceTr(); if (v) u.voice = v;
    u.onstart = () => { this.speakingWho = who; this.level[who] = 0.6; };
    u.onboundary = () => { this.level[who] = 1; };                       // sözcük sınırında ağız/ışık açılır
    u.onend = u.onerror = () => { this.queue = Math.max(0, this.queue - 1); if (this.speakingWho === who) this.speakingWho = null; this.level[who] = 0; };
    this.queue++; try { this.synth.speak(u); } catch (e) { this.lastError = String(e?.message || e); this.queue--; return false; }
    return true;
  }
  stop() { try { this.synth?.cancel(); } catch { /* yok */ } this.queue = 0; this.speakingWho = null; this.level = [0, 0]; }
  /** Dudak senkronu değeri: sözcük sınırında 1, sonra hızla söner (her karede çağrılır). */
  tick(dt) { for (const w of [0, 1]) this.level[w] = this.speakingWho === w ? Math.max(0.15, this.level[w] - dt * 4) : Math.max(0, this.level[w] - dt * 6); return this.level; }
  /** Bas-konuş: tek cümle dinler, metni onText'e verir. Mikrofon ayarı kapalıysa hiç başlamaz. */
  listen(onText, onState = () => {}) {
    if (!this.s.mic) { onState('kapalı'); return false; }
    if (!this.canListen()) { onState('desteklenmiyor'); return false; }
    try {
      const r = new this.Recog(); r.lang = 'tr-TR'; r.interimResults = false; r.maxAlternatives = 1;
      r.onresult = (e) => { const txt = e.results?.[0]?.[0]?.transcript || ''; if (txt) onText(txt); };
      r.onerror = (e) => { this.lastError = e.error || 'hata'; onState(e.error === 'not-allowed' ? 'izin yok' : 'hata'); };
      r.onend = () => { this.listening = false; onState('bitti'); };
      this.listening = true; onState('dinliyor'); r.start(); this.rec = r; return true;
    } catch (e) { this.listening = false; this.lastError = String(e?.message || e); onState('izin yok'); return false; }
  }
}
