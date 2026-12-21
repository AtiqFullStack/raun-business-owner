import {
  buildClient,
  type FormFields,
  type FormImages,
} from './loyaltyService';

/** The loyalty management pages: each one reads and writes its own `/api/v1/merchant/<section>`. */
type Section =
  | 'programs'
  | 'transactions'
  | 'campaigns'
  | 'billing'
  | 'notifications'
  | 'analytics'
  | 'staff'
  | 'branches'
  | 'settlement'
  | 'profile';

async function read<T>(section: Section, params?: Record<string, unknown>) {
  const { data } = await buildClient().get<T>(`/api/v1/merchant/${section}`, {
    params,
  });
  return data;
}

async function write<T>(section: Section, body: object, timeout?: number) {
  const { data } = await buildClient().post<T & { message?: string | null }>(
    `/api/v1/merchant/${section}`,
    body,
    timeout ? { timeout } : undefined,
  );
  return data;
}

// ───────────── Programs ─────────────

export type ProgramItem = {
  id: string;
  name: string;
  type: string;
  status: string;
  color: string | null;
  logoUrl: string | null;
  startsAt: string | null;
  endsAt: string | null;
  members: number;
  rewards: number;
};
export const fetchPrograms = (archived: boolean) =>
  read<{ items: ProgramItem[] }>(
    'programs',
    archived ? { archived: 1 } : undefined,
  );

// ───────────── Transactions ─────────────

export type TxItem = {
  id: string;
  type: string;
  source: string;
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
  branchName: string | null;
  staffName: string | null;
  reversed: boolean;
  reversible: boolean;
  createdAt: string;
};
export type TxFilters = {
  q?: string;
  type?: string;
  program?: string;
  branch?: string;
  from?: string;
  to?: string;
};
export type TxPage = {
  total: number;
  page: number;
  hasMore: boolean;
  canReverse: boolean;
  filters: {
    branches: Array<{ id: string; name: string; active: boolean }>;
    programs: Array<{ id: string; name: string }>;
  } | null;
  items: TxItem[];
};
export const fetchTransactions = (filters: TxFilters, page: number) =>
  read<TxPage>('transactions', {
    ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
    page,
  });

// ───────────── Campaigns ─────────────

export type CampaignItem = {
  id: string;
  name: string;
  type: string;
  phase: string;
  programName: string | null;
  rewardName: string | null;
  multiplier: number;
  bonusPoints: number;
  bonusStamps: number;
  startsAt: string;
  endsAt: string | null;
  startHour: number | null;
  endHour: number | null;
  uses: number;
};
export type CampaignDetail = {
  id: string;
  status: string;
  phase: string;
  fields: FormFields;
  stats: {
    uses: number;
    customers: number;
    points: number;
    stamps: number;
    vouchersIssued: number;
    vouchersUsed: number;
  };
};
export type CampaignOptions = {
  programs: Array<{ id: string; name: string; type: string }>;
  rewards: Array<{ id: string; name: string; type: string; programId: string }>;
  tiers: Array<{ id: string; name: string; programName: string }>;
};
export const fetchCampaigns = (archived: boolean) =>
  read<{ items: CampaignItem[] }>(
    'campaigns',
    archived ? { archived: 1 } : undefined,
  );
export const fetchCampaign = (id?: string) =>
  read<{ campaign: CampaignDetail | null; options: CampaignOptions }>(
    'campaigns',
    id ? { id } : { options: 1 },
  );
export const saveCampaign = (input: {
  campaignId?: string;
  activate: boolean;
  fields: FormFields;
}) =>
  write<{ campaign: CampaignDetail }>('campaigns', {
    action: 'save',
    ...input,
  });
export const setCampaignStatus = (
  campaignId: string,
  op: 'activate' | 'pause' | 'archive' | 'restore' | 'duplicate',
) =>
  write<{ campaign: CampaignDetail }>('campaigns', {
    action: 'status',
    campaignId,
    op,
  });

// ───────────── Plan, checkout and invoices ─────────────

export type Plan = {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  interval: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
  features: string[];
  current: boolean;
  upgrade: boolean;
  trialDays: number | null;
};
export type Billing = {
  state: string;
  live: boolean;
  planName: string | null;
  currentPeriodEnd: string | null;
  daysRemaining: number;
  graceEndsAt: string | null;
  graceDays: number;
  autoRenew: boolean;
  pendingPlanName: string | null;
  plans: Plan[];
  openPayment: {
    id: string;
    amountCents: number;
    invoiceNumber: string;
  } | null;
  invoices: Array<{
    id: string;
    number: string;
    description: string;
    amountCents: number;
    status: string;
    issuedAt: string;
    failureReason: string | null;
  }>;
  payments: Array<{
    id: string;
    description: string;
    invoiceNumber: string;
    amountCents: number;
    status: string;
    method: string | null;
    reference: string | null;
    createdAt: string;
  }>;
};
export type Checkout = {
  id: string;
  kind: string;
  status: string;
  amountCents: number;
  creditCents: number;
  method: string | null;
  reference: string | null;
  failureReason: string | null;
  completedAt: string | null;
  merchantName: string;
  planName: string | null;
  test: boolean;
  methods: string[];
  invoice: {
    id: string;
    number: string;
    description: string;
    status: string;
    periodStart: string | null;
    periodEnd: string | null;
  };
};
export type Invoice = {
  id: string;
  number: string;
  description: string;
  amountCents: number;
  status: string;
  issuedAt: string;
  dueAt: string | null;
  paidAt: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  paymentMethod: string | null;
  paymentRef: string | null;
  billedTo: {
    name: string;
    address: string | null;
    email: string | null;
    phone: string | null;
  };
};
export type BillingAction =
  | { action: 'subscribe' | 'changePlan'; planId: string }
  | { action: 'renew' | 'cancel' | 'reactivate' }
  | { action: 'payInvoice'; invoiceId: string }
  | {
      action: 'complete';
      paymentId: string;
      outcome: 'success' | 'fail';
      method?: string;
    }
  | { action: 'cancelPayment'; paymentId: string };
