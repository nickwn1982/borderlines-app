import { describe, expect, it } from 'vitest';
import { newGame, applyAction } from '../src/engine/game';
import { decodeState, encodeState, splitForQR, QRAssembler } from '../src/services/sync';

describe('狀態碼同步', () => {
  it('編碼後解碼還原完整局面', () => {
    let s = newGame(4, 2026);
    s = applyAction(s, { type: 'SELL_HOUSE' });
    s.families[1].members[3].alive = false;
    s.families[2].members[0] = { loc: 'athens', alive: true, eu: true };
    const code = encodeState(s);
    const back = decodeState(code);
    expect(back.families).toEqual(s.families);
    expect(back.market).toEqual(s.market);
    expect(back.seed).toBe(s.seed);
    console.log('state code length', code.length);
  });
  it('QR 分段可重組', () => {
    const code = encodeState(newGame(4, 1));
    const parts = splitForQR(code + 'x'.repeat(1500));
    const asm = new QRAssembler();
    let out: string | null = null;
    for (const p of parts.reverse()) out = asm.push(p) ?? out;
    expect(out).toBe(code + 'x'.repeat(1500));
  });
  it('無效狀態碼拋出錯誤', () => {
    expect(() => decodeState('hello')).toThrow();
  });
});
