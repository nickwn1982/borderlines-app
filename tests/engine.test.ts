import { describe, expect, it } from 'vitest';
import { applyAction, computeScores, currentFamily, deathsFor, newGame, shiftMarket } from '../src/engine/game';
import { legalDestinations, capacity } from '../src/engine/movement';
import { Rng } from '../src/engine/rng';
import { REGION_NODE, BORDER_A, BORDER_B } from '../src/data/map';
import { WAR_CARDS } from '../src/data/cards';
import type { GameState } from '../src/engine/types';

const endAllTurns = (s: GameState) => {
  let st = s;
  const r = st.round;
  while (st.round === r && st.phase === 'action') st = applyAction(st, { type: 'END_TURN' });
  return st;
};

describe('開局設置', () => {
  it('每家族 24 人、8 區各 3 人、$40、5 棟房子', () => {
    const s = newGame(4, 123);
    expect(s.families).toHaveLength(4);
    for (const f of s.families) {
      expect(f.members).toHaveLength(24);
      expect(f.cash).toBe(40);
      expect(f.houses).toBe(5);
      for (let r = 1; r <= 8; r++) expect(f.members.filter((m) => m.loc === REGION_NODE[r])).toHaveLength(3);
    }
  });
  it('黑市板 4 張 START、牌庫 8 張；5 A + 3 B 邊界皆蓋牌', () => {
    const s = newGame(2, 7);
    expect(s.market.slots.every((id) => id!.startsWith('m-s'))).toBe(true);
    expect(s.market.deck).toHaveLength(8);
    expect(BORDER_A.every((id) => !s.borders[id].revealed)).toBe(true);
    expect(BORDER_B.every((id) => !s.borders[id].revealed)).toBe(true);
  });
  it('人數限制在 2–4 家族', () => {
    expect(newGame(1, 1).families).toHaveLength(2);
    expect(newGame(9, 1).families).toHaveLength(4);
  });
});

describe('黑市卡', () => {
  it('買走後左側卡片右移，新卡補進 $25 槽', () => {
    const m = { slots: ['a', 'b', 'c', 'd'], deck: ['x', 'y'], discard: [] as string[] };
    shiftMarket(m, 2, new Rng(1));
    expect(m.slots).toEqual(['y', 'a', 'b', 'd']);
  });
  it('牌庫耗盡時棄牌重洗', () => {
    const m = { slots: ['a', 'b', 'c', 'd'], deck: [] as string[], discard: ['p', 'q'] };
    shiftMarket(m, 3, new Rng(1));
    expect(m.slots.slice(1)).toEqual(['a', 'b', 'c']);
    expect(['p', 'q']).toContain(m.slots[0]);
    expect(m.discard).toHaveLength(0);
    expect(m.deck).toHaveLength(1);
  });
  it('賣房子在買卡後鎖定；資金不足不能買', () => {
    let s = newGame(2, 5);
    s = applyAction(s, { type: 'SELL_HOUSE' });
    expect(currentFamily(s).cash).toBe(65);
    s = applyAction(s, { type: 'BUY', slot: 0 });
    expect(currentFamily(s).cash).toBe(40);
    expect(() => applyAction(s, { type: 'SELL_HOUSE' })).toThrow();
    const s2 = newGame(2, 5);
    s2.families[0].cash = 5;
    expect(() => applyAction(s2, { type: 'BUY', slot: 3 })).toThrow();
  });
  it('資金 < $10 且無房子時可免費移動 2 人各 1 步', () => {
    const s = newGame(2, 5);
    s.families[0].cash = 0;
    s.families[0].houses = 0;
    const s2 = applyAction(s, { type: 'FREE_MOVE' });
    expect(s2.turn).toMatchObject({ people: 2, steps: 1, step: 'move' });
    expect(() => applyAction(newGame(2, 5), { type: 'FREE_MOVE' })).toThrow();
  });
});

describe('回合事件', () => {
  it('R1–R4 翻開戰區、R5/R6 蓋牌；R3 起加開難民營；R4 翻 A、R6 翻 B', () => {
    let s = newGame(2, 42);
    expect(s.warRevealed[1]).toBe(true);
    s = endAllTurns(s); // R2
    s = endAllTurns(s); // R3
    expect(Object.values(s.camps).reduce((a, b) => a + b, 0)).toBe(1);
    s = endAllTurns(s); // bombing R3
    expect(s.phase).toBe('bombing');
    s = applyAction(s, { type: 'CONTINUE' }); // R4
    expect(s.round).toBe(4);
    expect(BORDER_A.every((id) => s.borders[id].revealed)).toBe(true);
    expect(BORDER_B.some((id) => s.borders[id].revealed)).toBe(false);
    s = endAllTurns(s); // R5
    expect(s.warRevealed[5]).toBe(false);
    s = endAllTurns(s); // R6
    expect(s.warRevealed[6]).toBe(false);
    expect(BORDER_B.every((id) => s.borders[id].revealed)).toBe(true);
    expect(s.families.every((f) => f.aid.length === 2)).toBe(true);
    s = endAllTurns(s); // R6 bombing
    expect(s.warRevealed[5] && s.warRevealed[6]).toBe(true);
    expect(s.bombResults.some((b) => b.round === 1)).toBe(true);
    s = applyAction(s, { type: 'CONTINUE' });
    expect(s.phase).toBe('scoring');
  });
  it('R3 結束後區域卡重洗（R4–R6 從 8 張重新抽）', () => {
    let s = newGame(2, 99);
    s = endAllTurns(endAllTurns(endAllTurns(s)));
    s = applyAction(s, { type: 'CONTINUE' });
    expect(s.regionDeck).toHaveLength(7);
  });
  it('起始玩家每回合輪換', () => {
    let s = newGame(3, 11);
    expect(s.startPlayer).toBe(0);
    s = endAllTurns(s);
    expect(s.startPlayer).toBe(1);
  });
});