export const fetchBilling = () => read<Billing>('billing');
export const fetchCheckout = async (id: string) =>
  (await read<{ payment: Checkout }>('billing', { payment: id })).payment;
export const fetchInvoice = async (id: string) =>
  (await read<{ invoice: Invoice }>('billing', { invoice: id })).invoice;
/** A `paymentId` in the answer means a checkout is open and has to be paid. */
export const sendBilling = (input: BillingAction) =>
  write<{ paymentId: string | null }>('billing', input);

// ───────────── Notifications ─────────────

export type OwnerNotice = {
  id: string;
  title: string;
  body: string;
  link: string | null;
  createdAt: string;
  read: boolean;
};
export const fetchNotices = () =>
  read<{ unread: number; items: OwnerNotice[] }>('notifications');
export const markNoticesRead = () =>
  write<{ marked: number }>('notifications', {});

// ───────────── Analytics ─────────────

export type Analytics = {
  days: number;
  customers: {
    totalMembers: number;
    newMembers: number;
    activeMembers: number;
    returningCustomers: number;
  };
  loyalty: {
    pointsIssued: number;
    pointsRedeemed: number;
    stampsIssued: number;
    stampsRedeemed: number;
    rewardsRedeemed: number;
    vouchersIssued: number;
    cashbackIssuedCents: number;
    cashbackUsedCents: number;
  };
  rates: {
    redemptionRate: number;
    repeatCustomerRate: number;
    retentionRate: number;
    avgVisits: number;
    avgSpendCents: number;
  };
  series: Array<{
    label: string;
    visits: number;
    members: number;
    redemptions: number;
    spend: number;
  }>;
  campaigns: Array<{ id: string; name: string; participations: number }>;
  topRewards: Array<{ id: string; name: string; count: number }>;
  tiers: Array<{ label: string; value: number; color: string }>;
};
export const fetchAnalytics = (days: number) =>
  read<Analytics>('analytics', { days });

// ───────────── Staff and branches ─────────────

export type StaffMember = {
  id: string;
  name: string | null;
  phone: string;
  role: string;
  branchId: string | null;
  scans30: number;
  addedAt: string;
  editable: boolean;
};
export type Team = {
  canGrantFullAccess: boolean;
  branches: Array<{ id: string; name: string }>;
  items: StaffMember[];
};
export type TeamAction =
  | { action: 'add'; fields: FormFields }
  | { action: 'role'; staffId: string; role: string }
  | { action: 'branch'; staffId: string; branchId: string }
  | { action: 'remove'; staffId: string };
export const fetchTeam = () => read<Team>('staff');
export const sendTeam = (input: TeamAction) => write<Team>('staff', input);

export type Branches = {
  items: Array<{
    id: string;
    active: boolean;
    staff: number;
    earned30: number;
    redeemed30: number;
    fields: FormFields;
  }>;
};
export const fetchBranches = () => read<Branches>('branches');
export const sendBranch = (
  input:
    | { action: 'save'; branchId?: string; fields: FormFields }
    | { action: 'toggle'; branchId: string },
) => write<Branches>('branches', input);

// ───────────── Raun Points settlement ─────────────

type SettlementTotals = {
  periodStart: string;
  pointsIssued: number;
  issuanceFeeCents: number;
  redemptions: number;
  redemptionValueCents: number;
  /** Above zero: the business pays Raun. Below: Raun pays the business. */
  netCents: number;
};
export type Settlement = {
  partner: boolean;
  feeCentsPerPoint: number;
  current: SettlementTotals | null;
  statements: Array<
    SettlementTotals & {
      id: string;
      status: string;
      paidAt: string | null;
      paymentRef: string | null;
    }
  >;
};
export const fetchSettlement = () => read<Settlement>('settlement');

// ───────────── Business profile and join QR ─────────────

export type BusinessProfile = {
  fields: FormFields;
  subTypes: string[];
  logoUrl: string | null;
  categories: Array<{
    id: string;
    name: string;
    subTypeLabel: string;
    subTypes: string[];
  }>;
  join: { url: string; size: number; path: string };
};
export const fetchBusinessProfile = () => read<BusinessProfile>('profile');
export const sendBusinessProfile = (
  input:
    | {
        action: 'save';
        fields: FormFields;
        subTypes: string[];
        images?: FormImages;
      }
    | { action: 'newQr' },
) => write<BusinessProfile>('profile', input, 30000);
