const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => void) =>
    require('react').useEffect(effect, [effect]),
  useNavigation: () => ({
    navigate: mockNavigate,
    getParent: () => ({ navigate: mockNavigate }),
  }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    Bell: () => null,
    Menu: () => null,
    LogOut: () => null,
    QrCode: () => null,
    ScanLine: () => null,
    Globe: () => null,
    Users: () => null,
    Gift: React.forwardRef(() => React.createElement(Text, null, 'ICON_GIFT')),
    Megaphone: () => null,
    UserCog: () => null,
    CreditCard: () => null,
    ArrowUpRight: () => null,
    CalendarDays: () => null,
    CalendarCheck2: () => null,
    ChevronRight: () => null,
    Clock3: () => null,
    Wallet: () => null,
  };
});

jest.mock('../src/assets/svg/Logo.svg', () => () => null);
jest.mock('../src/navigation/navigationRef', () => ({ resetTo: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

jest.mock('../src/pages/DemandDashboard', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return function MockDemandDashboard() {
    return React.createElement(Text, null, 'SERVICE_PROVIDER_DASHBOARD');
  };
});

jest.mock('../src/store/useAuth', () => {
  const { create } = require('zustand');
  return {
    useAuth: create(() => ({
      ownerType: 'BUSINESS',
      user: {
        id: 'biz-1',
        name: 'Kopi Kita Owner',
        email: 'owner@example.com',
        role: 'BUSINESS_OWNER',
        profileDetails: {
          firstName: 'Kopi',
          lastName: 'Owner',
          phoneNumber: '7000101',
          email: 'owner@example.com',
          role: 'BUSINESS_OWNER',
        },
      },
      logout: jest.fn(),
    })),
  };
});

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import HomeScreen from '../src/pages/HomeScreen';
import { LanguagePill } from '../src/components/LanguageSwitcher';
import { useAuth } from '../src/store/useAuth';
import { useLanguage } from '../src/store/useLanguage';
import { useLoyaltyAuth } from '../src/store/useLoyaltyAuth';
import { makeIdempotencyKey } from '../src/services/loyaltyService';

function collectText(node: ReactTestRenderer.ReactTestInstance): string {
  const parts: string[] = [];
  for (const child of node.children) {
    if (typeof child === 'string') parts.push(child);
    else parts.push(collectText(child));
  }
  return parts.join(' ');
}

describe('Business Account Loyalty gating', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    act(() => {
      useLanguage.setState({ language: 'en' });
    });
  });

  it('shows Raun Digital Loyalty card on HomeScreen when ownerType is BUSINESS', async () => {
    act(() => {
      useAuth.setState({ ownerType: 'BUSINESS' });
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(<HomeScreen />);
    });

    const text = collectText(renderer.root);
    expect(text).toContain('Raun Digital Loyalty');
    expect(text).toContain('Scan & Verify');
    expect(text).not.toContain('Connect Loyalty');
    expect(text).not.toContain('Not connected');
    expect(text).toContain('ICON_GIFT');
    expect(text).not.toContain('SERVICE_PROVIDER_DASHBOARD');
  });

  it('keeps DemandDashboard when ownerType is SERVICE_PROVIDER', async () => {
    act(() => {
      useAuth.setState({ ownerType: 'SERVICE_PROVIDER' });
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(<HomeScreen />);
    });

    const text = collectText(renderer.root);
    expect(text).toContain('SERVICE_PROVIDER_DASHBOARD');
    expect(text).not.toContain('Raun Digital Loyalty');
  });

  it('generates valid idempotency keys of 8+ chars', () => {
    const key = makeIdempotencyKey('award');
    expect(key.startsWith('award-')).toBe(true);
    expect(key.length).toBeGreaterThanOrEqual(8);
  });

  it('switches HomeScreen copy to Bahasa Melayu when language is ms', async () => {
    act(() => {
      useAuth.setState({ ownerType: 'BUSINESS' });
      useLanguage.setState({ language: 'ms' });
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(<HomeScreen />);
    });

    const text = collectText(renderer.root);
    expect(text).toContain('Kesetiaan Digital Raun');
    expect(text).toContain('Imbas & Sahkan');
    expect(text).not.toContain('Sambung Kesetiaan');
    expect(text).not.toContain('Raun Digital Loyalty');
  });

  it('toggles app language between en and ms via LanguagePill', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(<LanguagePill />);
    });

    const bmBtn = renderer.root.findByProps({
      accessibilityLabel: 'Bahasa Melayu',
    });
    await act(async () => {
      bmBtn.props.onPress();
    });
    expect(useLanguage.getState().language).toBe('ms');

    const enBtn = renderer.root.findByProps({
      accessibilityLabel: 'English',
    });
    await act(async () => {
      enBtn.props.onPress();
    });
    expect(useLanguage.getState().language).toBe('en');
  });

  it('migrates stale ngrok portalUrl back to LOYALTY_PORTAL_URL on rehydrate', () => {
    const opts = useLoyaltyAuth.persist.getOptions();
    const state = {
      ...useLoyaltyAuth.getState(),
      portalUrl: 'https://d655-2406-b400-75.ngrok-free.app',
    };
    opts.onRehydrateStorage?.(state)?.(state, undefined);
    expect(useLoyaltyAuth.getState().portalUrl).toBe('https://owner.raunbn.com');
  });
});
