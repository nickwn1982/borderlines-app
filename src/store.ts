import { useCallback, useSyncExternalStore } from 'react';
import { Action, applyAction, newGame, RuleError } from './engine/game';
import type { GameState } from './engine/types';
import { decodeState, encodeState } from './services/sync';
import { getLocale, subscribeLocale } from './locales/i18n';

const SAVE_KEY = 'borderlines.save';

let game: GameState | null = (() => {
  try {
    const code = localStorage.getItem(SAVE_KEY);
    return code ? decodeState(code) : null;
  } catch {
    return null;
  }
})();

/** 狀態碼被外部載入時（同步）設為 true，UI 不重播舊播報 */
let silentNext = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
let onChangeHook: ((code: string) => void) | null = null;

function persist() {
  if (!game) return;
  const code = encodeState(game);
  try {
    localStorage.setItem(SAVE_KEY, code);
  } catch {
    /* ignore */
  }
  onChangeHook?.(code);
}

export const gameStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  get: () => game,
  start(n: number) {
    game = newGame(n);
    persist();
    emit();
  },
  dispatch(a: Action): string | null {
    if (!game) return null;
    try {
      game = applyAction(game, a);
      persist();
      emit();
      return null;
    } catch (e) {
      return e instanceof RuleError || e instanceof Error ? e.message : 'error';
    }
  },
  load(code: string, fromRemote = false) {
    const s = decodeState(code);
    game = s;
    silentNext = true;
    try {
      localStorage.setItem(SAVE_KEY, code);
    } catch {
      /* ignore */
    }
    if (!fromRemote) onChangeHook?.(code);
    emit();
  },
  reset() {
    game = null;
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* ignore */
    }
    emit();
  },
  takeSilent() {
    const v = silentNext;
    silentNext = false;
    return v;
  },
  setOnChange(fn: ((code: string) => void) | null) {
    onChangeHook = fn;
  }
};

export function useGame() {
  return useSyncExternalStore(gameStore.subscribe, gameStore.get);
}

export function useLocale() {
  return useSyncExternalStore(subscribeLocale, getLocale);
}

export function useDispatch(onError: (msg: string) => void) {
  return useCallback(
    (a: Action) => {
      const err = gameStore.dispatch(a);
      if (err) onError(err);
      return !err;
    },
    [onError]
  );
}
