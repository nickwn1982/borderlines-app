import { useEffect, useState } from 'react';
import { SEA_WHEEL, TRAFFICK_WHEEL } from '../data/cards';
import type { MoveReport } from '../engine/types';
import { t } from '../locales/i18n';
import { sfx } from '../services/voiceHost';
import { Modal } from './ui';

const OUTER_COLORS = ['#4f8a5b', '#d6a73a', '#c9733a', '#a83a32'];
const INNER_COLORS = ['#4f8a5b', '#c9a23a', '#3b5d8a'];

function Wheel({ slices, colors, result, label }: { slices: string[]; colors: string[]; result: string; label: string }) {
  const n = slices.length;
  const idx = slices.indexOf(result);
  const seg = 360 / n;
  const target = 360 * 5 + (360 - (idx * seg + seg / 2));
  const [angle, setAngle] = useState(0);
  useEffect(() => {
    sfx('spin');
    const h = requestAnimationFrame(() => setAngle(target));
    return () => cancelAnimationFrame(h);
  }, [target]);
  const arcs = slices.map((s, i) => {
    const a0 = ((i * seg - 90) * Math.PI) / 180;
    const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
    const r = 90;
    const d = `M0 0 L${Math.cos(a0) * r} ${Math.sin(a0) * r} A${r} ${r} 0 0 1 ${Math.cos(a1) * r} ${Math.sin(a1) * r} Z`;
    const mid = (a0 + a1) / 2;
    return (
      <g key={s}>
        <path d={d} fill={colors[i]} stroke="#fff" strokeWidth="2" />
        <text x={Math.cos(mid) * 55} y={Math.sin(mid) * 55 + 4} textAnchor="middle" className="wheel-text">
          {t(`wheel.${s}`).split(/[，,]/)[0]}
        </text>
      </g>
    );
  });
  return (
    <figure className="wheel">
      <figcaption>{label}</figcaption>
      <svg viewBox="-100 -110 200 210" width="220" height="230">
        <g style={{ transform: `rotate(${angle}deg)`, transition: 'transform 2.2s cubic-bezier(.17,.67,.2,1)' }}>{arcs}</g>
        <polygon points="0,-100 -9,-114 9,-114" fill="#2b2118" />
      </svg>
      <strong className="wheel-result">{t(`wheel.${result}`)}</strong>
    </figure>
  );
}

export function WheelModal({ report, onClose }: { report: MoveReport; onClose: () => void }) {
  useEffect(() => {
    const h = setTimeout(() => sfx(report.died ? 'bad' : 'good'), 2300);
    return () => clearTimeout(h);
  }, [report]);
  return (
    <Modal title={`${t(`families.${report.family}`)} → ${t(`nodes.${report.finalLoc}`)}`} onClose={onClose}>
      <div className="wheels">
        {report.sea.map((s, i) => (
          <Wheel key={`s${i}`} slices={SEA_WHEEL} colors={INNER_COLORS} result={s.result} label={t('ui.wheelSea')} />
        ))}
        {report.traffick && (
          <Wheel slices={TRAFFICK_WHEEL} colors={OUTER_COLORS} result={report.traffick.result} label={t('ui.wheelTraffick')} />
        )}
      </div>
      {report.euBonus && <p className="good">★ +$20</p>}
      <button className="btn primary block" onClick={onClose}>{t('ui.confirm')}</button>
    </Modal>
  );
}
