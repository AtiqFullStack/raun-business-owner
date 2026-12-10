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
  ownerUserId: string | null;
  portalUrl: string;
  setLoyaltySession: (session: {
    token: string;
    phone: string;
    merchantId?: string | null;
    ownerUserId?: string | null;
  }) => void;
  setMerchantId: (merchantId: string | null) => void;
  setPortalUrl: (url: string) => void;
  clearLoyaltySession: () => void;
};

const STALE_PORTAL_PATTERNS = [
  'localhost',
  '10.0.2.2',
  '127.0.0.1',
  'ngrok',
  'devtunnels.ms',
];

function isStalePortalUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  const lower = url.toLowerCase();
  return STALE_PORTAL_PATTERNS.some(pattern => lower.includes(pattern));
}

export const useLoyaltyAuth = create<LoyaltyAuthState>()(
  persist(
    set => ({
      loyaltyToken: null,
      loyaltyPhone: null,
      merchantId: null,
      ownerUserId: null,
      portalUrl: LOYALTY_PORTAL_URL,

      setLoyaltySession: ({ token, phone, merchantId, ownerUserId }) =>
        set(state => ({
          loyaltyToken: token,
          loyaltyPhone: phone,
          merchantId: merchantId !== undefined ? merchantId : state.merchantId,
          ownerUserId:
            ownerUserId !== undefined ? ownerUserId : state.ownerUserId,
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
          ownerUserId: null,
        }),
    }),
    {
      name: 'loyalty-auth-storage',
      storage: createJSONStorage(() => resolveAsyncStorage()),
      onRehydrateStorage: () => state => {
        if (state && isStalePortalUrl(state.portalUrl)) {
          state.setPortalUrl(LOYALTY_PORTAL_URL);
        }
      },
    },
  ),
);
