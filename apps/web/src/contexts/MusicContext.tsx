import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { MusicMood } from '@pocket-roast/shared';

interface MusicContextValue {
  mood: MusicMood;
  setMood: (mood: MusicMood) => void;
}

const MusicContext = createContext<MusicContextValue | null>(null);

export function MusicProvider({ children }: { children: ReactNode }): JSX.Element {
  const [mood, setMoodState] = useState<MusicMood>('lofi');
  const setMood = useCallback((next: MusicMood) => setMoodState(next), []);
  const value = useMemo(() => ({ mood, setMood }), [mood, setMood]);
  return <MusicContext.Provider value={value}>{children}</MusicContext.Provider>;
}

export function useMusic(): MusicContextValue {
  const context = useContext(MusicContext);
  if (!context) throw new Error('useMusic must be used within MusicProvider');
  return context;
}
