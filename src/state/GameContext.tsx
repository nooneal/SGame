import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { applyInput, GameRow, GestureInput } from '../domain/excitement';

export type ThemeId = 'blue' | 'pink';

export type ThemeData = {
  fileName: string;
  localFileUri: string;
  rows: GameRow[];
  importedAt: string;
};

type GameContextValue = {
  themes: Record<ThemeId, ThemeData | null>;
  activeTheme: ThemeId | null;
  excitementLevel: number;
  isHydrated: boolean;
  saveTheme: (theme: ThemeId, data: ThemeData) => void;
  openTheme: (theme: ThemeId) => void;
  closeGame: () => void;
  updateLevelFromInput: (input: GestureInput) => number;
  resetLevel: () => void;
};

const STORAGE_KEY = 'nabdh.offline-game.v1';
const emptyThemes: Record<ThemeId, ThemeData | null> = { blue: null, pink: null };
const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: React.PropsWithChildren) {
  const [themes, setThemes] = useState<Record<ThemeId, ThemeData | null>>(emptyThemes);
  const [activeTheme, setActiveTheme] = useState<ThemeId | null>(null);
  const [excitementLevel, setExcitementLevel] = useState(0);
  const [isHydrated, setIsHydrated] = useState(false);
  const levelRef = useRef(0);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then(value => {
        if (!alive || !value) return;
        const saved = JSON.parse(value) as {
          themes?: Record<ThemeId, ThemeData | null>;
          excitementLevel?: number;
        };
        if (saved.themes) setThemes({ ...emptyThemes, ...saved.themes });
        if (typeof saved.excitementLevel === 'number') {
          const safeLevel = Math.max(0, Math.min(100, saved.excitementLevel));
          levelRef.current = safeLevel;
          setExcitementLevel(safeLevel);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setIsHydrated(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ themes, excitementLevel })).catch(() => undefined);
  }, [themes, excitementLevel, isHydrated]);

  const value = useMemo<GameContextValue>(
    () => ({
      themes,
      activeTheme,
      excitementLevel,
      isHydrated,
      saveTheme: (theme, data) => setThemes(previous => ({ ...previous, [theme]: data })),
      openTheme: theme => setActiveTheme(theme),
      closeGame: () => setActiveTheme(null),
      updateLevelFromInput: input => {
        const next = applyInput(levelRef.current, input);
        levelRef.current = next;
        setExcitementLevel(next);
        return next;
      },
      resetLevel: () => {
        levelRef.current = 0;
        setExcitementLevel(0);
      },
    }),
    [themes, activeTheme, excitementLevel, isHydrated],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) throw new Error('useGame must be used inside GameProvider');
  return context;
}
