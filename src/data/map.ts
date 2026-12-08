// 地圖節點與路線資料（示意版，座標為 SVG viewBox 1000x720）
// ⚠ 路線為依說明書文字整理的近似配置，若與實體桌遊板不同，只需修改本檔，不影響引擎邏輯。

export type NodeKind = 'syria' | 'transit' | 'eu';

export interface MapNode {
  id: string;
  kind: NodeKind;
  x: number;
  y: number;
  /** 敘利亞區域編號 1–8 */
  region?: number;
  /** 可加開難民營的城市 */
  campCity?: boolean;
  /** 港口（有海路出發） */
  port?: boolean;
}

export type EdgeKind = 'land' | 'sea' | 'ferry';

export interface MapEdge {
  id: string;
  a: string;
  b: string;
  kind: EdgeKind;
  /** 邊界管制：A = 敘利亞邊界（R4 翻開）、B = 歐盟邊界（R6 翻開） */
  border?: 'A' | 'B';
}

export const NODES: MapNode[] = [
  // 敘利亞 8 區
  { id: 'aleppo', kind: 'syria', region: 1, x: 585, y: 370 },
  { id: 'raqqa', kind: 'syria', region: 2, x: 690, y: 385 },
  { id: 'hasakah', kind: 'syria', region: 3, x: 800, y: 350 },
  { id: 'homs', kind: 'syria', region: 4, x: 575, y: 475 },
  { id: 'palmyra', kind: 'syria', region: 5, x: 680, y: 485 },
  { id: 'deirezzor', kind: 'syria', region: 6, x: 800, y: 445 },
  { id: 'damascus', kind: 'syria', region: 7, x: 560, y: 570 },
  { id: 'tanf', kind: 'syria', region: 8, x: 720, y: 585 },
  // 鄰國（土耳其、伊拉克、黎巴嫩、約旦、埃及）
  { id: 'gaziantep', kind: 'transit', campCity: true, x: 580, y: 270 },
  { id: 'sanliurfa', kind: 'transit', campCity: true, x: 690, y: 275 },
  { id: 'diyarbakir', kind: 'transit', campCity: true, x: 790, y: 215 },
  { id: 'domiz', kind: 'transit', campCity: true, x: 905, y: 300 },
  { id: 'beirut', kind: 'transit', campCity: true, port: true, x: 470, y: 525 },
  { id: 'amman', kind: 'transit', campCity: true, x: 590, y: 665 },
  { id: 'adana', kind: 'transit', x: 470, y: 290 },
  { id: 'mersin', kind: 'transit', port: true, x: 395, y: 345 },
  { id: 'ankara', kind: 'transit', x: 470, y: 175 },
  { id: 'istanbul', kind: 'transit', x: 330, y: 135 },
  { id: 'edirne', kind: 'transit', x: 245, y: 95 },
  { id: 'izmir', kind: 'transit', port: true, x: 300, y: 265 },
  { id: 'alexandria', kind: 'transit', port: true, x: 395, y: 665 },
  // 歐盟星號城市
  { id: 'cyprus', kind: 'eu', x: 405, y: 450 },
  { id: 'crete', kind: 'eu', x: 205, y: 515 },
  { id: 'lesvos', kind: 'eu', x: 215, y: 250 },
  { id: 'chios', kind: 'eu', x: 205, y: 320 },
  { id: 'athens', kind: 'eu', x: 95, y: 395 },
  { id: 'thessaloniki', kind: 'eu', x: 105, y: 210 },
  { id: 'skopje', kind: 'eu', x: 45, y: 120 },
  { id: 'sofia', kind: 'eu', x: 135, y: 70 },
  { id: 'burgas', kind: 'eu', x: 255, y: 30 }
];

