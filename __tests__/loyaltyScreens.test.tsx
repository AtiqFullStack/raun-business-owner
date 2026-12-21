jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => void) =>
    require('react').useEffect(effect, [effect]),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock(
  'lucide-react-native',
  () =>
    new Proxy({}, { get: (_, k) => (k === '__esModule' ? true : () => null) }),
);
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
}));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: ({ children }: any) => children,
  Path: () => null,
  Rect: () => null,
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('../src/components/DatePicker', () => () => null);
const mockToast = jest.fn();
jest.mock('../src/store/useToast', () => ({
  useToast: (pick: any) => pick({ showToast: mockToast }),
}));
const mockSearch = jest.fn();
const mockDetails = jest.fn();
jest.mock('../src/services/ownerPlacesService', () => {
  const places = {
    search: (...a: unknown[]) => mockSearch(...a),
    details: (...a: unknown[]) => mockDetails(...a),
  };
  return { useOwnerPlacesService: () => places };
});
jest.mock('../src/services/loyaltyManageService');
jest.mock('../src/services/loyaltyService', () => ({
  reverseLoyaltyTransaction: jest.fn(),
  ensureOwnerLoyaltySession: jest.fn(),
  isLoyaltyUnauthorized: () => false,
  extractLoyaltyError: (e: any) => e?.message ?? 'error',
  extractFieldErrors: (e: any) => e?.fields ?? {},
}));

import React from 'react';
import { FlatList, Text, TextInput } from 'react-native';
import { useConfirm } from '../src/store/useConfirm';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import Select from '../src/components/Select';
import * as api from '../src/services/loyaltyManageService';
import { reverseLoyaltyTransaction } from '../src/services/loyaltyService';
import { useLanguage } from '../src/store/useLanguage';
import { loyaltyScreenFor } from '../src/utils/loyalty';
import LoyaltyAnalytics from '../src/pages/loyalty/LoyaltyAnalytics';
import LoyaltyBranches from '../src/pages/loyalty/LoyaltyBranches';
import LoyaltyBusinessProfile from '../src/pages/loyalty/LoyaltyBusinessProfile';
import LoyaltyCampaignForm from '../src/pages/loyalty/LoyaltyCampaignForm';
import LoyaltyCampaigns from '../src/pages/loyalty/LoyaltyCampaigns';
import LoyaltyCheckout from '../src/pages/loyalty/LoyaltyCheckout';
import LoyaltyInvoice from '../src/pages/loyalty/LoyaltyInvoice';
import LoyaltyNotifications from '../src/pages/loyalty/LoyaltyNotifications';
import LoyaltyPrograms from '../src/pages/loyalty/LoyaltyPrograms';
import LoyaltySettlement from '../src/pages/loyalty/LoyaltySettlement';
import LoyaltyStaff from '../src/pages/loyalty/LoyaltyStaff';
import LoyaltySubscription from '../src/pages/loyalty/LoyaltySubscription';
import LoyaltyTransactions from '../src/pages/loyalty/LoyaltyTransactions';

