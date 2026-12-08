import type { AidType, FamilyId, SeaResult, TraffickResult } from '../data/cards';

export interface Member {
  loc: string; // 節點 id；死亡者保留最後位置
  alive: boolean;
  /** 已領過歐盟 $20 */
  eu: boolean;
}

export interface Family {
  id: FamilyId;
  cash: number;
  houses: number;
  members: Member[];
  aid: AidType[];
  aidUsedRound: number; // 使用援助卡的回合（每回合限 1 張）
}

export type Phase = 'action' | 'bombing' | 'scoring' | 'ended';
export type TurnStep = 'sell' | 'buy' | 'move';

export interface TurnState {
  step: TurnStep;
  cardId: string | null;
  free: boolean; // 免費移動 2 人各 1 步
  people: number; // 本回合可移動人數
  steps: number; // 每人步數
  moved: number; // 已移動人數
  bonusPeople: number; // 援助卡加成
  bonusSteps: number;
}

export interface BorderState {
  kind: 'A' | 'B';
  revealed: boolean;
  open: boolean;
}

export interface HostLine {
  key: string;
  vars?: Record<string, string | number>;
}

export interface MoveReport {
  family: FamilyId;
  from: string;
  to: string;
  path: string[];
  sea: { edge: string; result: SeaResult }[];
  traffick?: { result: TraffickResult; paid: boolean };
  euBonus: boolean;
  died: boolean;
  finalLoc: string;
}

export interface BombRoll {
  round: number;
  region: number;
  family: FamilyId;
  dice: number[];
  sum: number;
  deaths: number;
}

export interface GameState {
  v: 1;
  seed: number;
  round: number; // 1–6
  phase: Phase;
  families: Family[];
  startPlayer: number;
  turnOrderIndex: number; // 0..n-1，從 startPlayer 起算
  turn: TurnState;
  market: { slots: (string | null)[]; deck: string[]; discard: string[] };
  regionDeck: number[];
  warZones: Record<number, number>; // 回合 → 區域編號
  warRevealed: Record<number, boolean>;
  campDeck: string[];
  camps: Record<string, number>;
  borders: Record<string, BorderState>;
  aidDeck: AidType[];
  bombResults: BombRoll[];
  lastMove: MoveReport | null;
  feed: HostLine[]; // 主持人播報佇列（UI 依序播報）
  feedSeq: number; // 累計播報序號
}
