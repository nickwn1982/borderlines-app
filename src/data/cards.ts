// 卡牌資料（數值可依實體卡牌校正）

export interface MarketCard {
  id: string;
  people: number;
  steps: number;
  start?: boolean;
}

/** 12 張黑市卡：4 張 START + 8 張牌庫 */
export const MARKET_CARDS: MarketCard[] = [
  { id: 'm-s1', people: 1, steps: 2, start: true },
  { id: 'm-s2', people: 2, steps: 1, start: true },
  { id: 'm-s3', people: 1, steps: 3, start: true },
  { id: 'm-s4', people: 2, steps: 2, start: true },
  { id: 'm-01', people: 3, steps: 1 },
  { id: 'm-02', people: 1, steps: 4 },
  { id: 'm-03', people: 2, steps: 3 },
  { id: 'm-04', people: 3, steps: 2 },
  { id: 'm-05', people: 1, steps: 5 },
  { id: 'm-06', people: 4, steps: 1 },
  { id: 'm-07', people: 2, steps: 4 },
  { id: 'm-08', people: 3, steps: 3 }
];
export const MARKET_BY_ID: Record<string, MarketCard> = Object.fromEntries(MARKET_CARDS.map((c) => [c.id, c]));

/** 黑市板四槽價格（index 0 = 最左 $25） */
export const SLOT_PRICES = [25, 20, 15, 10] as const;

export type DeathTable = [number, number]; // [0 死上限, 1 死上限]；超過第二個值 = 全死

export interface WarCard {
  round: number;
  key: string; // 對應語系 warCards.<key>
  hidden: boolean; // R5/R6 蓋牌
  table: DeathTable;
}

export const WAR_CARDS: WarCard[] = [
  { round: 1, key: 'govArmy', hidden: false, table: [3, 9] },
  { round: 2, key: 'fsa', hidden: false, table: [3, 9] },
  { round: 3, key: 'kurds', hidden: false, table: [3, 9] },
  { round: 4, key: 'chemical', hidden: false, table: [2, 8] },
  { round: 5, key: 'isis', hidden: true, table: [1, 5] },
  { round: 6, key: 'russia', hidden: true, table: [2, 8] }
];

export type AidType = 'cash40' | 'stepsPlus1' | 'peoplePlus2' | 'campToEU' | 'newCamp';
export const AID_TYPES: AidType[] = ['cash40', 'stepsPlus1', 'peoplePlus2', 'campToEU', 'newCamp'];
/** 人道援助卡牌庫：每種 2 張，共 10 張（4 家族各抽 2 張足夠） */
export const AID_DECK: AidType[] = AID_TYPES.flatMap((t) => [t, t]);

export const HOUSE_PRICE = 25;
export const EU_BONUS = 20;
export const START_CASH = 40;
export const START_HOUSES = 5;
export const MEMBERS_PER_FAMILY = 24;
export const BASE_CITY_CAP = 3;
export const CAMP_CAP = 3;

/** 外圈：人口販運轉盤（4 等分） */
export type TraffickResult = 'safe' | 'pay5' | 'pay15' | 'pay20';
export const TRAFFICK_WHEEL: TraffickResult[] = ['safe', 'pay5', 'pay15', 'pay20'];
export const TRAFFICK_COST: Record<TraffickResult, number> = { safe: 0, pay5: 5, pay15: 15, pay20: 20 };

/** 內圈：海路轉盤（3 等分） */
export type SeaResult = 'safe' | 'return' | 'shipwreck';
export const SEA_WHEEL: SeaResult[] = ['safe', 'return', 'shipwreck'];

export const FAMILY_IDS = ['green', 'purple', 'yellow', 'red'] as const;
export type FamilyId = (typeof FAMILY_IDS)[number];
export const FAMILY_COLORS: Record<FamilyId, string> = {
  green: '#3f8f5a',
  purple: '#7a55a8',
  yellow: '#c99a17',
  red: '#c0453a'
};
