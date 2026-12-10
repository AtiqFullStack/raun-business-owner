import DemandDashboard from './DemandDashboard';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  Bell,
  CreditCard,
  Gift,
  Globe,
  LogOut,
  Megaphone,
  Menu,
  QrCode,
  ScanLine,
  UserCog,
  Users,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resetTo } from '../navigation/navigationRef';
import { useAuth } from '../store/useAuth';
import { useLoyaltyAuth } from '../store/useLoyaltyAuth';
import {
  fetchMerchantSummary,
  isLoyaltyUnauthorized,
  type MerchantSummaryResponse,
} from '../services/loyaltyService';
import type { MainTabParamList } from '../routes/TabNavigation';
import { colors } from '../styles/theme';
import Logo from '../assets/svg/Logo.svg';

function OptionalIcon({
  Icon,
  size,
  color,
}: {
  Icon?: React.ComponentType<{
    size?: number;
    color?: string;
    strokeWidth?: number;
  }>;
  size: number;
  color: string;
}) {
  return typeof Icon === 'function' ? <Icon size={size} color={color} /> : null;
}

function formatTxDelta(
  t: MerchantSummaryResponse['recentTransactions'][number],
) {
  const parts: string[] = [];
  if (t.pointsDelta) {
    parts.push(`${t.pointsDelta > 0 ? '+' : ''}${t.pointsDelta} pts`);
  }
  if (t.stampsDelta) {
    parts.push(`${t.stampsDelta > 0 ? '+' : ''}${t.stampsDelta} stamps`);
  }
  if (t.visitsDelta) {
    parts.push(`${t.visitsDelta > 0 ? '+' : ''}${t.visitsDelta} visits`);
  }
  if (t.cashbackDeltaCents) {
    parts.push(`B$ ${(t.cashbackDeltaCents / 100).toFixed(2)}`);
  }
  return parts.join(', ') || t.type;
}

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'CU';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0]}${words[1]![0]}`.toUpperCase();
}

const AVATAR_TINTS = ['#E7D1DF', '#FFF0C9', '#D6E5E8', '#DDF3F0'];

function BusinessHomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const logout = useAuth(state => state.logout);
  const userName = useAuth(state => state.user?.name);
  const loyaltyToken = useLoyaltyAuth(state => state.loyaltyToken);
  const clearLoyaltySession = useLoyaltyAuth(
    state => state.clearLoyaltySession,
  );
  const [loyaltySummary, setLoyaltySummary] =
    useState<MerchantSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadSummary = useCallback(
    async (isRefresh = false) => {
      if (!loyaltyToken) {
        setLoyaltySummary(null);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await fetchMerchantSummary();
        setLoyaltySummary(res);
      } catch (err) {
        if (isLoyaltyUnauthorized(err)) {
          clearLoyaltySession();
          setLoyaltySummary(null);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [loyaltyToken, clearLoyaltySession],
  );

  useFocusEffect(
    useCallback(() => {
      loadSummary(Boolean(loyaltySummary));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loyaltyToken]),
  );

  const handleLogout = () => {
    logout();
    resetTo('login');
  };

  const stats = [
    {
      label: 'Total\nMembers',
      value: loyaltySummary ? String(loyaltySummary.stats.totalMembers) : '--',
      hint: loyaltySummary
        ? `${loyaltySummary.stats.activeMembers} active (30d)`
        : 'Not connected',
      accent: false,
    },
    {
      label: 'Points\nIssued',
      value: loyaltySummary ? String(loyaltySummary.stats.pointsIssued) : '--',
      hint: loyaltySummary
        ? `${loyaltySummary.stats.stampsIssued} stamps`
        : '30 days',
      accent: true,
    },
    {
      label: 'Rewards\nRedeemed',
      value: loyaltySummary
        ? String(loyaltySummary.stats.rewardsRedeemed)
        : '--',
      hint: loyaltySummary
        ? `${loyaltySummary.stats.activePrograms} program(s)`
        : '30 days',
      accent: false,
    },
  ];

  const shortcuts = [
    {
      label: 'Programs',
      Icon: Gift,
      onPress: () =>
        navigation.navigate('Loyalty', {
          screen: 'LoyaltyWebPortal',
          params: { path: '/merchant/programs', title: 'Loyalty Programs' },
        }),
    },
    {
      label: 'Campaigns',
      Icon: Megaphone,
      onPress: () =>
        navigation.navigate('Loyalty', {
          screen: 'LoyaltyWebPortal',
          params: { path: '/merchant/campaigns', title: 'Campaigns' },
        }),
    },
    {
      label: 'Staff',
      Icon: UserCog,
      onPress: () =>
        navigation.navigate('Loyalty', {
          screen: 'LoyaltyWebPortal',
          params: { path: '/merchant/staff', title: 'Staff & Roles' },
        }),
    },
    {
      label: 'Billing',
      Icon: CreditCard,
      onPress: () =>
        navigation.navigate('Loyalty', {
          screen: 'LoyaltyWebPortal',
          params: { path: '/merchant/subscription', title: 'Subscription' },
        }),
    },
  ];

  const recentTxs = loyaltySummary?.recentTransactions ?? [];

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primary} />

      <View style={[styles.hero, { paddingTop: insets.top }]}>
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.iconButton}
            activeOpacity={0.7}
            accessibilityLabel="Open loyalty hub"
            onPress={() =>
              navigation.navigate('Loyalty', { screen: 'LoyaltyHub' })
            }
          >
            <Menu size={22} color="#FFFFFF" strokeWidth={1.8} />
          </TouchableOpacity>

          <View pointerEvents="none" style={styles.wordmark}>
            <Logo width={62} height={17} />
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.iconButton}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Log out"
              onPress={handleLogout}
            >
              <LogOut size={18} color="#FFFFFF" strokeWidth={1.8} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconButton}
              activeOpacity={0.7}
              accessibilityLabel="Notifications"
              onPress={() => navigation.navigate('Notification')}
            >
              <Bell size={18} color="#FFFFFF" strokeWidth={1.8} />
              <View style={styles.notificationDot} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.greeting}>
          <Text style={styles.greetingText}>
            Hello,{' '}
            <Text style={styles.greetingName}>
              {userName?.split(' ')[0] || 'Owner'}
            </Text>
          </Text>
          <Text style={styles.greetingSubtitle}>
            {loyaltySummary
              ? `${loyaltySummary.merchant.name} · ${loyaltySummary.subscription.state}`
              : 'Manage your business & Raun Digital Loyalty'}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 14) + 92 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadSummary(true)}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.statsRow}>
          {stats.map(stat => (
            <View key={stat.label} style={styles.statCard}>
              <Text style={styles.statLabel}>{stat.label}</Text>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text
                style={[styles.statHint, stat.accent && styles.statHintAccent]}
                numberOfLines={1}
              >
                {stat.hint}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.loyaltyCard}>
          <View style={styles.loyaltyCardTop}>
            <View style={styles.loyaltyIconWrap}>
              <OptionalIcon Icon={QrCode} size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.loyaltyTitle}>
                {loyaltySummary
                  ? `${loyaltySummary.merchant.name} · Loyalty`
                  : 'Raun Digital Loyalty'}
              </Text>
              <Text style={styles.loyaltySub}>
                {loyaltySummary
                  ? `${loyaltySummary.stats.newMembers} new members this month · ${loyaltySummary.role}`
                  : 'Connect your loyalty account to scan QRs, award points & manage campaigns.'}
              </Text>
            </View>
          </View>
          <View style={styles.loyaltyBtnRow}>
            <TouchableOpacity
              style={styles.loyaltyPrimaryBtn}
              onPress={() =>
                navigation.navigate('Loyalty', {
                  screen: loyaltySummary ? 'LoyaltyScan' : 'LoyaltyHub',
                })
              }
            >
              <OptionalIcon Icon={ScanLine} size={14} color="#FFFFFF" />
              <Text style={styles.loyaltyPrimaryText}>
                {loyaltySummary ? 'Scan & Verify' : 'Connect Loyalty'}
              </Text>
            </TouchableOpacity>
            {loyaltySummary ? (
              <TouchableOpacity
                style={styles.loyaltyOutlineBtn}
                onPress={() =>
                  navigation.navigate('Loyalty', { screen: 'LoyaltyCustomers' })
                }
              >
                <OptionalIcon Icon={Users} size={14} color={colors.primary} />
                <Text style={styles.loyaltyOutlineText}>Customers</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={styles.loyaltyOutlineBtn}
              onPress={() =>
                navigation.navigate('Loyalty', {
                  screen: 'LoyaltyWebPortal',
                  params: { path: '/merchant', title: 'Merchant Web Portal' },
                })
              }
            >
              <OptionalIcon Icon={Globe} size={14} color={colors.primary} />
              <Text style={styles.loyaltyOutlineText}>Portal</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.shortcutRow}>
          {shortcuts.map(({ label, Icon, onPress }) => (
            <TouchableOpacity
              key={label}
              style={styles.shortcutCard}
              activeOpacity={0.8}
              onPress={onPress}
            >
              <View style={styles.shortcutIcon}>
                <OptionalIcon Icon={Icon} size={18} color={colors.primary} />
              </View>
              <Text style={styles.shortcutLabel}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Recent Loyalty Activity</Text>
        <View style={styles.listCard}>
          {loading && !loyaltySummary ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : recentTxs.length > 0 ? (
            recentTxs.slice(0, 8).map((tx, index, arr) => (
              <View
                key={tx.id}
                style={[
                  styles.listRow,
                  index === arr.length - 1 && styles.lastRow,
                ]}
              >
                <Avatar
                  initials={getInitials(tx.customerName)}
                  tint={AVATAR_TINTS[index % AVATAR_TINTS.length]!}
                />
                <View style={styles.rowInfo}>
                  <Text style={styles.primaryText}>{tx.customerName}</Text>
                  <Text style={styles.secondaryText}>
                    {tx.programName} · {formatTxDelta(tx)}
                    {tx.rewardName ? ` · ${tx.rewardName}` : ''}
                  </Text>
                </View>
                <Text style={styles.timeText}>
                  {tx.reversed
                    ? 'Reversed'
                    : new Date(tx.createdAt).toLocaleDateString()}
                </Text>
              </View>
            ))
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>
                {loyaltySummary
                  ? 'No loyalty transactions yet. Scan a customer QR to get started.'
                  : 'Connect your loyalty account above to view live customer activity.'}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Avatar({ initials, tint }: { initials: string; tint: string }) {
  return (
    <View style={[styles.avatar, { backgroundColor: tint }]}>
      <Text style={styles.avatarInitials}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceMuted },
  hero: {
    height: 151,
    paddingHorizontal: 14,
    backgroundColor: colors.primary,
    borderBottomRightRadius: 18,
  },
  topBar: {
    height: 35,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  notificationDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.secondary,
  },
  wordmark: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 35,
    justifyContent: 'center',
    alignItems: 'center',
  },
  greeting: { marginTop: 5 },
  greetingText: {
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '700',
  },
  greetingName: { fontWeight: '400' },
  greetingSubtitle: {
    marginTop: 2,
    color: 'rgba(255,255,255,0.88)',
    fontSize: 11,
    lineHeight: 15,
  },
  scrollView: { flex: 1, marginTop: -38 },
  content: { paddingHorizontal: 12 },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  statCard: {
    flex: 1,
    minHeight: 78,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statLabel: {
    minHeight: 24,
    color: colors.textMuted,
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '600',
  },
  statValue: {
    marginTop: 2,
    color: colors.text,
    fontSize: 17,
    lineHeight: 20,
    fontWeight: '800',
  },
  statHint: { marginTop: 2, color: colors.success, fontSize: 9, lineHeight: 12 },
  statHintAccent: { color: colors.secondary },
  sectionTitle: {
    marginBottom: 8,
    color: colors.text,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '800',
  },
  loyaltyCard: {
    marginBottom: 16,
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  loyaltyCardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  loyaltyIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.secondaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loyaltyTitle: { fontSize: 13, fontWeight: '800', color: colors.text },
  loyaltySub: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  loyaltyBtnRow: { flexDirection: 'row', gap: 8 },
  loyaltyPrimaryBtn: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  loyaltyPrimaryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  loyaltyOutlineBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  loyaltyOutlineText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  shortcutRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  shortcutCard: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    gap: 6,
  },
  shortcutIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.secondaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutLabel: { fontSize: 11, fontWeight: '700', color: colors.text },
  listCard: {
    overflow: 'hidden',
    marginBottom: 18,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
  },
  listRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  lastRow: { borderBottomWidth: 0 },
  avatar: {
    width: 38,
    height: 38,
    marginRight: 10,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  rowInfo: { flex: 1, alignSelf: 'center', gap: 2 },
  primaryText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryText: { color: colors.textMuted, fontSize: 11 },
  timeText: {
    color: colors.textMuted,
    fontSize: 10,
    marginLeft: 8,
  },
  emptyBox: {
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
});

export default function HomeScreen() {
  const ownerType = useAuth(state => state.ownerType);
  return ownerType === 'SERVICE_PROVIDER' ? (
    <DemandDashboard />
  ) : (
    <BusinessHomeScreen />
  );
}