const m = api as jest.Mocked<typeof api>;
const at = '2027-01-31T20:00:00.000Z'; // already 1 February in Brunei
const tx = (id: string, extra: object = {}) => ({
  id,
  type: 'EARN',
  source: 'APP',
  pointsDelta: 12,
  stampsDelta: 0,
  visitsDelta: 0,
  spendDeltaCents: 0,
  cashbackDeltaCents: 0,
  purchaseAmountCents: 1250,
  customerName: `Customer ${id}`,
  customerPhone: '+6738000000',
  programName: 'Kopi Card',
  rewardName: null,
  branchName: null,
  staffName: 'Aminah',
  reversed: false,
  reversible: true,
  createdAt: at,
  ...extra,
});
const txPage = (extra: object = {}) => ({
  total: 1,
  page: 1,
  hasMore: false,
  canReverse: true,
  filters: { branches: [], programs: [{ id: 'p1', name: 'Kopi Card' }] },
  items: [tx('a')],
  ...extra,
});
const plan = (id: string, extra: object = {}) => ({
  id,
  name: id,
  description: null,
  priceCents: 2900,
  interval: 'MONTHLY' as const,
  features: ['Unlimited scans'],
  current: false,
  upgrade: true,
  trialDays: null,
  ...extra,
});
const billing = (extra: object = {}) => ({
  state: 'ACTIVE',
  live: true,
  planName: 'Basic',
  currentPeriodEnd: at,
  daysRemaining: 12,
  graceEndsAt: null,
  graceDays: 7,
  autoRenew: true,
  pendingPlanName: null,
  plans: [plan('Basic', { current: true }), plan('Pro')],
  openPayment: null,
  invoices: [],
  payments: [],
  ...extra,
});
const checkout = (extra: object = {}) => ({
  id: 'pay1',
  kind: 'SUBSCRIPTION',
  status: 'PENDING',
  amountCents: 2900,
  creditCents: 0,
  method: null,
  reference: null,
  failureReason: null,
  completedAt: null,
  merchantName: 'Kopi Kita',
  planName: 'Pro',
  test: true,
  methods: ['CARD', 'BANK_TRANSFER', 'E_WALLET'],
  invoice: {
    id: 'inv1',
    number: 'INV-1',
    description: 'Pro plan',
    status: 'PENDING',
    periodStart: at,
    periodEnd: at,
  },
  ...extra,
});
const campaign = (extra: object = {}) => ({
  id: 'c1',
  status: 'DRAFT',
  phase: 'DRAFT',
  fields: { type: 'FLASH', name: 'Flash', multiplier: '3', daysOfWeek: '' },
  stats: {
    uses: 0,
    customers: 0,
    points: 0,
    stamps: 0,
    vouchersIssued: 0,
    vouchersUsed: 0,
  },
  ...extra,
});
const options = {
  programs: [{ id: 'p1', name: 'Kopi Card', type: 'STAMP' }],
  rewards: [],
  tiers: [],
};
const team = {
  canGrantFullAccess: false,
  branches: [{ id: 'b1', name: 'Gadong' }],
  items: [
    {
      id: 's1',
      name: 'Aminah',
      phone: '+6738000001',
      role: 'SCANNER',
      branchId: null,
      scans30: 3,
      addedAt: at,
      editable: true,
    },
  ],
};
const branches = {
  items: [
    {
      id: 'b1',
      active: true,
      staff: 1,
      earned30: 2,
      redeemed30: 0,
      fields: { name: 'Gadong', address: '', district: '', phone: '' },
    },
  ],
};
const profile = {
  fields: {
    name: 'Kopi Kita',
    categoryId: 'food',
    description: '',
    phone: '',
    email: '',
    address: '',
    district: '',
  },
  subTypes: ['Cafe'],
  logoUrl: null,
  categories: [
    { id: 'food', name: 'Food', subTypeLabel: 'Cuisine', subTypes: ['Cafe'] },
    { id: 'shop', name: 'Shop', subTypeLabel: '', subTypes: [] },
  ],
  join: { url: 'https://x/join/1', size: 25, path: 'M0 0h1v1z' },
};
const totals = {
  periodStart: at,
  pointsIssued: 1000,
  issuanceFeeCents: 1000,
  redemptions: 1,
  redemptionValueCents: 500,
  netCents: 500,
};

let tree: ReactTestRenderer;
const navigation = {
  goBack: jest.fn(),
  navigate: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  popTo: jest.fn(),
} as any;
const mount = (Screen: any, params?: object) =>
  act(async () => {
    tree = create(<Screen navigation={navigation} route={{ params }} />);
  });
const textOf = (node: any): string =>
  typeof node === 'string' ? node : (node?.children ?? []).map(textOf).join('');
const page = () => tree.root.findAllByType(Text).map(textOf).join('\n');
const button = (label: string) => {
  const found = tree.root.findAll(
    n =>
      typeof n.props.onPress === 'function' &&
      (n.props.accessibilityLabel === label ||
        n.findAllByType(Text).some(x => textOf(x) === label)),
  );
  return found[found.length - 1];
};
const tap = (label: string) =>
  act(async () => {
    await button(label).props.onPress();
  });
const input = (label: string) =>
  tree.root
    .findAllByType(TextInput)
    .find(n => n.props.accessibilityLabel === label)!;
const choose = (label: string, value: string) =>
  act(async () =>
    tree.root
      .findAllByType(Select)
      .find(n => n.props.label === label)!
      .props.onChange(value),
  );
