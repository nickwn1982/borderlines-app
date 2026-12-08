import { BASE_CITY_CAP, CAMP_CAP } from '../data/cards';
import { EDGES, MapEdge, NODE_BY_ID, neighbors } from '../data/map';
import type { GameState } from './types';

export function capacity(state: GameState, nodeId: string): number {
  const n = NODE_BY_ID[nodeId];
  if (!n || n.kind !== 'transit') return Infinity; // 敘利亞境內與歐盟不限人數
  return BASE_CITY_CAP + CAMP_CAP * (state.camps[nodeId] ?? 0);
}

export function occupancy(state: GameState, nodeId: string): number {
  let c = 0;
  for (const f of state.families) for (const m of f.members) if (m.alive && m.loc === nodeId) c++;
  return c;
}

export function edgePassable(state: GameState, edge: MapEdge): boolean {
  if (!edge.border) return true;
  const b = state.borders[edge.id];
  return !b || !b.revealed || b.open;
}

export interface PathOption {
  path: string[]; // 含起點
  edges: MapEdge[];
  seaCount: number;
}

/**
 * 計算某位成員從 from 出發、步數 steps 的所有合法停留點。
 * - 陸路步數須走滿；路徑提前結束僅允許在：可搭船的港口（放棄海路）、歐盟城市、或無路可走時。
 * - 滿員城市可經過不可停留；同一次移動不重複經過同一節點。
 */
export function legalDestinations(state: GameState, from: string, steps: number): Map<string, PathOption> {
  const result = new Map<string, PathOption>();

  const consider = (path: string[], edges: MapEdge[]) => {
    const dest = path[path.length - 1];
    if (dest === from) return;
    if (occupancy(state, dest) >= capacity(state, dest)) return;
    const seaCount = edges.filter((e) => e.kind === 'sea').length;
    const prev = result.get(dest);
    if (!prev || seaCount < prev.seaCount || (seaCount === prev.seaCount && path.length < prev.path.length)) {
      result.set(dest, { path: path.slice(), edges: edges.slice(), seaCount });
    }
  };

  const dfs = (path: string[], edges: MapEdge[]) => {
    const cur = path[path.length - 1];
    const used = edges.length;
    const nexts = neighbors(cur).filter(({ edge, to }) => edgePassable(state, edge) && !path.includes(to));
    if (used === steps) {
      consider(path, edges);
      return;
    }
    if (used > 0) {
      const node = NODE_BY_ID[cur];
      const canDeclineBoat = nexts.some(({ edge }) => edge.kind === 'sea');
      if (canDeclineBoat || node.kind === 'eu' || nexts.length === 0) consider(path, edges);
    }
    for (const { edge, to } of nexts) {
      path.push(to);
      edges.push(edge);
      dfs(path, edges);
      path.pop();
      edges.pop();
    }
  };

  dfs([from], []);
  return result;
}

export function edgeBetween(a: string, b: string): MapEdge | undefined {
  return EDGES.find((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a));
}
