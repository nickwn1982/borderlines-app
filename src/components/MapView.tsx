import { memo, useEffect, useRef } from 'react';
import { EDGES, NODES, NODE_BY_ID } from '../data/map';
import { FAMILY_COLORS } from '../data/cards';
import { capacity, occupancy } from '../engine/movement';
import type { GameState } from '../engine/types';
import { t } from '../locales/i18n';

interface Props {
  state: GameState;
  highlight: Set<string>; // 可點選節點
  selected: string | null;
  path: string[] | null;
  onTap: (id: string) => void;
  zoom: number;
}

const fmt = (n: number) => (n === Infinity ? '∞' : String(n));

function MapViewInner({ state, highlight, selected, path, onTap, zoom }: Props) {
  const zonesByRegion: Record<number, number[]> = {};
  for (const [r, z] of Object.entries(state.warZones)) {
    if (!state.warRevealed[+r]) continue;
    (zonesByRegion[z] ||= []).push(+r);
  }
  const pathSet = new Set<string>();
  if (path) for (let i = 0; i < path.length - 1; i++) pathSet.add([path[i], path[i + 1]].sort().join('|'));

  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || zoom <= 1) return;
    // 放大時預設捲到敘利亞（右側）
    el.scrollLeft = el.scrollWidth * 0.68 - el.clientWidth / 2;
    el.scrollTop = el.scrollHeight * 0.62 - el.clientHeight / 2;
  }, [zoom]);
  return (
    <div className="map-scroll" ref={ref}>
      <svg
        className="map"
        viewBox="0 0 1000 720"
        style={{ width: `${zoom * 100}%` }}
        role="img"
        aria-label="Map"
      >
        {/* 海域與地區底色（示意） */}
        <rect x="0" y="0" width="1000" height="720" className="sea" />
        <path className="land" d="M300 0 H1000 V720 H520 L500 600 L455 560 L440 420 L380 380 L330 330 L280 300 L260 160 L300 110 Z" />
        <path className="land" d="M0 0 H300 L260 160 L170 230 L140 330 L60 450 L0 460 Z" />
        <path className="land" d="M330 640 L480 620 L520 720 L330 720 Z" />
        <path className="syria" d="M540 335 L640 330 L860 310 L860 360 L840 470 L770 620 L690 630 L600 620 L520 600 L515 520 L545 430 Z" />
        <path className="eu-zone" d="M0 0 H300 L280 60 L250 120 L270 210 L240 280 L240 380 L250 560 L120 580 L0 520 Z" />
        <ellipse className="eu-zone" cx="405" cy="450" rx="55" ry="28" />
        <text x="690" y="660" className="area-label">SYRIA</text>
        <text x="30" y="600" className="area-label">EU</text>

        {EDGES.map((e) => {
          const a = NODE_BY_ID[e.a];
          const b = NODE_BY_ID[e.b];
          const onPath = pathSet.has([e.a, e.b].sort().join('|'));
          const bs = e.border ? state.borders[e.id] : null;
          const closed = bs?.revealed && !bs.open;
          return (
            <g key={e.id}>
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                className={`edge edge-${e.kind}${onPath ? ' edge-path' : ''}${closed ? ' edge-closed' : ''}`}
              />
              {bs && (
                <g transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2})`} className="border-mark">
                  <rect x="-15" y="-13" width="30" height="26" rx="5" className={`border-${bs.revealed ? (bs.open ? 'open' : 'closed') : 'hidden'}`} />
                  <text y="6" textAnchor="middle">
                    {bs.revealed ? (bs.open ? '➔' : '✖') : e.border}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {NODES.map((n) => {
          const fams = state.families
            .map((f) => ({ id: f.id, c: f.members.filter((m) => m.alive && m.loc === n.id).length }))
            .filter((x) => x.c > 0);
          const occ = occupancy(state, n.id);
          const cap = capacity(state, n.id);
          const camps = state.camps[n.id] ?? 0;
          const zones = n.region ? zonesByRegion[n.region] : undefined;
          const isHi = highlight.has(n.id);
          return (
            <g key={n.id} transform={`translate(${n.x} ${n.y})`} className="node-g">
              {isHi && <circle r="30" className="node-halo" />}
              <circle r={n.kind === 'syria' ? 22 : 17} className={`node node-${n.kind}${selected === n.id ? ' node-sel' : ''}`} />
              {n.kind === 'eu' && (
                <text y="6" textAnchor="middle" className="star">★</text>
              )}
              {n.region && (
                <text y="7" textAnchor="middle" className="region-num">{n.region}</text>
              )}
              <text y={n.kind === 'syria' ? -28 : -23} textAnchor="middle" className="node-label">
                {t(`nodes.${n.id}`)}
              </text>
              {n.kind === 'transit' && (
                <text y="34" textAnchor="middle" className={`cap${occ >= cap ? ' cap-full' : ''}`}>
                  {occ}/{fmt(cap)}
                  {camps > 0 ? ` ⛺${camps}` : ''}
                </text>
              )}
              {zones && (
                <g transform="translate(24 -22)">
                  {zones.map((r, i) => (
                    <g key={r} transform={`translate(${i * 22} 0)`}>
                      <circle r="10" className="zone-badge" />
                      <text y="4" textAnchor="middle" className="zone-text">R{r}</text>
                    </g>
                  ))}
                </g>
              )}
              {fams.map((f, i) => {
                const ang = fams.length === 1 ? Math.PI / 4 : Math.PI * (0.05 + (0.9 * i) / (fams.length - 1));
                const rr = n.kind === 'syria' ? 32 : 27;
                return (
                  <g key={f.id} transform={`translate(${Math.cos(ang) * rr} ${Math.sin(ang) * rr + (n.kind === 'transit' ? 4 : 0)})`}>
                    <circle r="10" fill={FAMILY_COLORS[f.id]} className="pip" />
                    <text y="4" textAnchor="middle" className="pip-text">{f.c}</text>
                  </g>
                );
              })}
              {/* 觸控熱區（縮放後 ≥ 44px） */}
              <circle
                r="34"
                className="hit"
                onClick={() => onTap(n.id)}
                role="button"
                aria-label={t(`nodes.${n.id}`)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export const MapView = memo(MapViewInner);
