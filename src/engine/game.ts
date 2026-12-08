import {
  AID_DECK,
  AidType,
  EU_BONUS,
  FAMILY_IDS,
  HOUSE_PRICE,
  MARKET_BY_ID,
  MARKET_CARDS,
  MEMBERS_PER_FAMILY,
  SEA_WHEEL,
  SLOT_PRICES,
  START_CASH,
  START_HOUSES,
  TRAFFICK_COST,
  TRAFFICK_WHEEL,
  WAR_CARDS,
  DeathTable
} from '../data/cards';
import { BORDER_A, BORDER_B, CAMP_CITIES, EU_CITIES, NODE_BY_ID, REGION_NODE } from '../data/map';
import { capacity, legalDestinations, occupancy } from './movement';
import { Rng } from './rng';
import type { BombRoll, Family, GameState, HostLine, MoveReport, TurnState } from './types';

/** 邊界翻開後的狀態配置（可依實體版圖校正）：false = ✖ 永久封閉 */
export const BORDER_A_PATTERN = [false, false, true, true, true];
export const BORDER_B_PATTERN = [false, true, true];

export type Action =
  | { type: 'SELL_HOUSE' }
  | { type: 'BUY'; slot: number }
  | { type: 'SKIP_BUY' }
  | { type: 'FREE_MOVE' }
  | { type: 'MOVE'; from: string; to: string }
  | { type: 'USE_AID'; aid: AidType; from?: string; to?: string; city?: string }
  | { type: 'END_TURN' }
  | { type: 'CONTINUE' };

const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o));

function say(s: GameState, key: string, vars?: HostLine['vars']) {
  s.feed.push({ key, vars });
  s.feedSeq++;
  if (s.feed.length > 40) s.feed.splice(0, s.feed.length - 40);
}

function freshTurn(): TurnState {
  return { step: 'sell', cardId: null, free: false, people: 0, steps: 0, moved: 0, bonusPeople: 0, bonusSteps: 0 };
}

export function currentFamilyIndex(s: GameState): number {
  return (s.startPlayer + s.turnOrderIndex) % s.families.length;
}
export function currentFamily(s: GameState): Family {
  return s.families[currentFamilyIndex(s)];
}

export function newGame(numFamilies: number, seed = Date.now() >>> 0): GameState {
  const n = Math.max(2, Math.min(4, numFamilies));
  const rng = new Rng(seed);
  const families: Family[] = FAMILY_IDS.slice(0, n).map((id) => ({
    id,
    cash: START_CASH,
    houses: START_HOUSES,
    members: Array.from({ length: MEMBERS_PER_FAMILY }, (_, i) => ({
      loc: REGION_NODE[(i % 8) + 1],
      alive: true,
      eu: false
    })),
    aid: [],
    aidUsedRound: 0
  }));

  const startCards = rng.shuffle(MARKET_CARDS.filter((c) => c.start).map((c) => c.id));
  const deck = rng.shuffle(MARKET_CARDS.filter((c) => !c.start).map((c) => c.id));
  const borders: GameState['borders'] = {};
  rng.shuffle(BORDER_A_PATTERN).forEach((open, i) => (borders[BORDER_A[i]] = { kind: 'A', revealed: false, open }));
  rng.shuffle(BORDER_B_PATTERN).forEach((open, i) => (borders[BORDER_B[i]] = { kind: 'B', revealed: false, open }));

  const s: GameState = {
    v: 1,
    seed: rng.seed,
    round: 0,
    phase: 'action',
    families,
    startPlayer: 0,
    turnOrderIndex: 0,
    turn: freshTurn(),
    market: { slots: startCards, deck, discard: [] },
    regionDeck: rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8]),
    warZones: {},
    warRevealed: {},
    campDeck: rng.shuffle(CAMP_CITIES.slice()),
    camps: {},
    borders,
    aidDeck: rng.shuffle(AID_DECK.slice()),
    bombResults: [],
    lastMove: null,
    feed: [],
    feedSeq: 0
  };
  s.seed = rng.seed;
  say(s, 'setup', { n });
  startRound(s, 1);
  return s;
}

function withRng(s: GameState, fn: (rng: Rng) => void) {
  const rng = new Rng(s.seed);
  fn(rng);
  s.seed = rng.seed;
}