export const EDGES: MapEdge[] = [
  // 敘利亞境內
  { id: 'e-alp-raq', a: 'aleppo', b: 'raqqa', kind: 'land' },
  { id: 'e-alp-hom', a: 'aleppo', b: 'homs', kind: 'land' },
  { id: 'e-raq-has', a: 'raqqa', b: 'hasakah', kind: 'land' },
  { id: 'e-raq-pal', a: 'raqqa', b: 'palmyra', kind: 'land' },
  { id: 'e-raq-dez', a: 'raqqa', b: 'deirezzor', kind: 'land' },
  { id: 'e-has-dez', a: 'hasakah', b: 'deirezzor', kind: 'land' },
  { id: 'e-hom-pal', a: 'homs', b: 'palmyra', kind: 'land' },
  { id: 'e-hom-dam', a: 'homs', b: 'damascus', kind: 'land' },
  { id: 'e-pal-dez', a: 'palmyra', b: 'deirezzor', kind: 'land' },
  { id: 'e-pal-dam', a: 'palmyra', b: 'damascus', kind: 'land' },
  { id: 'e-pal-tan', a: 'palmyra', b: 'tanf', kind: 'land' },
  { id: 'e-dez-tan', a: 'deirezzor', b: 'tanf', kind: 'land' },
  { id: 'e-dam-tan', a: 'damascus', b: 'tanf', kind: 'land' },
  // 5 個 A 邊界（敘利亞出境）
  { id: 'A1', a: 'aleppo', b: 'gaziantep', kind: 'land', border: 'A' },
  { id: 'A2', a: 'raqqa', b: 'sanliurfa', kind: 'land', border: 'A' },
  { id: 'A3', a: 'hasakah', b: 'domiz', kind: 'land', border: 'A' },
  { id: 'A4', a: 'homs', b: 'beirut', kind: 'land', border: 'A' },
  { id: 'A5', a: 'damascus', b: 'amman', kind: 'land', border: 'A' },
  // 鄰國陸路
  { id: 'e-gaz-san', a: 'gaziantep', b: 'sanliurfa', kind: 'land' },
  { id: 'e-san-diy', a: 'sanliurfa', b: 'diyarbakir', kind: 'land' },
  { id: 'e-diy-dom', a: 'diyarbakir', b: 'domiz', kind: 'land' },
  { id: 'e-diy-ank', a: 'diyarbakir', b: 'ankara', kind: 'land' },
  { id: 'e-gaz-ada', a: 'gaziantep', b: 'adana', kind: 'land' },
  { id: 'e-ada-mer', a: 'adana', b: 'mersin', kind: 'land' },
  { id: 'e-ada-ank', a: 'adana', b: 'ankara', kind: 'land' },
  { id: 'e-ank-ist', a: 'ankara', b: 'istanbul', kind: 'land' },
  { id: 'e-ank-izm', a: 'ankara', b: 'izmir', kind: 'land' },
  { id: 'e-ist-izm', a: 'istanbul', b: 'izmir', kind: 'land' },
  { id: 'e-ist-edi', a: 'istanbul', b: 'edirne', kind: 'land' },
  { id: 'e-amm-ale', a: 'amman', b: 'alexandria', kind: 'land' },
  // 3 個 B 邊界（陸路進入歐盟）
  { id: 'B1', a: 'istanbul', b: 'burgas', kind: 'land', border: 'B' },
  { id: 'B2', a: 'edirne', b: 'sofia', kind: 'land', border: 'B' },
  { id: 'B3', a: 'edirne', b: 'thessaloniki', kind: 'land', border: 'B' },
  // 海路（觸發內圈轉盤）
  { id: 's-bei-cyp', a: 'beirut', b: 'cyprus', kind: 'sea' },
  { id: 's-mer-cyp', a: 'mersin', b: 'cyprus', kind: 'sea' },
  { id: 's-izm-les', a: 'izmir', b: 'lesvos', kind: 'sea' },
  { id: 's-izm-chi', a: 'izmir', b: 'chios', kind: 'sea' },
  { id: 's-ale-cre', a: 'alexandria', b: 'crete', kind: 'sea' },
  // 歐盟內部（渡輪與陸路，不觸發轉盤）
  { id: 'f-cyp-cre', a: 'cyprus', b: 'crete', kind: 'ferry' },
  { id: 'f-cre-ath', a: 'crete', b: 'athens', kind: 'ferry' },
  { id: 'f-les-ath', a: 'lesvos', b: 'athens', kind: 'ferry' },
  { id: 'f-chi-ath', a: 'chios', b: 'athens', kind: 'ferry' },
  { id: 'e-ath-the', a: 'athens', b: 'thessaloniki', kind: 'land' },
  { id: 'e-the-sko', a: 'thessaloniki', b: 'skopje', kind: 'land' },
  { id: 'e-the-sof', a: 'thessaloniki', b: 'sofia', kind: 'land' },
  { id: 'e-sko-sof', a: 'skopje', b: 'sofia', kind: 'land' },
  { id: 'e-sof-bur', a: 'sofia', b: 'burgas', kind: 'land' }
];

export const NODE_BY_ID: Record<string, MapNode> = Object.fromEntries(NODES.map((n) => [n.id, n]));
export const REGION_NODE: Record<number, string> = Object.fromEntries(
  NODES.filter((n) => n.region).map((n) => [n.region!, n.id])
);
export const CAMP_CITIES = NODES.filter((n) => n.campCity).map((n) => n.id);
export const EU_CITIES = NODES.filter((n) => n.kind === 'eu').map((n) => n.id);
export const BORDER_A = EDGES.filter((e) => e.border === 'A').map((e) => e.id);
export const BORDER_B = EDGES.filter((e) => e.border === 'B').map((e) => e.id);

export function neighbors(nodeId: string): { edge: MapEdge; to: string }[] {
  const out: { edge: MapEdge; to: string }[] = [];
  for (const e of EDGES) {
    if (e.a === nodeId) out.push({ edge: e, to: e.b });
    else if (e.b === nodeId) out.push({ edge: e, to: e.a });
  }
  return out;
}