/** Answers the confirmation that is open, as the owner would. */
/** Taps the main button of the confirm dialog that is open. */
const confirm = () =>
  act(async () => {
    expect(useConfirm.getState().request).not.toBeNull();
    useConfirm.getState().answer(true);
    await Promise.resolve();
  });

beforeEach(() => {
  jest.clearAllMocks();
  useConfirm.getState().answer(false);
  m.fetchPrograms.mockResolvedValue({
    items: [
      {
        id: 'p1',
        name: 'Kopi Card',
        type: 'STAMP',
        status: 'ACTIVE',
        color: null,
        logoUrl: null,
        startsAt: null,
        endsAt: at,
        members: 4,
        rewards: 1,
      },
    ],
  });
  m.fetchTransactions.mockResolvedValue(txPage());
  m.fetchCampaigns.mockResolvedValue({
    items: [
      {
        id: 'c1',
        name: 'Flash',
        type: 'FLASH',
        phase: 'LIVE',
        programName: null,
        rewardName: null,
        multiplier: 3,
        bonusPoints: 0,
        bonusStamps: 0,
        startsAt: at,
        endsAt: null,
        startHour: 14,
        endHour: 17,
        uses: 2,
      },
    ],
  });
  m.fetchCampaign.mockResolvedValue({ campaign: null, options });
  m.fetchBilling.mockResolvedValue(billing());
  m.fetchCheckout.mockResolvedValue(checkout());
  m.fetchInvoice.mockResolvedValue({
    id: 'inv1',
    number: 'INV-1',
    description: 'Pro plan',
    amountCents: 2900,
    status: 'PAID',
    issuedAt: at,
    dueAt: null,
    paidAt: at,
    periodStart: at,
    periodEnd: at,
    paymentMethod: 'Card',
    paymentRef: 'TEST-1',
    billedTo: { name: 'Kopi Kita', address: null, email: null, phone: null },
  });
  m.fetchNotices.mockResolvedValue({
    unread: 1,
    items: [
      {
        id: 'n1',
        title: 'Plan ends soon',
        body: 'Renew it',
        link: '/merchant/subscription',
        createdAt: at,
        read: false,
      },
    ],
  });
  m.fetchAnalytics.mockResolvedValue({
    days: 30,
    customers: {
      totalMembers: 1200,
      newMembers: 1,
      activeMembers: 1,
      returningCustomers: 1,
    },
    loyalty: {
      pointsIssued: 1,
      pointsRedeemed: 1,
      stampsIssued: 1,
      stampsRedeemed: 1,
      rewardsRedeemed: 1,
      vouchersIssued: 1,
      cashbackIssuedCents: 100,
      cashbackUsedCents: 0,
    },
    rates: {
      redemptionRate: 0,
      repeatCustomerRate: 0.5,
      retentionRate: 0.25,
      avgVisits: 1.5,
      avgSpendCents: 1250,
    },
    series: [
      { label: '1 Jan', visits: 2, members: 0, redemptions: 0, spend: 0 },
      { label: '2 Jan', visits: 5, members: 1, redemptions: 0, spend: 1250 },
    ],
    campaigns: [],
    topRewards: [{ id: 'r1', name: 'Free coffee', count: 2 }],
    tiers: [],
  });
  m.fetchTeam.mockResolvedValue(team);
  m.fetchBranches.mockResolvedValue(branches);
  m.fetchSettlement.mockResolvedValue({
    partner: true,
    feeCentsPerPoint: 0.5,
    current: totals,
    statements: [
      { ...totals, id: 'st', status: 'PAID', paidAt: at, paymentRef: 'X' },
    ],
  });
  m.fetchBusinessProfile.mockResolvedValue(profile);
});
afterEach(() => {
  act(() => tree.unmount());
  act(() => {
    useLanguage.setState({ language: 'en' });
  });
});

const SCREENS: Array<[string, any, object | undefined, string]> = [
  ['Programs', LoyaltyPrograms, undefined, 'Kopi Card'],
  ['Transactions', LoyaltyTransactions, undefined, 'Customer a'],
  ['Campaigns', LoyaltyCampaigns, undefined, 'Flash'],
  ['CampaignForm', LoyaltyCampaignForm, undefined, '2'],
  ['Subscription', LoyaltySubscription, undefined, 'Basic'],
  ['Checkout', LoyaltyCheckout, { paymentId: 'pay1' }, 'Kopi Kita'],
  ['Invoice', LoyaltyInvoice, { invoiceId: 'inv1' }, 'TEST-1'],
  ['Notifications', LoyaltyNotifications, undefined, 'Plan ends soon'],
  ['Analytics', LoyaltyAnalytics, undefined, '1,200'],
  ['Staff', LoyaltyStaff, undefined, 'Aminah'],
  ['Branches', LoyaltyBranches, undefined, 'Gadong'],
  ['Settlement', LoyaltySettlement, undefined, 'B$ 0.0050'],
  ['BusinessProfile', LoyaltyBusinessProfile, undefined, 'Cafe'],
];