function startRound(s: GameState, r: number) {
  s.round = r;
  s.phase = 'action';
  s.startPlayer = (r - 1) % s.families.length;
  s.turnOrderIndex = 0;
  s.turn = freshTurn();
  s.lastMove = null;
  const war = WAR_CARDS[r - 1];
  say(s, 'roundStart', { r });
  withRng(s, (rng) => {
    const region = s.regionDeck.pop()!;
    s.warZones[r] = region;
    s.warRevealed[r] = !war.hidden;
    if (war.hidden) say(s, 'warHidden', { r, war: `@warCards.${war.key}.name` });
    else say(s, 'warRevealed', { r, war: `@warCards.${war.key}.name`, z: region, city: `@nodes.${REGION_NODE[region]}` });

    if (r >= 3) {
      const city = s.campDeck.pop();
      if (city) {
        s.camps[city] = (s.camps[city] ?? 0) + 1;
        say(s, 'campOpened', { city: `@nodes.${city}` });
      }
    }
    if (r === 4) {
      for (const id of BORDER_A) s.borders[id].revealed = true;
      say(s, 'bordersA', { closed: BORDER_A.filter((id) => !s.borders[id].open).length });
    }
    if (r === 6) {
      for (const id of BORDER_B) s.borders[id].revealed = true;
      say(s, 'bordersB', { closed: BORDER_B.filter((id) => !s.borders[id].open).length });
      for (const f of s.families) {
        for (let i = 0; i < 2; i++) {
          if (s.aidDeck.length === 0) s.aidDeck = rng.shuffle(AID_DECK.slice());
          f.aid.push(s.aidDeck.pop()!);
        }
      }
      say(s, 'aidDrawn');
    }
  });
  announceTurn(s);
}

function announceTurn(s: GameState) {
  say(s, 'turnStart', { fam: `@families.${currentFamily(s).id}` });
}

/** 將黑市板上被買走的槽位左側卡片右移，並於 $25 槽補新卡 */
export function shiftMarket(market: GameState['market'], boughtSlot: number, rng: Rng) {
  for (let i = boughtSlot; i > 0; i--) market.slots[i] = market.slots[i - 1];
  if (market.deck.length === 0 && market.discard.length > 0) {
    market.deck = rng.shuffle(market.discard);
    market.discard = [];
  }
  market.slots[0] = market.deck.pop() ?? null;
}

export function canFreeMove(f: Family): boolean {
  return f.cash < 10 && f.houses === 0;
}

export function deathsFor(table: DeathTable, sum: number, n: number): number {
  if (n <= 0) return 0;
  if (sum <= table[0]) return 0;
  if (sum <= table[1]) return 1;
  return n;
}

function killAt(f: Family, loc: string, count: number) {
  let k = count;
  for (const m of f.members) {
    if (k <= 0) break;
    if (m.alive && m.loc === loc) {
      m.alive = false;
      k--;
    }
  }
}

function bombZones(s: GameState, rounds: number[], rng: Rng): BombRoll[] {
  const rolls: BombRoll[] = [];
  for (const r of rounds) {
    const region = s.warZones[r];
    const loc = REGION_NODE[region];
    const table = WAR_CARDS[r - 1].table;
    for (const f of s.families) {
      const n = f.members.filter((m) => m.alive && m.loc === loc).length;
      if (n === 0) continue;
      const dice = Array.from({ length: n }, () => rng.d6());
      const sum = dice.reduce((a, b) => a + b, 0);
      const deaths = deathsFor(table, sum, n);
      killAt(f, loc, deaths);
      rolls.push({ round: r, region, family: f.id, dice, sum, deaths });
    }
  }
  return rolls;
}

function endRound(s: GameState) {
  if (s.round === 3 || s.round === 6) {
    s.phase = 'bombing';
    withRng(s, (rng) => {
      if (s.round === 6) {
        s.warRevealed[5] = true;
        s.warRevealed[6] = true;
        say(s, 'hiddenRevealed', {
          z5: s.warZones[5],
          z6: s.warZones[6],
          c5: `@nodes.${REGION_NODE[s.warZones[5]]}`,
          c6: `@nodes.${REGION_NODE[s.warZones[6]]}`
        });
      }
      const rounds = s.round === 3 ? [1, 2, 3] : [1, 2, 3, 4, 5, 6];
      s.bombResults = bombZones(s, rounds, rng);
    });
    const total = s.bombResults.reduce((a, b) => a + b.deaths, 0);
    say(s, 'bombing', { r: s.round, deaths: total });
  } else {
    startRound(s, s.round + 1);
  }
}

