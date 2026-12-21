import axios from 'axios';
import { API_BASE_URL } from '../var/config';
import { useAuth } from '../store/useAuth';
import { useLanguage } from '../store/useLanguage';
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
  branches?: Array<{ id: string; name: string }>;
  staffBranchId?: string | null;
  merchants: Array<{ id: string; name: string; role: string }>;
  subscription: {
    state: string;
    planName: string | null;
    currentPeriodEnd: string | null;
    daysRemaining?: number;
    graceEndsAt?: string | null;
    autoRenew?: boolean;
    canEarn: boolean;
    pendingPayment?: {
      id: string;
      amountCents: number;
      invoiceNumber: string;
      description: string;
    } | null;
  };
  programs?: Array<{
    id: string;
    name: string;
    type: string;
    status: string;
    color: string | null;
    members: number;
    rewards: number;
  }>;
  insights?: {
    returningCustomers: number;
    redemptionRate: number;
    repeatCustomerRate: number;
    retentionRate: number;
    topReward: { name: string; count: number } | null;
    bestCampaign: { name: string; participations: number } | null;
  } | null;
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
          ratio: number;
          remaining: number | null;
        };
        needsAmount: boolean;
        /** Smallest bill that earns, in cents; 0 or missing when there is none. */
        minSpendCents?: number;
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

