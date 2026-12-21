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
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('../src/components/DatePicker', () => () => null);
jest.mock('../src/components/Select', () => () => null);
jest.mock('../src/components/CommonHeader', () => () => null);
jest.mock('../src/store/useAuth', () => ({
  useAuth: { getState: () => ({ token: 'app-token' }) },
}));
const mockToast = jest.fn();
jest.mock('../src/store/useToast', () => ({
  useToast: (pick: any) => pick({ showToast: mockToast }),
}));
const mockClear = jest.fn();
jest.mock('../src/store/useLoyaltyAuth', () => ({
  useLoyaltyAuth: { getState: () => ({ clearLoyaltySession: mockClear }) },
}));
const mockFetch = jest.fn();
const mockSend = jest.fn();
const mockEnsure = jest.fn();
jest.mock('../src/services/loyaltyService', () => ({
  fetchLoyaltyProgram: (...a: unknown[]) => mockFetch(...a),
  sendProgramAction: (...a: unknown[]) => mockSend(...a),
  ensureOwnerLoyaltySession: (...a: unknown[]) => mockEnsure(...a),
  isLoyaltyUnauthorized: (e: any) => e?.status === 401,
  extractLoyaltyError: (e: any) => e?.message ?? 'error',
  extractFieldErrors: (e: any) => e?.fields ?? {},
}));

import React from 'react';
import { Text, TextInput } from 'react-native';
import { useConfirm } from '../src/store/useConfirm';
import { launchImageLibrary } from 'react-native-image-picker';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import LoyaltyProgramForm from '../src/pages/loyalty/LoyaltyProgramForm';

const program = (extra: object = {}) => ({
  id: 'p1',
  type: 'STAMP',
  status: 'DRAFT',
  statusReason: null,
  fields: {
    type: 'STAMP',
    name: 'Coffee Card',
    stampsRequired: '10',
    primaryColor: '#123456',
    startsAt: '2027-01-01T10:30',
    allowLeave: 'true',
  },
  rewards: [
    {
      id: 'r1',
      name: 'Free coffee',
      type: 'FREE_PRODUCT',
      status: 'ACTIVE',
      redeemedCount: 0,
      fields: { name: 'Free coffee', type: 'FREE_PRODUCT', costStamps: '10' },
    },
  ],
  ...extra,
});
let tree: ReactTestRenderer;
const navigation = { goBack: jest.fn(), navigate: jest.fn(), push: jest.fn() };
const mount = (programId?: string) =>
  act(async () => {
    tree = create(
      <LoyaltyProgramForm
        navigation={navigation as any}
        route={{ params: programId ? { programId } : undefined } as any}
      />,
    );
  });
const input = (label: string) =>
  tree.root
    .findAllByType(TextInput)
    .find(n => n.props.accessibilityLabel === label);
const type = (label: string, value: string) =>
  act(async () => input(label)!.props.onChangeText(value));
const button = (label: string) =>
  tree.root.findAll(
    n =>
      typeof n.props.onPress === 'function' &&
      n.findAllByType(Text).some(x => x.props.children === label),
  )[0];
const tap = (label: string) => act(async () => button(label).props.onPress());
const shows = (text: string) =>
  tree.root.findAllByType(Text).some(n => n.props.children === text);

beforeEach(() => jest.clearAllMocks());
afterEach(() => act(async () => tree.unmount()));

test('creates a program once on a double tap, then offers rewards and publish', async () => {
  mockSend.mockResolvedValue(program());
  await mount();
  await tap('Points');
  expect(input('Stamps to complete the card')).toBeUndefined();
  await type('Points per BND 1 spent', '1,5');
  await type('Card title', 'Coffee Card');
  const { onPress } = button('Create program').props;
  await act(async () => {
    onPress();
    onPress();
  });
  expect(mockSend).toHaveBeenCalledTimes(1);
  const sent = mockSend.mock.calls[0][0];
  expect(sent.action).toBe('create');
  expect(sent.fields).toMatchObject({
    type: 'POINTS',
    name: 'Coffee Card',
    pointsPerUnit: '1.5',
  });
  expect(sent.fields).not.toHaveProperty('stampsRequired');
  expect(shows('Publish')).toBe(true);
  expect(shows('Free coffee')).toBe(true);
});