function resolveMove(s: GameState, f: Family, from: string, to: string, steps: number, rng: Rng): MoveReport {
  const opts = legalDestinations(s, from, steps);
  const opt = opts.get(to);
  if (!opt) throw new Error('illegal-move');
  const member = f.members.find((m) => m.alive && m.loc === from);
  if (!member) throw new Error('no-member');
  const report: MoveReport = { family: f.id, from, to, path: opt.path, sea: [], euBonus: false, died: false, finalLoc: to };

  for (let i = 0; i < opt.edges.length; i++) {
    const edge = opt.edges[i];
    const next = opt.path[i + 1];
    if (edge.kind === 'sea') {
      const result = SEA_WHEEL[rng.int(SEA_WHEEL.length)];
      report.sea.push({ edge: edge.id, result });
      if (result === 'return') {
        member.loc = from;
        report.finalLoc = from;
        return report;
      }
      if (result === 'shipwreck') {
        member.loc = next;
        member.alive = false;
        report.died = true;
        report.finalLoc = next;
        return report;
      }
    }
    if (NODE_BY_ID[next].kind === 'eu' && !member.eu) {
      member.eu = true;
      f.cash += EU_BONUS;
      report.euBonus = true;
    }
  }
  member.loc = to;
  const node = NODE_BY_ID[to];
  if (node.kind === 'transit') {
    const occ = occupancy(s, to);
    const cap = capacity(s, to);
    if (occ === 3 || occ === cap) {
      const result = TRAFFICK_WHEEL[rng.int(TRAFFICK_WHEEL.length)];
      const cost = TRAFFICK_COST[result];
      let paid = false;
      if (cost > 0) {
        if (f.cash >= cost) {
          f.cash -= cost;
          paid = true;
        } else {
          member.alive = false;
          report.died = true;
        }
      }
      report.traffick = { result, paid };
    }
  }
  return report;
}

export class RuleError extends Error {}

