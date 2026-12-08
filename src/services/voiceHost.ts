// 自動主持人語音：靜態音檔優先 → 瀏覽器 TTS 備援；Web Audio 合成提示音
import { localeMeta, getLocale } from '../locales/i18n';

export type Rate = 0.9 | 1 | 1.15;

interface VoiceSettings {
  muted: boolean;
  rate: Rate;
}

const KEY = 'borderlines.voice';
let settings: VoiceSettings = (() => {
  try {
    return { muted: false, rate: 1, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { muted: false, rate: 1 };
  }
})();

let lastSpoken: { text: string; scriptKey?: string } | null = null;
const queue: { text: string; scriptKey?: string }[] = [];
let playing = false;
let currentAudio: HTMLAudioElement | null = null;
const audioExists = new Map<string, boolean>();

export function getVoiceSettings() {
  return settings;
}
export function setVoiceSettings(patch: Partial<VoiceSettings>) {
  settings = { ...settings, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
  if (settings.muted) stopAll();
}

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  if (typeof speechSynthesis === 'undefined') return undefined;
  const voices = speechSynthesis.getVoices();
  const l = lang.toLowerCase();
  return (
    voices.find((v) => v.lang.toLowerCase() === l && v.localService) ||
    voices.find((v) => v.lang.toLowerCase() === l) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(l.split('-')[0]))
  );
}

async function hasAudio(url: string): Promise<boolean> {
  if (audioExists.has(url)) return audioExists.get(url)!;
  let ok = false;
  try {
    const res = await fetch(url, { method: 'GET' });
    ok = res.ok && (res.headers.get('content-type') || '').includes('audio');
  } catch {
    ok = false;
  }
  audioExists.set(url, ok);
  return ok;
}

function speakTTS(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof speechSynthesis === 'undefined') return resolve();
    const u = new SpeechSynthesisUtterance(text);
    const lang = localeMeta().ttsLang;
    u.lang = lang;
    const v = pickVoice(lang);
    if (v) u.voice = v;
    u.rate = settings.rate;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
    // 部分 iOS 版本不觸發 onend，保險逾時
    setTimeout(resolve, Math.max(4000, text.length * 220));
  });
}

async function playOne(item: { text: string; scriptKey?: string }) {
  if (settings.muted) return;
  if (item.scriptKey) {
    const url = `${import.meta.env.BASE_URL}audio/${getLocale()}/${item.scriptKey}.mp3`;
    if (await hasAudio(url)) {
      await new Promise<void>((resolve) => {
        const a = new Audio(url);
        currentAudio = a;
        a.playbackRate = settings.rate;
        a.onended = () => resolve();
        a.onerror = () => resolve();
        a.play().catch(() => resolve());
      });
      currentAudio = null;
      return;
    }
  }
  await speakTTS(item.text);
}

async function pump() {
  if (playing) return;
  playing = true;
  while (queue.length) {
    const item = queue.shift()!;
    lastSpoken = item;
    await playOne(item);
  }
  playing = false;
}

/** 加入播報佇列（scriptKey 用於尋找 public/audio/<lang>/<scriptKey>.mp3） */
export function speak(text: string, scriptKey?: string) {
  lastSpoken = { text, scriptKey };
  if (settings.muted) return;
  queue.push({ text, scriptKey });
  void pump();
}

/** 立即播報（清空佇列） */
export function speakNow(text: string, scriptKey?: string) {
  stopAll();
  speak(text, scriptKey);
}

export function replay() {
  if (lastSpoken) speakNow(lastSpoken.text, lastSpoken.scriptKey);
}

export function stopAll() {
  queue.length = 0;
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  playing = false;
}

/** iOS 需在使用者手勢內先喚醒語音與音效 */
export function unlockAudio() {
  getCtx();
  if (typeof speechSynthesis !== 'undefined') {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  }
}

// ---------- Web Audio 合成音效 ----------
let ctx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', when = 0, gain = 0.12) {
  const c = getCtx();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t0 = c.currentTime + when;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export type Sfx = 'tap' | 'good' | 'bad' | 'dice' | 'spin' | 'round';
export function sfx(kind: Sfx) {
  if (settings.muted) return;
  switch (kind) {
    case 'tap':
      return tone(660, 0.06, 'triangle');
    case 'good':
      tone(523, 0.12, 'sine');
      return tone(784, 0.18, 'sine', 0.1);
    case 'bad':
      tone(220, 0.25, 'sawtooth', 0, 0.08);
      return tone(165, 0.35, 'sawtooth', 0.15, 0.08);
    case 'dice':
      for (let i = 0; i < 6; i++) tone(300 + Math.random() * 400, 0.04, 'square', i * 0.05, 0.05);
      return;
    case 'spin':
      for (let i = 0; i < 12; i++) tone(900, 0.03, 'square', i * (0.04 + i * 0.012), 0.04);
      return;
    case 'round':
      tone(392, 0.15);
      tone(523, 0.15, 'sine', 0.15);
      return tone(659, 0.25, 'sine', 0.3);
  }
}