export function buildClient() {
  const { portalUrl, loyaltyToken, merchantId } = useLoyaltyAuth.getState();
  return axios.create({
    baseURL: portalUrl,
    timeout: 12000,
    headers: {
      'X-Locale': useLanguage.getState().language,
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
    const apiErr = (err.response?.data as { error?: { message?: string } })
      ?.error;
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

export type ProgramType =
  | 'STAMP'
  | 'POINTS'
  | 'SPEND'
  | 'VISIT'
  | 'CASHBACK'
  | 'BUY_X_GET_Y'
  | 'MEMBERSHIP';

/** Form values as text, named like the portal's own form fields. */
export type FormFields = Record<string, string>;

export type ProgramReward = {
  id: string;
  name: string;
  type: string;
  status: string;
  redeemedCount: number;
  fields: FormFields;
};

export type ProgramDetail = {
  id: string;
  type: ProgramType;
  status: string;
  statusReason: string | null;
  fields: FormFields;
  rewards: ProgramReward[];
  logoUrl?: string | null;
  backgroundUrl?: string | null;
  members?: number;
  tiers?: Array<{ id: string; fields: FormFields }>;
};

/** New images as data URLs, keyed by form field. */
export type FormImages = Record<string, string>;

export type ProgramAction =
  | { action: 'create'; fields: FormFields; images?: FormImages }
  | {
      action: 'update';
      programId: string;
      fields: FormFields;
      images?: FormImages;
    }
  | {
      action: 'status';
      programId: string;
      op: 'activate' | 'deactivate' | 'archive' | 'restore' | 'duplicate';
    }
  | {
      action: 'tier';
      programId: string;
      tierId?: string;
      fields: FormFields;
    }
  | { action: 'deleteTier'; tierId: string }
  | {
      action: 'reward';
      programId: string;
      rewardId?: string;
      fields: FormFields;
    }
  | {
      action: 'rewardStatus';
      rewardId: string;
      status: 'ACTIVE' | 'PAUSED' | 'REMOVED';
    };

export async function fetchLoyaltyProgram(id: string) {
  const { data } = await buildClient().get<{ program: ProgramDetail }>(
    '/api/v1/merchant/programs',
    { params: { id } },
  );
  return data.program;
}

/** Every program write answers with the program as saved. */
export async function sendProgramAction(input: ProgramAction) {
  const { data } = await buildClient().post<{ program: ProgramDetail }>(
    '/api/v1/merchant/programs',
    input,
  );
  return data.program;
}

/** Which form fields the server refused, and why. */
export function extractFieldErrors(err: unknown): FormFields {
  if (!axios.isAxiosError(err)) return {};
  return (
    (err.response?.data as { error?: { fields?: FormFields } })?.error
      ?.fields ?? {}
  );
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

/** The branch the next scan action is recorded against (sent only when one is chosen). */
function branchParam() {
  const branchId = useLoyaltyAuth.getState().branchId;
  return branchId ? { branchId } : {};
}

export function makeIdempotencyKey(prefix = 'app'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

type CustomerLookup = Extract<ScanLookupResponse, { kind: 'customer' }>;

/** Every write action can send back the refreshed customer, so a QR never has to be re-scanned. */
export type ScanActionResponse = {
  duplicate?: boolean;
  summary?: string;
  message?: string;
  rewardName?: string;
  raunPoints?: number | null;
  lookup?: ScanLookupResponse;
};

export function refreshedCustomer(
  res: ScanActionResponse,
): CustomerLookup | null {
  return res.lookup?.kind === 'customer' ? res.lookup : null;
}

export async function awardLoyaltyPurchase(input: {
  membershipId: string;
  customerId?: string;
  purchaseCents?: number | null;
  quantity?: number | null;
}) {
  const { data } = await buildClient().post<ScanActionResponse>(
    '/api/v1/merchant/scan',
    {
      action: 'award',
      membershipId: input.membershipId,
      customerId: input.customerId,
      ...branchParam(),
      ...(input.purchaseCents !== undefined && input.purchaseCents !== null
        ? { purchaseCents: input.purchaseCents }
        : {}),
      ...(input.quantity !== undefined && input.quantity !== null
        ? { quantity: input.quantity }
        : {}),
      idempotencyKey: makeIdempotencyKey('award'),
    },
  );
  return data;
}

export async function redeemLoyaltyReward(input: {
  membershipId: string;
  rewardId: string;
  customerId?: string;
}) {
  const { data } = await buildClient().post<ScanActionResponse>(
    '/api/v1/merchant/scan',
    {
      action: 'redeem',
      membershipId: input.membershipId,
      rewardId: input.rewardId,
      customerId: input.customerId,
      ...branchParam(),
      idempotencyKey: makeIdempotencyKey('redeem'),
    },
  );
  return data;
}

export async function redeemLoyaltyVoucher(code: string, customerId?: string) {
  const { data } = await buildClient().post<ScanActionResponse>(
    '/api/v1/merchant/scan',
    { action: 'voucher', code, customerId, ...branchParam() },
  );
  return data;
}

export async function applyLoyaltyCashback(input: {
  membershipId: string;
  amountCents: number;
  customerId?: string;
}) {
  const { data } = await buildClient().post<ScanActionResponse>(
    '/api/v1/merchant/scan',
    {
      action: 'cashback',
      membershipId: input.membershipId,
      amountCents: input.amountCents,
      customerId: input.customerId,
      ...branchParam(),
    },
  );
  return data;
}

export async function enrollLoyaltyCustomer(input: {
  customerId: string;
  programId: string;
}) {
  const { data } = await buildClient().post<
    ScanActionResponse & { alreadyMember?: boolean }
  >('/api/v1/merchant/scan', {
    action: 'enroll',
    customerId: input.customerId,
    programId: input.programId,
  });
  return data;
}

export async function reverseLoyaltyTransaction(
  transactionId: string,
  reason: string,
  customerId?: string,
) {
  const { data } = await buildClient().post<ScanActionResponse>(
    '/api/v1/merchant/scan',
    { action: 'reverse', transactionId, reason, customerId },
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

type OwnerLoyaltySso = {
  token: string;
  phone: string;
  merchantId?: string | null;
};

export async function exchangeOwnerLoyaltySso(
  appToken: string,
  locale: 'en' | 'ms',
): Promise<OwnerLoyaltySso | null> {
  if (!appToken) return null;
  try {
    const base = API_BASE_URL.replace(/\/+$/, '');
    const { data } = await axios.post<{
      data?: { token?: string; phone?: string; merchantId?: string | null };
      token?: string;
      phone?: string;
      merchantId?: string | null;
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
      // The portal names the business this Raun account is; one phone can own several.
      return {
        token: payload.token,
        phone: payload.phone,
        merchantId: payload.merchantId ?? null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

let inFlightSso: Promise<OwnerLoyaltySso | null> | null = null;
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