export function applyAction(prev: GameState, action: Action): GameState {
  const s = clone(prev);
  const f = currentFamily(s);
  const t = s.turn;

  if (action.type === 'CONTINUE') {
    if (s.phase !== 'bombing') throw new RuleError('not-bombing');
    if (s.round === 3) {
      withRng(s, (rng) => (s.regionDeck = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8])));
      say(s, 'regionReshuffle');
      startRound(s, 4);
    } else {
      s.phase = 'scoring';
      say(s, 'scoring');
    }
    return s;
  }
  if (s.phase !== 'action') throw new RuleError('not-action-phase');

  switch (action.type) {
    case 'SELL_HOUSE': {
      if (t.step !== 'sell') throw new RuleError('sell-locked');
      if (f.houses <= 0) throw new RuleError('no-house');
      f.houses--;
      f.cash += HOUSE_PRICE;
      say(s, 'soldHouse', { fam: `@families.${f.id}`, cash: f.cash });
      break;
    }
    case 'BUY': {
      if (t.step === 'move') throw new RuleError('buy-done');
      const cardId = s.market.slots[action.slot];
      if (!cardId) throw new RuleError('empty-slot');
      const price = SLOT_PRICES[action.slot];
      if (f.cash < price) throw new RuleError('no-cash');
      f.cash -= price;
      const card = MARKET_BY_ID[cardId];
      withRng(s, (rng) => shiftMarket(s.market, action.slot, rng));
      t.cardId = cardId;
      t.step = 'move';
      t.people = card.people + t.bonusPeople;
      t.steps = card.steps + t.bonusSteps;
      say(s, 'bought', { fam: `@families.${f.id}`, price, p: t.people, st: t.steps });
      break;
    }
    case 'SKIP_BUY': {
      if (t.step === 'move') throw new RuleError('buy-done');
      t.step = 'move';
      t.people = 0;
      say(s, 'skipBuy', { fam: `@families.${f.id}` });
      break;
    }
    case 'FREE_MOVE': {
      if (t.step === 'move') throw new RuleError('buy-done');
      if (!canFreeMove(f)) throw new RuleError('not-eligible');
      t.step = 'move';
      t.free = true;
      t.people = 2;
      t.steps = 1;
      say(s, 'freeMove', { fam: `@families.${f.id}` });
      break;
    }
    case 'MOVE': {
      if (t.step !== 'move') throw new RuleError('not-move-step');
      if (t.moved >= t.people) throw new RuleError('no-moves-left');
      withRng(s, (rng) => {
        const rep = resolveMove(s, f, action.from, action.to, t.steps, rng);
        s.lastMove = rep;
        t.moved++;
        for (const sea of rep.sea) say(s, `sea_${sea.result}`, { fam: `@families.${f.id}` });
        if (rep.traffick) {
          const k = rep.traffick.result === 'safe' ? 'traffick_safe' : rep.traffick.paid ? 'traffick_paid' : 'traffick_dead';
          say(s, k, { fam: `@families.${f.id}`, cost: TRAFFICK_COST[rep.traffick.result], city: `@nodes.${rep.to}` });
        }
        if (rep.euBonus) say(s, 'euBonus', { fam: `@families.${f.id}` });
        if (!rep.died && rep.sea.every((x) => x.result === 'safe') && !rep.traffick)
          say(s, 'moved', { fam: `@families.${f.id}`, city: `@nodes.${rep.finalLoc}` });
      });
      break;
    }
    case 'USE_AID': {
      if (f.aidUsedRound === s.round) throw new RuleError('aid-used');
      const idx = f.aid.indexOf(action.aid);
      if (idx < 0) throw new RuleError('no-aid');
      switch (action.aid) {
        case 'cash40':
          f.cash += 40;
          break;
        case 'stepsPlus1':
          t.bonusSteps = t.bonusSteps + 1;
          if (t.cardId) t.steps += 1;
          break;
        case 'peoplePlus2':
          t.bonusPeople = t.bonusPeople + 2;
          if (t.cardId) t.people += 2;
          break;
        case 'campToEU': {
          const from = action.from!;
          const to = action.to!;
          if (!(s.camps[from] > 0)) throw new RuleError('not-camp');
          if (!EU_CITIES.includes(to)) throw new RuleError('not-eu');
          const m = f.members.find((x) => x.alive && x.loc === from);
          if (!m) throw new RuleError('no-member');
          m.loc = to;
          m.eu = true; // 直達歐盟，但不領 $20
          break;
        }
        case 'newCamp': {
          const city = action.city!;
          if (NODE_BY_ID[city]?.kind !== 'transit') throw new RuleError('not-city');
          s.camps[city] = (s.camps[city] ?? 0) + 1;
          break;
        }
      }
      f.aid.splice(idx, 1);
      f.aidUsedRound = s.round;
      say(s, 'aidUsed', { fam: `@families.${f.id}`, aid: `@aidCards.${action.aid}.name` });
      break;
    }
    case 'END_TURN': {
      if (t.cardId) s.market.discard.push(t.cardId);
      s.turn = freshTurn();
      s.lastMove = null;
      if (s.turnOrderIndex + 1 >= s.families.length) {
        endRound(s);
      } else {
        s.turnOrderIndex++;
        announceTurn(s);
      }
      break;
    }
  }
  return s;
}

export interface ScoreRow {
  family: Family['id'];
  alive: number;
  inEU: number;
  houses: number;
  dead: number;
  cash: number;
  total: number;
}

export function computeScores(s: GameState): ScoreRow[] {
  return s.families
    .map((f) => {
      const alive = f.members.filter((m) => m.alive).length;
      const inEU = f.members.filter((m) => m.alive && NODE_BY_ID[m.loc].kind === 'eu').length;
      const dead = f.members.length - alive;
      return { family: f.id, alive, inEU, houses: f.houses, dead, cash: f.cash, total: alive + inEU + f.houses - dead };
    })
    .sort((a, b) => b.total - a.total || b.cash - a.cash);
}

/** 目前家族在某節點的存活人數 */
export function membersAt(f: Family, loc: string): number {
  return f.members.filter((m) => m.alive && m.loc === loc).length;
}