test.each(SCREENS)(
  '%s shows its data in both languages, with every text translated',
  async (_, Screen, params, expected) => {
    for (const language of ['en', 'ms'] as const) {
      act(() => {
        useLanguage.setState({ language });
      });
      await mount(Screen, params);
      const text = page();
      expect(text).toContain(expected);
      expect(text).not.toMatch(/\b(lm|pf|web|loyalty|common|scan)\.[a-zA-Z]/);
      expect(text).not.toMatch(/undefined|NaN|\{\w+\}/);
      if (language === 'en') act(() => tree.unmount());
    }
  },
);

test.each([
  ['Programs', LoyaltyPrograms, 'fetchPrograms'],
  ['Transactions', LoyaltyTransactions, 'fetchTransactions'],
  ['Subscription', LoyaltySubscription, 'fetchBilling'],
  ['BusinessProfile', LoyaltyBusinessProfile, 'fetchBusinessProfile'],
] as const)(
  '%s ends in an error with a retry, never in endless loading',
  async (_, Screen, load) => {
    (m[load] as jest.Mock).mockRejectedValueOnce(new Error('No internet'));
    await mount(Screen);
    expect(page()).toContain('No internet');
    await tap('Retry');
    expect(page()).not.toContain('No internet');
  },
);

test('a payment is completed once on a double tap, with the chosen method', async () => {
  m.sendBilling.mockResolvedValue({ paymentId: null } as any);
  await mount(LoyaltyCheckout, { paymentId: 'pay1' });
  await choose('Payment method', 'E_WALLET');
  m.fetchCheckout.mockResolvedValue(checkout({ status: 'SUCCEEDED' }));
  const { onPress } = button('Mark B$ 29.00 as paid').props;
  await act(async () => {
    onPress();
    onPress();
  });
  expect(m.sendBilling).toHaveBeenCalledTimes(1);
  expect(m.sendBilling).toHaveBeenCalledWith({
    action: 'complete',
    paymentId: 'pay1',
    outcome: 'success',
    method: 'E_WALLET',
  });
  expect(page()).toContain('Payment successful');
  expect(button('Cancel this payment')).toBeUndefined();
});

test('a real gateway never shows the test buttons', async () => {
  m.fetchCheckout.mockResolvedValue(checkout({ test: false }));
  await mount(LoyaltyCheckout, { paymentId: 'pay1' });
  expect(page()).not.toContain('Mark');
});

test('changing the plan asks first, then opens the payment', async () => {
  m.sendBilling.mockResolvedValue({ paymentId: 'pay9' } as any);
  await mount(LoyaltySubscription);
  // The plan on is picked first, so there is nothing to change until another is picked.
  expect(page()).not.toContain('Upgrade to Pro');
  await tap('Pro');
  await tap('Upgrade to Pro');
  expect(m.sendBilling).not.toHaveBeenCalled();
  await confirm();
  expect(m.sendBilling).toHaveBeenCalledWith({
    action: 'changePlan',
    planId: 'Pro',
  });
  expect(navigation.navigate).toHaveBeenCalledWith('LoyaltyCheckout', {
    paymentId: 'pay9',
  });
});

test('older transactions are added below without repeating one', async () => {
  m.fetchTransactions
    .mockResolvedValueOnce(txPage({ total: 3, hasMore: true }))
    .mockResolvedValueOnce(
      txPage({ page: 2, items: [tx('a'), tx('b')], filters: null }),
    );
  await mount(LoyaltyTransactions);
  await act(async () => {
    await (tree.root.findByType(FlatList).props as any).onEndReached();
  });
  expect(m.fetchTransactions.mock.calls.map(c => c[1])).toEqual([1, 2]);
  expect(
    (tree.root.findByType(FlatList).props as any).data.map((x: any) => x.id),
  ).toEqual(['a', 'b']);
});

