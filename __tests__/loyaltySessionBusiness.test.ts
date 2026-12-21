// One phone can own several businesses: the loyalty session opens the business signed in to.
const mockStored: Record<string, string> = {};

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockStored[k] ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockStored[k] = v;
  }),
  removeItem: jest.fn(async (k: string) => {
    delete mockStored[k];
  }),
}));

jest.mock('axios', () => ({ post: jest.fn(), create: jest.fn(() => ({})) }));

jest.mock('../src/store/useAuth', () => {
  const { create } = require('zustand');
  return {
    useAuth: create(() => ({ token: 'app-token', user: { id: 'biz-teh' } })),
  };
});

import axios from 'axios';
import { ensureOwnerLoyaltySession } from '../src/services/loyaltyService';
import { useLoyaltyAuth } from '../src/store/useLoyaltyAuth';

const post = axios.post as jest.Mock;

beforeEach(() => {
  post.mockReset();
  useLoyaltyAuth.getState().clearLoyaltySession();
});

test('sign-in opens the merchant the portal names for this business', async () => {
  post.mockResolvedValue({
    data: { data: { token: 'tok', phone: '+6737123401', merchantId: 'merchant-teh' } },
  });
  const session = await ensureOwnerLoyaltySession('app-token');
  expect(session?.token).toBe('tok');
  expect(useLoyaltyAuth.getState().merchantId).toBe('merchant-teh');
  expect(useLoyaltyAuth.getState().ownerUserId).toBe('biz-teh');
});

test('a session saved by an older app version connects again once', async () => {
  mockStored['loyalty-auth-storage'] = JSON.stringify({
    version: 0,
    state: {
      loyaltyToken: 'old-token',
      loyaltyPhone: '+6737123401',
      merchantId: 'merchant-cafes',
      ownerUserId: 'biz-teh',
      portalUrl: 'https://owner.raunbn.com',
    },
  });
  await useLoyaltyAuth.persist.rehydrate();
  expect(useLoyaltyAuth.getState().loyaltyToken).toBeNull();
  expect(useLoyaltyAuth.getState().merchantId).toBeNull();

  post.mockResolvedValue({
    data: { data: { token: 'new-token', phone: '+6737123401', merchantId: 'merchant-teh' } },
  });
  await ensureOwnerLoyaltySession('app-token');
  expect(post).toHaveBeenCalledTimes(1);
  expect(useLoyaltyAuth.getState().merchantId).toBe('merchant-teh');
});

test('a session saved by this version is kept', async () => {
  mockStored['loyalty-auth-storage'] = JSON.stringify({
    version: 1,
    state: {
      loyaltyToken: 'kept-token',
      loyaltyPhone: '+6737123401',
      merchantId: 'merchant-teh',
      ownerUserId: 'biz-teh',
      portalUrl: 'https://owner.raunbn.com',
    },
  });
  await useLoyaltyAuth.persist.rehydrate();
  const session = await ensureOwnerLoyaltySession('app-token');
  expect(session?.token).toBe('kept-token');
  expect(post).not.toHaveBeenCalled();
});
