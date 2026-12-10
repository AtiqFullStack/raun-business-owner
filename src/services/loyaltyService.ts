import axios from 'axios';
import { API_BASE_URL } from '../var/config';
import { useAuth } from '../store/useAuth';
import { useLoyaltyAuth } from '../store/useLoyaltyAuth';

export type MerchantSummaryResponse = {
  merchant: {
    id: string;
    name: string;
    slug: string;
    joinToken: string;
    coalitionPartner: boolean;
  };
  role: string;
  permissions: string[];
  merchants: Array<{ id: string; name: string; role: string }>;
  subscription: {
    state: string;
    planName: string | null;
    currentPeriodEnd: string | null;
    canEarn: boolean;
  };
  stats: {
    activePrograms: number;
    totalMembers: number;
    activeMembers: number;
    newMembers: number;
    rewardsRedeemed: number;
    pointsIssued: number;
    stampsIssued: number;
  };
  recentTransactions: Array<{
    id: string;
    type: string;
    pointsDelta: number;
    stampsDelta: number;
    visitsDelta: number;
    spendDeltaCents: number;
    cashbackDeltaCents: number;
    purchaseAmountCents: number | null;
    customerName: string;
    customerPhone: string;
    programName: string;
    rewardName: string | null;
    note: string | null;
    reversed: boolean;
    createdAt: string;
  }>;
};

export type MerchantCustomerItem = {
  id: string;
  status: string;
  customerName: string;
  phone: string;
  memberCode: string;
  programName: string;
  programType: string;
  itemLabel: string | null;
  tierName: string | null;
  points: number;
  stamps: number;
  visits: number;
  spendProgressCents: number;
  cashbackBalanceCents: number;
  lastActivityAt: string;
};

export type ScanLookupResponse =
  | { kind: 'error'; message: string }
  | {
      kind: 'customer';
      customer: { id: string; name: string; phone: string; memberCode: string };
      preselectRewardId: string | null;
      memberships: Array<{
        id: string;
        programId: string;
        programName: string;
        programType: string;
        itemLabel: string | null;
        status: string;
        tierName: string | null;
        points: number;
        stamps: number;
        visits: number;
        spendProgressCents: number;
        cashbackBalanceCents: number;
        progress: {
          current: number;
          target: number | null;
          unit: string;
          label: string;
        };
        needsAmount: boolean;
        rewards: Array<{
          id: string;
          name: string;
          type: string;
          cost: string;
          eligible: boolean;
          reason: string | null;
        }>;
        recent: Array<{
          id: string;
          type: string;
          createdAt: string;
          summary: string;
          reversed: boolean;
        }>;
      }>;
      vouchers: Array<{
        id: string;
        code: string;
        rewardName: string;
        expiresAt: string | null;
        reason: string;
      }>;
      joinable: Array<{ id: string; name: string; type: string }>;
      raunPoints: {
        balance: number;
        tierName: string | null;
        pointsPerBND: number;
      } | null;
    }
  | {
      kind: 'voucher';
      voucher: {
        code: string;
        status: string;
        rewardName: string;
        customerName: string;
        expiresAt: string | null;
        redeemedAt: string | null;
      };
    };

function buildClient() {
  const { portalUrl, loyaltyToken, merchantId } = useLoyaltyAuth.getState();
  return axios.create({
    baseURL: portalUrl,
    timeout: 12000,
    headers: {
      'ngrok-skip-browser-warning': 'true',
      ...(loyaltyToken ? { Authorization: `Bearer ${loyaltyToken}` } : {}),
      ...(merchantId ? { 'X-Merchant-Id': merchantId } : {}),
    },
  });
}

export function isLoyaltyUnauthorized(err: unknown): boolean {
  return axios.isAxiosError(err) && err.response?.status === 401;
}

export function extractLoyaltyError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const apiErr = (err.response?.data as { error?: { message?: string } })?.error;
    if (apiErr?.message) return apiErr.message;
    if (!err.response) {
      return 'Could not connect to the Loyalty server. Check your Portal URL and network.';
    }
    return `Request failed (${err.response.status})`;
  }
  return err instanceof Error ? err.message : 'Something went wrong.';
}

export async function requestLoyaltyOtp(phone: string) {
  const { data } = await buildClient().post<{
    phone: string;
    expiresInMinutes: number;
    devCode?: string;
  }>('/api/v1/auth/otp', { phone });
  return data;
}

export async function verifyLoyaltyOtp(phone: string, code: string) {
  const { data } = await buildClient().post<{
    token: string;
    expiresAt: string;
    isNewUser: boolean;
  }>('/api/v1/auth/verify', { phone, code });
  return data;
}

export async function logoutLoyaltySession() {
  try {
    await buildClient().post('/api/v1/auth/logout');
  } catch {
    // Ignore remote logout errors when clearing local session.
  }
}

