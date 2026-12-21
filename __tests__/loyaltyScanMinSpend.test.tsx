jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock(
  'lucide-react-native',
  () =>
    new Proxy({}, { get: (_, k) => (k === '__esModule' ? true : () => null) }),
);
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('../src/components/CommonHeader', () => () => null);
jest.mock('../src/components/QrScannerModal', () => () => null);
const mockToast = jest.fn();
jest.mock('../src/store/useToast', () => ({
  useToast: (pick: any) => pick({ showToast: mockToast }),
}));
const mockLookup = jest.fn();
const mockAward = jest.fn();
jest.mock('../src/services/loyaltyService', () => ({
  applyLoyaltyCashback: jest.fn(),
  awardLoyaltyPurchase: (...a: unknown[]) => mockAward(...a),
  enrollLoyaltyCustomer: jest.fn(),
  extractLoyaltyError: (e: any) => e?.message ?? 'error',
  fetchMerchantSummary: jest.fn(async () => ({ branches: [] })),
  isLoyaltyUnauthorized: () => false,
  lookupLoyaltyScan: (...a: unknown[]) => mockLookup(...a),
  redeemLoyaltyReward: jest.fn(),
  redeemLoyaltyVoucher: jest.fn(),
  refreshedCustomer: () => null,
}));

import React from 'react';
import { Text, TextInput, TouchableOpacity } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import LoyaltyScan from '../src/pages/loyalty/LoyaltyScan';

const customer = (minSpendCents: number) => ({
  kind: 'customer',
  customer: {
    id: 'u1',
    name: 'John',
    phone: '+91***950',
    memberCode: '4MYCS6JH',
  },
  preselectRewardId: null,
  memberships: [
    {
      id: 'm1',
      programId: 'p1',
      programName: 'Teh Tarik Stamp Card',
      programType: 'STAMP',
      itemLabel: null,
      status: 'ACTIVE',
      tierName: null,
      points: 0,
      stamps: 0,
      visits: 0,
      spendProgressCents: 0,
      cashbackBalanceCents: 0,
      progress: {
        current: 0,
        target: 8,
        unit: 'stamps',
        ratio: 0,
        remaining: 8,
      },
      needsAmount: minSpendCents > 0,
      minSpendCents,
      rewards: [],
      recent: [],
    },
  ],
  vouchers: [],
  joinable: [],
  raunPoints: null,
});

let tree: ReactTestRenderer;
const texts = () =>
  tree.root.findAllByType(Text).map(n => [].concat(n.props.children).join(''));
const shows = (s: string) => texts().some(x => x.includes(s));
const press = async (label: string) => {
  const btn = tree.root
    .findAllByType(TouchableOpacity)
    .find(b =>
      b
        .findAllByType(Text)
        .some(n => [].concat(n.props.children).join('') === label),
    );
  if (!btn) throw new Error(`no button ${label}`);
  await act(async () => {
    btn.props.onPress();
  });
};
const mount = async () => {
  const navigation = { navigate: jest.fn(), goBack: jest.fn() } as any;
  await act(async () => {
    tree = create(
      <LoyaltyScan
        navigation={navigation}
        route={
          {
            key: 's',
            name: 'LoyaltyScan',
            params: { initialCode: '4MYC-S6JH' },
          } as any
        }
      />,
    );
  });
};

beforeEach(() => {
  mockToast.mockClear();
  mockAward.mockReset();
  mockAward.mockResolvedValue({ message: 'Done' });
  mockLookup.mockReset();
});

test('a stamp card with a minimum spend asks for the bill and checks it first', async () => {
  mockLookup.mockResolvedValue(customer(300));
  await mount();
  expect(shows('at least B$ 3.00')).toBe(true);

  await press('Give 1 stamp');
  expect(mockAward).not.toHaveBeenCalled();
  expect(mockToast).toHaveBeenLastCalledWith(
    'Enter purchase amount in BND.',
    'error',
  );

  const bill = tree.root
    .findAllByType(TextInput)
    .find(i => i.props.placeholder === '0.00')!;
  await act(async () => bill.props.onChangeText('2'));
  await press('Give 1 stamp');
  expect(mockAward).not.toHaveBeenCalled();
  expect(mockToast).toHaveBeenLastCalledWith(
    'This program needs a bill of at least B$ 3.00.',
    'error',
  );

  await act(async () => bill.props.onChangeText('3.50'));
  await press('Give 1 stamp');
  expect(mockAward).toHaveBeenCalledTimes(1);
  expect(mockAward.mock.calls[0][0]).toMatchObject({
    purchaseCents: 350,
    quantity: 1,
  });
});

test('a stamp card with no minimum still gives stamps without a bill', async () => {
  mockLookup.mockResolvedValue(customer(0));
  await mount();
  expect(
    tree.root
      .findAllByType(TextInput)
      .some(i => i.props.placeholder === '0.00'),
  ).toBe(false);
  await press('Give 1 stamp');
  expect(mockAward).toHaveBeenCalledTimes(1);
});
