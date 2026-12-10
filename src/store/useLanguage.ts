import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => state => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