test('shows refused fields and keeps what was typed', async () => {
  mockSend.mockRejectedValue({
    message: 'Please fix the highlighted fields.',
    fields: { name: 'Give the card a title.' },
  });
  await mount();
  await type('Card title', 'x');
  await tap('Create program');
  expect(shows('Give the card a title.')).toBe(true);
  expect(input('Card title')!.props.value).toBe('x');
  expect(shows('Publish')).toBe(false);
});

test('publishing saves unsaved edits first, and keeps the schedule', async () => {
  mockFetch.mockResolvedValue(program());
  mockSend.mockImplementation(async (a: any) =>
    program({ status: a.action === 'status' ? 'ACTIVE' : 'DRAFT' }),
  );
  await mount('p1');
  await type('Card title', 'New name');
  await tap('Publish');
  expect(mockSend.mock.calls.map(c => c[0].action)).toEqual([
    'update',
    'status',
  ]);
  expect(mockSend.mock.calls[0][0].fields.name).toBe('New name');
  expect(mockSend.mock.calls[0][0].fields.startsAt).toBe('2027-01-01T10:30');
  expect(mockSend.mock.calls[1][0].op).toBe('activate');
  expect(shows('Pause program')).toBe(true);
});

test('a failed save stops the publish', async () => {
  mockFetch.mockResolvedValue(program());
  mockSend.mockRejectedValue({ message: 'No', fields: {} });
  await mount('p1');
  await type('Card title', 'x');
  await tap('Publish');
  expect(mockSend).toHaveBeenCalledTimes(1);
});

test('a reward needs its cost, and a voucher its value', async () => {
  mockFetch.mockResolvedValue(program());
  mockSend.mockResolvedValue(program());
  await mount('p1');
  await tap('+ Add reward');
  await type('Reward name', 'BND 5 off');
  await tap('Discount voucher');
  await tap('Save reward');
  expect(mockSend).not.toHaveBeenCalled();
  expect(shows('Enter a number above 0.')).toBe(true);
  await type('Stamps needed', '5');
  await type('Voucher value (BND)', '5');
  await tap('Save reward');
  expect(mockSend).toHaveBeenCalledWith({
    action: 'reward',
    programId: 'p1',
    rewardId: undefined,
    fields: {
      name: 'BND 5 off',
      type: 'DISCOUNT_VOUCHER',
      quantity: '',
      voucherValue: '5',
      costStamps: '5',
      description: '',
      terms: '',
      validFrom: '',
      expiresAt: '',
      voucherValidityDays: '30',
      dailyLimit: '',
      monthlyLimit: '',
    },
  });
});

test('an expired session is renewed and the save retried', async () => {
  mockSend
    .mockRejectedValueOnce({ status: 401 })
    .mockResolvedValueOnce(program());
  mockEnsure.mockResolvedValue({ token: 't', phone: '1' });
  await mount();
  await type('Card title', 'Coffee Card');
  await tap('Create program');
  expect(mockClear).toHaveBeenCalled();
  expect(mockSend).toHaveBeenCalledTimes(2);
  expect(shows('Publish')).toBe(true);
});

test('a refused save keeps what was typed, marks the field and shows its helper text', async () => {
  mockSend.mockRejectedValue({
    message: 'Please fix the highlighted fields.',
    fields: { stampsRequired: 'Choose 2–50 stamps.' },
  });
  await mount();
  await type('Card title', 'Kopi Card');
  await type('Stamps to complete the card', '99');
  await tap('Create program');
  expect(input('Card title')!.props.value).toBe('Kopi Card');
  expect(input('Stamps to complete the card')!.props.value).toBe('99');
  expect(shows('Choose 2–50 stamps.')).toBe(true);
  expect(shows('Choose 2 to 50. One stamp for each purchase.')).toBe(true);
  await type('Stamps to complete the card', '9');
  expect(shows('Choose 2–50 stamps.')).toBe(false);
});

test('a refused reward limit opens the options it is hidden in', async () => {
  mockFetch.mockResolvedValue(program());
  mockSend.mockRejectedValue({
    message: 'No',
    fields: { dailyLimit: 'Too high.' },
  });
  await mount('p1');
  await tap('Free coffee');
  expect(input('Limit per day (optional)')).toBeUndefined();
  await tap('Save reward');
  expect(shows('Too high.')).toBe(true);
});

