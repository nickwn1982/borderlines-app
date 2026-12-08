// 離線雙機同步：壓縮狀態碼（lz-string + 精簡成員編碼）、QR Code 分段、檔案與區網中繼
import LZString from 'lz-string';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { NODES } from '../data/map';
import type { GameState, Member } from '../engine/types';

const PREFIX = 'BL1:';
const NODE_IDX: Record<string, number> = Object.fromEntries(NODES.map((n, i) => [n.id, i]));
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

// 每位成員 2 字元：節點索引 + 旗標（存活 / 已領歐盟獎勵）
function encodeMembers(ms: Member[]): string {
  return ms.map((m) => B64[NODE_IDX[m.loc]] + B64[(m.alive ? 1 : 0) | (m.eu ? 2 : 0)]).join('');
}
function decodeMembers(s: string): Member[] {
  const out: Member[] = [];
  for (let i = 0; i < s.length; i += 2) {
    const f = B64.indexOf(s[i + 1]);
    out.push({ loc: NODES[B64.indexOf(s[i])].id, alive: !!(f & 1), eu: !!(f & 2) });
  }
  return out;
}

export function encodeState(s: GameState): string {
  const compact = {
    ...s,
    feed: s.feed.slice(-3),
    families: s.families.map(({ members, ...rest }) => ({ ...rest, m: encodeMembers(members) }))
  };
  return PREFIX + LZString.compressToEncodedURIComponent(JSON.stringify(compact));
}

export function decodeState(code: string): GameState {
  const trimmed = code.trim().replace(/\s+/g, '');
  if (!trimmed.startsWith(PREFIX)) throw new Error('bad-prefix');
  const json = LZString.decompressFromEncodedURIComponent(trimmed.slice(PREFIX.length));
  if (!json) throw new Error('bad-code');
  const o = JSON.parse(json);
  if (o.v !== 1 || !Array.isArray(o.families)) throw new Error('bad-version');
  o.families = o.families.map(({ m, ...rest }: any) => ({ ...rest, members: decodeMembers(m) }));
  return o as GameState;
}

// ---------- QR 分段 ----------
const QR_CHUNK = 1400;
export function splitForQR(code: string): string[] {
  if (code.length <= QR_CHUNK) return [code];
  const n = Math.ceil(code.length / QR_CHUNK);
  return Array.from({ length: n }, (_, i) => `BLP|${i + 1}|${n}|${code.slice(i * QR_CHUNK, (i + 1) * QR_CHUNK)}`);
}

/** 收集分段 QR；回傳完整狀態碼或 null（尚未收齊） */
export class QRAssembler {
  parts: string[] = [];
  total = 0;
  push(text: string): string | null {
    if (text.startsWith(PREFIX)) return text;
    const m = /^BLP\|(\d+)\|(\d+)\|(.*)$/s.exec(text);
    if (!m) return null;
    const i = +m[1];
    this.total = +m[2];
    this.parts[i - 1] = m[3];
    const got = this.parts.filter(Boolean).length;
    return got === this.total ? this.parts.join('') : null;
  }
  progress() {
    return { got: this.parts.filter(Boolean).length, total: this.total };
  }
}

export async function qrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, { errorCorrectionLevel: 'L', margin: 2, width: 480 });
}

/** 從影像資料解碼 QR（優先使用原生 BarcodeDetector，否則 jsQR） */
export async function decodeQRFromImageData(img: ImageData): Promise<string | null> {
  const BD = (window as any).BarcodeDetector;
  if (BD) {
    try {
      const det = new BD({ formats: ['qr_code'] });
      const res = await det.detect(img);
      if (res?.[0]?.rawValue) return res[0].rawValue;
    } catch {
      /* 退回 jsQR */
    }
  }
  const r = jsQR(img.data, img.width, img.height);
  return r?.data ?? null;
}

export async function decodeQRFromFile(file: File): Promise<string | null> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const g = c.getContext('2d')!;
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return decodeQRFromImageData(g.getImageData(0, 0, c.width, c.height));
}

// ---------- 區域網路（進階選配） ----------
export type LanStatus = 'idle' | 'connecting' | 'open' | 'closed' | 'error';

/**
 * 同一 Wi-Fi／熱點下的 WebSocket 中繼介面。
 * 中繼伺服器只需轉發文字訊息給所有連線（可在筆電執行 `node tools/relay.mjs`）。
 * 訊息格式：{ t: 'state', code: string, from: string }
 */
export class LanTransport {
  ws: WebSocket | null = null;
  status: LanStatus = 'idle';
  readonly id = Math.random().toString(36).slice(2, 8);
  constructor(private onState: (code: string) => void, private onStatus: (s: LanStatus) => void) {}

  connect(url: string) {
    this.disconnect();
    this.set('connecting');
    try {
      const ws = new WebSocket(url);
      this.ws = ws;
      ws.onopen = () => this.set('open');
      ws.onclose = () => this.set('closed');
      ws.onerror = () => this.set('error');
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.t === 'state' && msg.from !== this.id && typeof msg.code === 'string') this.onState(msg.code);
        } catch {
          /* 忽略非本協定訊息 */
        }
      };
    } catch {
      this.set('error');
    }
  }
  send(code: string) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ t: 'state', code, from: this.id }));
  }
  disconnect() {
    this.ws?.close();
    this.ws = null;
    this.set('idle');
  }
  private set(s: LanStatus) {
    this.status = s;
    this.onStatus(s);
  }
}