test('only reversible transactions can be reversed, after a confirmation', async () => {
  (reverseLoyaltyTransaction as jest.Mock).mockResolvedValue({ summary: 'ok' });
  m.fetchTransactions.mockResolvedValue(
    txPage({ items: [tx('a', { reversible: false })] }),
  );
  await mount(LoyaltyTransactions);
  expect(button('Reverse')).toBeUndefined();
  act(() => tree.unmount());
  m.fetchTransactions.mockResolvedValue(txPage());
  await mount(LoyaltyTransactions);
  await tap('Reverse');
  expect(reverseLoyaltyTransaction).not.toHaveBeenCalled();
  await confirm();
  expect((reverseLoyaltyTransaction as jest.Mock).mock.calls[0][0]).toBe('a');
  expect(m.fetchTransactions).toHaveBeenCalledTimes(3);
});

test('a campaign that was stored but could not start is not stored twice', async () => {
  const { AxiosError } = require('axios');
  const err = new AxiosError('No plan');
  err.response = { data: { data: { campaignId: 'c7' } } };
  m.saveCampaign.mockRejectedValueOnce(err);
  await mount(LoyaltyCampaignForm);
  await tap('Save and start');
  expect(m.saveCampaign.mock.calls[0][0].campaignId).toBeUndefined();
  m.saveCampaign.mockResolvedValue({ campaign: campaign({ id: 'c7' }) } as any);
  await tap('Save as draft');
  expect(m.saveCampaign.mock.calls[1][0].campaignId).toBe('c7');
});

test('a birthday campaign needs a reward and sends no hidden time rules', async () => {
  m.saveCampaign.mockRejectedValue({
    message: 'Fix',
    fields: { programId: 'Choose a program.' },
  });
  await mount(LoyaltyCampaignForm);
  await choose('Type', 'WEEKEND');
  await choose('Type', 'BIRTHDAY');
  expect(input('Campaign name').props.value).toBe('Birthday reward');
  await act(async () =>
    input('New reward name').props.onChangeText('Free drink'),
  );
  await tap('Save as draft');
  expect(m.saveCampaign.mock.calls[0][0].fields).toMatchObject({
    type: 'BIRTHDAY',
    rewardName: 'Free drink',
    daysOfWeek: '',
    multiplier: '1',
  });
  expect(page()).toContain('Choose a program.');
  expect(input('New reward name').props.value).toBe('Free drink');
});

test('adding staff keeps what was typed when refused, and hides roles they may not give', async () => {
  m.sendTeam.mockRejectedValue({
    message: 'Fix',
    fields: { phone: 'Enter a valid number.' },
  });
  await mount(LoyaltyStaff);
  await tap('Add staff');
  const roles = tree.root
    .findAllByType(Select)
    .find(n => n.props.label === 'Role')!.props.options;
  expect(roles.map((x: any) => x.value)).not.toContain('FULL_ACCESS');
  await act(async () => input('Name').props.onChangeText('Siti'));
  await tap('Add staff');
  expect(page()).toContain('Enter a valid number.');
  expect(input('Name').props.value).toBe('Siti');
});

test('removing staff and closing a branch ask first', async () => {
  m.sendTeam.mockResolvedValue(team as any);
  m.sendBranch.mockResolvedValue(branches as any);
  await mount(LoyaltyStaff);
  await tap('Remove');
  expect(m.sendTeam).not.toHaveBeenCalled();
  await confirm();
  expect(m.sendTeam).toHaveBeenCalledWith({ action: 'remove', staffId: 's1' });
  act(() => tree.unmount());
  await mount(LoyaltyBranches);
  await tap('Close branch');
  expect(m.sendBranch).not.toHaveBeenCalled();
  await confirm();
  expect(m.sendBranch).toHaveBeenCalledWith({
    action: 'toggle',
    branchId: 'b1',
  });
});

test('a new category starts without the old sub types', async () => {
  m.sendBusinessProfile.mockResolvedValue(profile as any);
  await mount(LoyaltyBusinessProfile);
  await choose('Category', 'shop');
  await tap('Save changes');
  expect(m.sendBusinessProfile.mock.calls[0][0]).toMatchObject({
    action: 'save',
    subTypes: [],
    fields: { categoryId: 'shop' },
  });
});

