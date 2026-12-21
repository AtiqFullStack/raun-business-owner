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

export type LoyaltyBranch = { id: string; name: string };

export type LoyaltyAuthState = {
  loyaltyToken: string | null;
  loyaltyPhone: string | null;
  merchantId: string | null;
  ownerUserId: string | null;
  portalUrl: string;
  /** Branch that scans are recorded against (null = main shop / not chosen). */
  branchId: string | null;
  branches: LoyaltyBranch[];
  /** Set when the staff member is tied to one branch; they cannot change it. */
  lockedBranchId: string | null;
  setBranches: (branches: LoyaltyBranch[], lockedBranchId: string | null) => void;
  setBranchId: (branchId: string | null) => void;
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
      branchId: null,
      branches: [],
      lockedBranchId: null,

      setBranches: (branches, lockedBranchId) =>
        set(state => {
          const keep =
            state.branchId && branches.some(b => b.id === state.branchId)
              ? state.branchId
              : null;
          return {
            branches,
            lockedBranchId,
            // With exactly one branch there is nothing to choose.
            branchId:
              lockedBranchId ?? keep ?? (branches.length === 1 ? branches[0].id : null),
          };
        }),

      setBranchId: branchId =>
        set(state => (state.lockedBranchId ? {} : { branchId })),

      setLoyaltySession: ({ token, phone, merchantId, ownerUserId }) =>
        set(state => ({
          loyaltyToken: token,
          loyaltyPhone: phone,
          merchantId: merchantId !== undefined ? merchantId : state.merchantId,
          ownerUserId:
            ownerUserId !== undefined ? ownerUserId : state.ownerUserId,
        })),

      setMerchantId: merchantId =>
        set(state =>
          state.merchantId === merchantId
            ? {}
            : { merchantId, branchId: null, branches: [], lockedBranchId: null },
        ),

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
          branchId: null,
          branches: [],
          lockedBranchId: null,
        }),
    }),
    {
      name: 'loyalty-auth-storage',
      storage: createJSONStorage(() => resolveAsyncStorage()),
      // v1: the session opens the business signed in to in the Raun app, so older sessions
      // (which could point at another business with the same phone) connect again once.
      version: 1,
      migrate: (persisted, version) => {
        const state = persisted as Partial<LoyaltyAuthState>;
        if (version >= 1) return state as LoyaltyAuthState;
        return {
          ...state,
          loyaltyToken: null,
          loyaltyPhone: null,
          merchantId: null,
          ownerUserId: null,
          branchId: null,
          branches: [],
          lockedBranchId: null,
        } as LoyaltyAuthState;
      },
      onRehydrateStorage: () => state => {
        if (state && isStalePortalUrl(state.portalUrl)) {
          state.setPortalUrl(LOYALTY_PORTAL_URL);
        }
      },
    },
  ),
);
