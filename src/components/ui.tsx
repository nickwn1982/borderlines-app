import { ReactNode, useEffect, useState } from 'react';
import { t } from '../locales/i18n';

export function Modal({ title, onClose, children, wide }: { title: string; onClose?: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className={`modal${wide ? ' modal-wide' : ''}`} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h2>{title}</h2>
          {onClose && (
            <button className="btn ghost icon" onClick={onClose} aria-label={t('ui.close')}>
              ✕
            </button>
          )}
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export interface ToastMsg {
  id: number;
  text: string;
  kind?: 'info' | 'error';
}

export function Toasts({ items, onDone }: { items: ToastMsg[]; onDone: (id: number) => void }) {
  return (
    <div className="toasts" aria-live="polite">
      {items.map((m) => (
        <ToastItem key={m.id} m={m} onDone={onDone} />
      ))}
    </div>
  );
}

function ToastItem({ m, onDone }: { m: ToastMsg; onDone: (id: number) => void }) {
  useEffect(() => {
    const h = setTimeout(() => onDone(m.id), 3200);
    return () => clearTimeout(h);
  }, [m.id, onDone]);
  return (
    <div className={`toast ${m.kind === 'error' ? 'toast-error' : ''}`} onClick={() => onDone(m.id)}>
      {m.text}
    </div>
  );
}

/** 頁內確認視窗（取代 confirm()） */
export function ConfirmModal({ text, onYes, onNo }: { text: string; onYes: () => void; onNo: () => void }) {
  return (
    <Modal title={t('ui.confirm')} onClose={onNo}>
      <p>{text}</p>
      <div className="row end">
        <button className="btn ghost" onClick={onNo}>
          {t('ui.cancel')}
        </button>
        <button className="btn primary" onClick={onYes}>
          {t('ui.confirm')}
        </button>
      </div>
    </Modal>
  );
}

export function useToasts() {
  const [items, setItems] = useState<ToastMsg[]>([]);
  const push = (text: string, kind?: ToastMsg['kind']) => setItems((x) => [...x.slice(-2), { id: Date.now() + Math.random(), text, kind }]);
  const done = (id: number) => setItems((x) => x.filter((i) => i.id !== id));
  return { items, push, done };
}
