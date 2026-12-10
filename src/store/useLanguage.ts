import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';

const memoryStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

function resolveAsyncStorage(): StateStorage {
  try {
    const mod = require('@react-native-async-storage/async-storage');
    return (mod?.default ?? mod) as StateStorage;
  } catch {
    return memoryStorage;
  }
}

export type AppLanguage = 'en' | 'ms';

type LanguageState = {
  language: AppLanguage;
  hasHydrated: boolean;
  setHasHydrated: (hydrated: boolean) => void;
  setLanguage: (language: AppLanguage) => void;
  toggleLanguage: () => void;
};

export const useLanguage = create<LanguageState>()(
  persist(
    (set, get) => ({
      language: 'en',
      hasHydrated: false,
      setHasHydrated: hasHydrated => set({ hasHydrated }),
      setLanguage: language => set({ language }),
      toggleLanguage: () =>
        set({ language: get().language === 'en' ? 'ms' : 'en' }),
    }),
    {
      name: 'raun-language-storage',
      storage: createJSONStorage(() => resolveAsyncStorage()),
      onRehydrateStorage: () => state => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
