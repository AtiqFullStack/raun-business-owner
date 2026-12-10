import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { LOYALTY_PORTAL_URL } from '../var/config';

const memoryStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

function resolveAsyncStorage(): StateStorage {
  try {
    // Lazy require avoids breaking Jest suites that import HomeScreen without mocking AsyncStorage ESM.
    const mod = require('@react-native-async-storage/async-storage');
    return (mod?.default ?? mod) as StateStorage;
  } catch {
    return memoryStorage;
  }
}

export type LoyaltyAuthState = {
  loyaltyToken: string | null;
  loyaltyPhone: string | null;
  merchantId: string | null;
  portalUrl: string;
  setLoyaltySession: (session: {
    token: string;
    phone: string;
    merchantId?: string | null;
  }) => void;
  setMerchantId: (merchantId: string | null) => void;
  setPortalUrl: (url: string) => void;
  clearLoyaltySession: () => void;
};

export const useLoyaltyAuth = create<LoyaltyAuthState>()(
  persist(
    set => ({
      loyaltyToken: null,
      loyaltyPhone: null,
      merchantId: null,
      portalUrl: LOYALTY_PORTAL_URL,

      setLoyaltySession: ({ token, phone, merchantId }) =>
        set(state => ({
          loyaltyToken: token,
          loyaltyPhone: phone,
          merchantId: merchantId !== undefined ? merchantId : state.merchantId,
        })),

      setMerchantId: merchantId => set({ merchantId }),

      setPortalUrl: url =>
        set({
          portalUrl: url.trim().replace(/\/+$/, '') || LOYALTY_PORTAL_URL,
        }),

      clearLoyaltySession: () =>
        set({
          loyaltyToken: null,
          loyaltyPhone: null,
          merchantId: null,
        }),
    }),
    {
      name: 'loyalty-auth-storage',
      storage: createJSONStorage(() => resolveAsyncStorage()),
      onRehydrateStorage: () => state => {
        if (
          state &&
          (!state.portalUrl ||
            state.portalUrl === 'http://localhost:3000' ||
            state.portalUrl === 'http://10.0.2.2:3000')
        ) {
          state.setPortalUrl(LOYALTY_PORTAL_URL);
        }
      },
    },
  ),
);