test('a new logo is sent once, and a removed one is marked for removal', async () => {
  mockFetch.mockResolvedValue(program({ logoUrl: '/api/files/a.png' }));
  mockSend.mockResolvedValue(program({ logoUrl: '/api/files/b.png' }));
  (launchImageLibrary as jest.Mock).mockResolvedValue({
    assets: [{ base64: 'QUJD', type: 'image/png' }],
  });
  await mount('p1');
  await act(async () =>
    tree.root
      .findAll(
        n =>
          n.props.accessibilityLabel === 'Card logo' &&
          typeof n.props.onPress === 'function',
      )[0]
      .props.onPress(),
  );
  await tap('Save changes');
  expect(mockSend.mock.calls[0][0].images).toEqual({
    logo: 'data:image/png;base64,QUJD',
  });
  await tap('Save changes');
  expect(mockSend.mock.calls[1][0]).not.toHaveProperty('images');
  await tap('Remove');
  await tap('Save changes');
  expect(mockSend.mock.calls[2][0].fields.removeLogo).toBe('on');
});

test('tiers are for points programs; archive asks first; a copy opens on its own', async () => {
  mockFetch.mockResolvedValue(program());
  await mount('p1');
  expect(shows('Member tiers')).toBe(false);
  await tap('Archive');
  expect(useConfirm.getState().request?.title).toBe('Archive');
  act(() => useConfirm.getState().answer(false));
  expect(mockSend).not.toHaveBeenCalled();
  mockSend.mockResolvedValue(program({ id: 'p2', status: 'DRAFT' }));
  await tap('Duplicate');
  expect(navigation.push).toHaveBeenCalledWith('LoyaltyProgramForm', {
    programId: 'p2',
  });
  await act(async () => tree.unmount());

  mockSend.mockClear();
  mockFetch.mockResolvedValue(program({ type: 'POINTS', tiers: [] }));
  mockSend.mockResolvedValue(program({ type: 'POINTS', tiers: [] }));
  await mount('p1');
  await tap('Add tier');
  await type('Tier name', 'Gold');
  await type('Points to reach it', '500');
  await type('Earns points at (1 to 5×)', '1,5');
  await tap('Save tier');
  expect(mockSend.mock.calls[0][0]).toMatchObject({
    action: 'tier',
    programId: 'p1',
    fields: { name: 'Gold', minPoints: '500', pointsMultiplier: '1.5' },
  });
});

test('an archived program can be published straight away, or restored as paused', async () => {
  mockFetch.mockResolvedValue(program({ status: 'ARCHIVED' }));
  mockSend.mockResolvedValue(program({ status: 'ACTIVE' }));
  await mount('p1');
  expect(shows('Archived')).toBe(true);
  expect(shows('Restore as paused')).toBe(true);
  await tap('Publish');
  expect(mockSend).toHaveBeenCalledWith(
    expect.objectContaining({
      action: 'status',
      programId: 'p1',
      op: 'activate',
    }),
  );
});

test('a reward can be any kind the portal offers; occasion kinds have no counter cost', async () => {
  mockFetch.mockResolvedValue(program());
  mockSend.mockResolvedValue(program());
  await mount('p1');
  await tap('+ Add reward');
  for (const kind of [
    'Free item',
    'Discount voucher',
    'Special gift',
    'Welcome',
    'Birthday',
    'Anniversary',
  ])
    expect(shows(kind)).toBe(true);
  expect(shows('Tier upgrade')).toBe(false);
  await type('Reward name', 'Free birthday drink');
  await tap('Birthday');
  expect(shows('Stamps needed')).toBe(false);
  await tap('Save reward');
  expect(mockSend.mock.calls[0][0]).toMatchObject({
    action: 'reward',
    fields: { name: 'Free birthday drink', type: 'BIRTHDAY' },
  });
});

test('voucher life is always shown; a reward with a limit opens with its options shown', async () => {
  const limited = {
    id: 'r1',
    name: 'Free coffee',
    type: 'FREE_PRODUCT',
    status: 'ACTIVE',
    redeemedCount: 0,
    fields: {
      name: 'Free coffee',
      type: 'FREE_PRODUCT',
      costStamps: '10',
      dailyLimit: '1',
      voucherValidityDays: '30',
    },
  };
  mockFetch.mockResolvedValue(program({ rewards: [limited] }));
  await mount('p1');
  await tap('+ Add reward');
  expect(shows('Voucher valid for (days)')).toBe(true);
  expect(shows('Limit per day (optional)')).toBe(false);
  await tap('More options');
  expect(shows('Limit per day (optional)')).toBe(true);
  await tap('Free coffee');
  expect(input('Limit per day (optional)')?.props.value).toBe('1');
});