test('touching a chart column shows that day', async () => {
  await mount(LoyaltyAnalytics);
  await tap('2 Jan: 5');
  expect(page()).toMatch(/Visits\n5\n2 Jan/);
});

test('notices open the native page their link means', async () => {
  await mount(LoyaltyNotifications);
  await tap('Plan ends soon');
  expect(navigation.navigate).toHaveBeenCalledWith(
    'LoyaltySubscription',
    undefined,
  );
  expect(loyaltyScreenFor('/merchant/subscription/checkout/x1')).toEqual({
    name: 'LoyaltyCheckout',
    params: { paymentId: 'x1' },
  });
  expect(loyaltyScreenFor('https://elsewhere.example')).toBeNull();
});

test('with no plan yet, the free trial starts from the picked plan', async () => {
  m.fetchBilling.mockResolvedValue(
    billing({
      state: 'NONE',
      live: false,
      planName: null,
      currentPeriodEnd: null,
      plans: [
        plan('Monthly', {
          interval: 'MONTHLY',
          priceCents: 2900,
          trialDays: 14,
        }),
        plan('Annual', {
          interval: 'ANNUAL',
          priceCents: 29000,
          trialDays: 14,
        }),
      ],
    }),
  );
  m.sendBilling.mockResolvedValue({} as any);
  await mount(LoyaltySubscription);
  expect(page()).toContain('Try loyalty free for 14 days');
  expect(page()).toContain('B$ 24.17 a month · save 17%');
  await tap('Annual');
  await tap('Start 14-day free trial');
  expect(m.sendBilling).toHaveBeenCalledWith({
    action: 'subscribe',
    planId: 'Annual',
  });
});

test.each([
  ['TRIAL', 'Pay for Basic now'],
  ['GRACE', 'Renew now'],
  ['EXPIRED', 'Renew now'],
])('in %s the plan can be paid', async (state, label) => {
  m.fetchBilling.mockResolvedValue(billing({ state }));
  m.sendBilling.mockResolvedValue({ paymentId: 'pay2' } as any);
  await mount(LoyaltySubscription);
  await tap(label);
  expect(m.sendBilling).toHaveBeenCalledWith({ action: 'renew' });
  expect(navigation.navigate).toHaveBeenCalledWith('LoyaltyCheckout', {
    paymentId: 'pay2',
  });
});

describe('address from Google', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const typeAddress = async (value: string) => {
    await act(async () => input('Address').props.onChangeText(value));
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
  };

  test('choosing a place fills the address, district and map position', async () => {
    m.sendBranch.mockResolvedValue(branches as any);
    mockSearch.mockResolvedValue([{ placeId: 'g1', label: 'Pekan Tutong' }]);
    mockDetails.mockResolvedValue({
      address: 'Pekan Tutong, Brunei',
      district: 'Tutong',
      city: 'Tutong',
      area: 'Tutong',
      coordinates: { latitude: 4.8, longitude: 114.65 },
    });
    await mount(LoyaltyBranches);
    await tap('Edit');
    await typeAddress('Pekan');
    await tap('Pekan Tutong');
    expect(input('District').props.value).toBe('Tutong');
    await tap('Save');
    expect(m.sendBranch.mock.calls[0][0]).toMatchObject({
      action: 'save',
      branchId: 'b1',
      fields: {
        name: 'Gadong',
        address: 'Pekan Tutong, Brunei',
        district: 'Tutong',
        lat: '4.8',
        lng: '114.65',
      },
    });
    expect(mockSearch).toHaveBeenCalledTimes(1);
  });

  test('when Google fails the address can still be typed and saved', async () => {
    m.sendBusinessProfile.mockResolvedValue(profile as any);
    mockSearch.mockRejectedValue(new Error('Google says: enable Billing'));
    await mount(LoyaltyBusinessProfile);
    await typeAddress('Simpang 88, Kiulap');
    expect(page()).toContain('Google says: enable Billing');
    await act(async () => input('District').props.onChangeText('Kiulap'));
    await tap('Save changes');
    const sent = m.sendBusinessProfile.mock.calls[0][0] as any;
    expect(sent.fields).toMatchObject({
      address: 'Simpang 88, Kiulap',
      district: 'Kiulap',
    });
    expect(sent.fields).not.toHaveProperty('lat');
  });
});