describe('轟炸死亡門檻', () => {
  it('R1–R3：1–3 0 死、4–9 1 死、10+ 全死', () => {
    const t = WAR_CARDS[0].table;
    expect([3, 4, 9, 10].map((x) => deathsFor(t, x, 3))).toEqual([0, 1, 1, 3]);
  });
  it('R4、R6：1–2 0 死、3–8 1 死、9+ 全死', () => {
    for (const t of [WAR_CARDS[3].table, WAR_CARDS[5].table])
      expect([2, 3, 8, 9].map((x) => deathsFor(t, x, 3))).toEqual([0, 1, 1, 3]);
  });
  it('R5 ISIS：1 0 死、2–5 1 死、6+ 全死', () => {
    const t = WAR_CARDS[4].table;
    expect([1, 2, 5, 6].map((x) => deathsFor(t, x, 3))).toEqual([0, 1, 1, 3]);
  });
});

describe('移動與歐盟獎勵', () => {
  it('陸路步數須走滿；境外滿員可經過不可停留', () => {
    const s = newGame(2, 1);
    const d = legalDestinations(s, 'aleppo', 2);
    expect(d.has('gaziantep')).toBe(false); // 1 步，非港口，不得提前停
    expect(d.has('sanliurfa')).toBe(true);
    // 把 Gaziantep 填滿，仍可經過到 Adana
    for (let i = 0; i < 3; i++) s.families[1].members[i].loc = 'gaziantep';
    expect(capacity(s, 'gaziantep')).toBe(3);
    expect(legalDestinations(s, 'aleppo', 1).has('gaziantep')).toBe(false);
    expect(legalDestinations(s, 'aleppo', 2).has('adana')).toBe(true);
  });
  it('首次抵達歐盟 +$20，歐盟內部移動不重複領取', () => {
    let s = newGame(2, 3);
    const f = s.families[0];
    f.members[0].loc = 'izmir';
    s.seed = 0;
    // 找一個讓海路安全的種子
    let found: GameState | null = null;
    for (let seed = 1; seed < 500 && !found; seed++) {
      const t = JSON.parse(JSON.stringify(s)) as GameState;
      t.seed = seed;
      t.turn = { ...t.turn, step: 'move', people: 2, steps: 1, cardId: 'm-s2' };
      const r = applyAction(t, { type: 'MOVE', from: 'izmir', to: 'lesvos' });
      if (r.lastMove!.sea[0].result === 'safe') found = r;
    }
    expect(found).not.toBeNull();
    s = found!;
    expect(s.families[0].cash).toBe(60);
    s.turn.steps = 1;
    s = applyAction(s, { type: 'MOVE', from: 'lesvos', to: 'athens' });
    expect(s.families[0].cash).toBe(60);
  });
  it('封閉邊界不可通行', () => {
    const s = newGame(2, 3);
    s.borders.A1 = { kind: 'A', revealed: true, open: false };
    expect(legalDestinations(s, 'aleppo', 1).has('gaziantep')).toBe(false);
  });
});

describe('最終計分', () => {
  it('活著 +1、歐盟 +1、房子 +1、死亡 -1，同分比現金', () => {
    const s = newGame(2, 3);
    const [a, b] = s.families;
    a.members.forEach((m, i) => {
      if (i < 4) m.alive = false;
      else if (i < 10) m.loc = 'athens';
    });
    a.houses = 2;
    // a: alive 20, EU 6, houses 2, dead 4 → 24
    b.members.forEach((m, i) => (m.alive = i >= 5));
    b.houses = 5;
    b.cash = 999;
    // b: alive 19, EU 0, houses 5, dead 5 → 19
    const sc = computeScores(s);
    expect(sc[0]).toMatchObject({ family: 'green', total: 24 });
    expect(sc[1]).toMatchObject({ family: 'purple', total: 19 });
    b.houses = 10; // 24 同分，比現金
    expect(computeScores(s)[0].family).toBe('purple');
  });
});