export async function fetchMerchantSummary() {
  const { data } = await buildClient().get<MerchantSummaryResponse>(
    '/api/v1/merchant/summary',
  );
  return data;
}

export async function fetchMerchantCustomers(q = '') {
  const { data } = await buildClient().get<{ items: MerchantCustomerItem[] }>(
    '/api/v1/merchant/customers',
    { params: q ? { q } : undefined },
  );
  return data.items;
}

export async function lookupLoyaltyScan(code: string) {
  const client = buildClient();
  const { data } = await client.post<ScanLookupResponse>(
    '/api/v1/merchant/scan',
    { action: 'lookup', code },
    { validateStatus: s => s === 200 || s === 422 },
  );
  return data;
}

export function makeIdempotencyKey(prefix = 'app'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function awardLoyaltyPurchase(input: {
  membershipId: string;
  purchaseCents?: number | null;
  quantity?: number | null;
}) {
  const { data } = await buildClient().post<{
    duplicate?: boolean;
    summary?: string;
    raunPoints?: number | null;
  }>('/api/v1/merchant/scan', {
    action: 'award',
    membershipId: input.membershipId,
    ...(input.purchaseCents !== undefined && input.purchaseCents !== null
      ? { purchaseCents: input.purchaseCents }
      : {}),
    ...(input.quantity !== undefined && input.quantity !== null
      ? { quantity: input.quantity }
      : {}),
    idempotencyKey: makeIdempotencyKey('award'),
  });
  return data;
}

export async function redeemLoyaltyReward(input: {
  membershipId: string;
  rewardId: string;
}) {
  const { data } = await buildClient().post<{
    duplicate?: boolean;
    summary?: string;
  }>('/api/v1/merchant/scan', {
    action: 'redeem',
    membershipId: input.membershipId,
    rewardId: input.rewardId,
    idempotencyKey: makeIdempotencyKey('redeem'),
  });
  return data;
}

export async function redeemLoyaltyVoucher(code: string) {
  const { data } = await buildClient().post<{
    rewardName?: string;
    summary?: string;
  }>('/api/v1/merchant/scan', {
    action: 'voucher',
    code,
  });
  return data;
}

export async function reverseLoyaltyTransaction(
  transactionId: string,
  reason: string,
) {
  const { data } = await buildClient().post<{ summary?: string }>(
    '/api/v1/merchant/scan',
    {
      action: 'reverse',
      transactionId,
      reason,
    },
  );
  return data;
}

export async function registerOwnerLoyaltyDevice(
  token: string,
  platform: 'ios' | 'android',
) {
  if (!token || token.length < 20) return;
  await buildClient().post('/api/v1/devices', { token, platform });
}

export async function exchangeOwnerLoyaltySso(
  appToken: string,
  locale: 'en' | 'ms',
): Promise<{ token: string; phone: string } | null> {
  if (!appToken) return null;
  try {
    const base = API_BASE_URL.replace(/\/+$/, '');
    const { data } = await axios.post<{
      data?: { token?: string; phone?: string };
      token?: string;
      phone?: string;
    }>(
      `${base}/auth/loyalty-sso`,
      { locale },
      {
        headers: { Authorization: `Bearer ${appToken}` },
        timeout: 10000,
      },
    );
    const payload = data?.data ?? data;
    if (payload?.token && payload?.phone) {
      return { token: payload.token, phone: payload.phone };
    }
    return null;
  } catch {
    return null;
  }
}

let inFlightSso: Promise<{ token: string; phone: string } | null> | null =
  null;
let inFlightSsoToken: string | null = null;

export async function ensureOwnerLoyaltySession(
  appToken: string | null | undefined,
  locale: 'en' | 'ms' = 'en',
): Promise<{ token: string; phone: string } | null> {
  const currentOwnerId = useAuth.getState().user?.id ?? null;
  const existing = useLoyaltyAuth.getState();

  if (
    existing.loyaltyToken &&
    existing.loyaltyPhone &&
    currentOwnerId &&
    existing.ownerUserId === currentOwnerId
  ) {
    return { token: existing.loyaltyToken, phone: existing.loyaltyPhone };
  }

  // Discard any stale token from another account (or pre-owner-binding cache).
  if (existing.loyaltyToken && existing.ownerUserId !== currentOwnerId) {
    existing.clearLoyaltySession();
  }

  if (!appToken) return null;

  if (!inFlightSso || inFlightSsoToken !== appToken) {
    inFlightSsoToken = appToken;
    inFlightSso = exchangeOwnerLoyaltySso(appToken, locale)
      .then(res => {
        if (res && useAuth.getState().token === appToken) {
          useLoyaltyAuth.getState().setLoyaltySession({
            ...res,
            ownerUserId: useAuth.getState().user?.id ?? currentOwnerId,
          });
        }
        return res;
      })
      .finally(() => {
        if (inFlightSsoToken === appToken) {
          inFlightSso = null;
          inFlightSsoToken = null;
        }
      });
  }
  return inFlightSso;
}
