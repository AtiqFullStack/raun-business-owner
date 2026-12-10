import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  Coins,
  CreditCard,
  Gift,
  Globe,
  LogOut,
  Megaphone,
  QrCode,
  RotateCcw,
  ScanLine,
  Settings,
  UserCog,
  Users,
} from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import CommonHeader from '../../components/CommonHeader';
import {
  extractLoyaltyError,
  fetchMerchantSummary,
  isLoyaltyUnauthorized,
  logoutLoyaltySession,
  requestLoyaltyOtp,
  reverseLoyaltyTransaction,
  verifyLoyaltyOtp,
  type MerchantSummaryResponse,
} from '../../services/loyaltyService';
import { useAuth } from '../../store/useAuth';
import { useLoyaltyAuth } from '../../store/useLoyaltyAuth';
import { useToast } from '../../store/useToast';
import { colors } from '../../styles/theme';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyHub'>;

type PortalAction = {
  label: string;
  path: string;
  perm?: string;
  Icon: typeof Gift;
};

const PORTAL_ACTIONS: PortalAction[] = [
  { label: 'Programs', path: '/merchant/programs', perm: 'programs', Icon: Gift },
  {
    label: 'Campaigns',
    path: '/merchant/campaigns',
    perm: 'campaigns',
    Icon: Megaphone,
  },
  {
    label: 'Transactions',
    path: '/merchant/transactions',
    perm: 'customers',
    Icon: ArrowLeftRight,
  },
  {
    label: 'Analytics',
    path: '/merchant/analytics',
    perm: 'analytics',
    Icon: BarChart3,
  },
  { label: 'Staff', path: '/merchant/staff', perm: 'staff', Icon: UserCog },
  {
    label: 'Branches',
    path: '/merchant/branches',
    perm: 'staff',
    Icon: Building2,
  },
  {
    label: 'Subscription',
    path: '/merchant/subscription',
    perm: 'billing',
    Icon: CreditCard,
  },
  {
    label: 'Raun Points',
    path: '/merchant/settlement',
    perm: 'billing',
    Icon: Coins,
  },
  {
    label: 'Profile & QR',
    path: '/merchant/settings',
    perm: 'staff',
    Icon: Settings,
  },
];

function formatTxDelta(t: MerchantSummaryResponse['recentTransactions'][number]) {
  const parts: string[] = [];
  if (t.pointsDelta) parts.push(`${t.pointsDelta > 0 ? '+' : ''}${t.pointsDelta} pts`);
  if (t.stampsDelta) parts.push(`${t.stampsDelta > 0 ? '+' : ''}${t.stampsDelta} stamps`);
  if (t.visitsDelta) parts.push(`${t.visitsDelta > 0 ? '+' : ''}${t.visitsDelta} visits`);
  if (t.cashbackDeltaCents) {
    parts.push(`B$ ${(t.cashbackDeltaCents / 100).toFixed(2)}`);
  }
  return parts.join(', ') || t.type;
}

export default function LoyaltyHub({ navigation }: Props) {
  const showToast = useToast(s => s.showToast);
  const ownerPhone = useAuth(s => s.user?.profileDetails?.phoneNumber ?? '');
  const {
    loyaltyToken,
    loyaltyPhone,
    portalUrl,
    setLoyaltySession,
    setMerchantId,
    setPortalUrl,
    clearLoyaltySession,
  } = useLoyaltyAuth();

  const [phone, setPhone] = useState(loyaltyPhone || ownerPhone || '7000101');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [urlInput, setUrlInput] = useState(portalUrl);
  const [showUrlEdit, setShowUrlEdit] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [summary, setSummary] = useState<MerchantSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(
    async (isRefresh = false) => {
      if (!loyaltyToken) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await fetchMerchantSummary();
        setSummary(res);
        setMerchantId(res.merchant.id);
      } catch (err) {
        if (isLoyaltyUnauthorized(err)) {
          clearLoyaltySession();
          setSummary(null);
          showToast('Loyalty session expired. Please reconnect.', 'error');
          return;
        }
        const msg = extractLoyaltyError(err);
        setError(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [loyaltyToken, setMerchantId, clearLoyaltySession, showToast],
  );

  useFocusEffect(
    useCallback(() => {
      if (loyaltyToken) {
        loadSummary(Boolean(summary));
      } else {
        setSummary(null);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loyaltyToken]),
  );

  const handleSendOtp = async () => {
    const trimmed = phone.trim();
    if (!trimmed) return;
    setAuthBusy(true);
    try {
      const res = await requestLoyaltyOtp(trimmed);
      if (res.devCode) {
        // Auto-complete sign-in in dev mode for 1-tap connect.
        const verified = await verifyLoyaltyOtp(trimmed, res.devCode);
        setLoyaltySession({ token: verified.token, phone: trimmed });
        setOtp('');
        setOtpSent(false);
        showToast('Connected to Raun Loyalty!', 'success');
      } else {
        setOtpSent(true);
        showToast('OTP sent to your mobile number.', 'success');
      }
    } catch (err) {
      showToast(extractLoyaltyError(err), 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!phone.trim() || !otp.trim()) return;
    setAuthBusy(true);
    try {
      const res = await verifyLoyaltyOtp(phone.trim(), otp.trim());
      setLoyaltySession({ token: res.token, phone: phone.trim() });
      setOtp('');
      setOtpSent(false);
      showToast('Connected to Raun Loyalty!', 'success');
    } catch (err) {
      showToast(extractLoyaltyError(err), 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDisconnect = async () => {
    await logoutLoyaltySession();
    clearLoyaltySession();
    setSummary(null);
  };

  const handleReverse = (txId: string) => {
    Alert.alert(
      'Reverse Transaction',
      'Reverse this loyalty transaction? Customer balance will be restored.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reverse',
          style: 'destructive',
          onPress: async () => {
            try {
              const r = await reverseLoyaltyTransaction(
                txId,
                'Reversed from Business Owner App',
              );
              showToast(r.summary || 'Transaction reversed.', 'success');
              loadSummary(true);
            } catch (err) {
              showToast(extractLoyaltyError(err), 'error');
            }
          },
        },
      ],
    );
  };

  const canReverse = summary?.permissions.includes('reverse');
  const canScan = !summary || summary.permissions.includes('scan');
  const canCustomers = !summary || summary.permissions.includes('customers');
  const visiblePortalActions = PORTAL_ACTIONS.filter(
    a => !a.perm || !summary || summary.permissions.includes(a.perm),
  );

  return (
    <View style={styles.screen}>
      <CommonHeader
        useSafeAreaTop
        title="Business Loyalty"
        subtitle={
          summary ? `${summary.merchant.name} · ${summary.role}` : 'Raun Loyalty Module'
        }
        right={
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('LoyaltyWebPortal', {
                  path: '/merchant',
                  title: 'Merchant Web Portal',
                })
              }
              style={styles.headerBtn}
              accessibilityLabel="Open web portal"
            >
              <Globe size={18} color="#FFFFFF" />
            </TouchableOpacity>
            {loyaltyToken ? (
              <TouchableOpacity
                onPress={handleDisconnect}
                style={styles.headerBtn}
                accessibilityLabel="Disconnect loyalty"
              >
                <LogOut size={17} color="#FFFFFF" />
              </TouchableOpacity>
            ) : null}
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadSummary(true)}
            tintColor={colors.primary}
          />
        }
      >
        {!loyaltyToken ? (
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <QrCode size={20} color={colors.primary} />
              <Text style={styles.cardTitle}>
                Connect Your Loyalty Merchant Account
              </Text>
            </View>
            <Text style={styles.muted}>
              Sign in with your merchant mobile number to scan customer QRs,
              manage programs, campaigns, and view loyalty analytics.
            </Text>

            <Text style={styles.inputLabel}>Mobile Number</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="e.g. 7000101"
              placeholderTextColor={colors.placeholder}
              keyboardType="phone-pad"
            />

            {otpSent ? (
              <>
                <Text style={styles.inputLabel}>One-Time Code (OTP)</Text>
                <TextInput
                  style={styles.input}
                  value={otp}
                  onChangeText={setOtp}
                  placeholder="Enter OTP code"
                  placeholderTextColor={colors.placeholder}
                  keyboardType="number-pad"
                />
                <TouchableOpacity
                  style={styles.primaryBtn}
                  disabled={authBusy}
                  onPress={handleVerifyOtp}
                >
                  {authBusy ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Verify & Connect</Text>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                style={styles.primaryBtn}
                disabled={authBusy}
                onPress={handleSendOtp}
              >
                {authBusy ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>Quick Connect</Text>
                )}
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.linkRow}
              onPress={() => setShowUrlEdit(v => !v)}
            >
              <Text style={styles.linkText}>
                {showUrlEdit ? 'Hide Server URL' : `Server: ${portalUrl}`}
              </Text>
            </TouchableOpacity>

            {showUrlEdit ? (
              <View style={styles.urlBox}>
                <TextInput
                  style={styles.input}
                  value={urlInput}
                  onChangeText={setUrlInput}
                  autoCapitalize="none"
                  placeholder="http://localhost:3000"
                  placeholderTextColor={colors.placeholder}
                />
                <TouchableOpacity
                  style={styles.outlineBtn}
                  onPress={() => {
                    setPortalUrl(urlInput);
                    showToast('Loyalty server URL updated.', 'success');
                    setShowUrlEdit(false);
                  }}
                >
                  <Text style={styles.outlineBtnText}>Save URL</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() =>
                navigation.navigate('LoyaltyWebPortal', {
                  path: '/merchant',
                  title: 'Merchant Web Portal',
                })
              }
            >
              <Globe size={16} color={colors.primary} />
              <Text style={styles.outlineBtnText}>
                Open Full Web Portal Directly
              </Text>
            </TouchableOpacity>
          </View>
        ) : loading && !summary ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : error && !summary ? (
          <View style={styles.card}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => loadSummary()}
            >
              <Text style={styles.primaryBtnText}>Retry</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() =>
                navigation.navigate('LoyaltyWebPortal', {
                  path: '/merchant',
                  title: 'Merchant Web Portal',
                })
              }
            >
              <Text style={styles.outlineBtnText}>Open Web Portal</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {summary?.merchants && summary.merchants.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.merchantSwitcher}
              >
                {summary.merchants.map(m => {
                  const active = m.id === summary.merchant.id;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      style={[
                        styles.merchantChip,
                        active && styles.merchantChipActive,
                      ]}
                      onPress={() => {
                        setMerchantId(m.id);
                        loadSummary(true);
                      }}
                    >
                      <Text
                        style={[
                          styles.merchantChipText,
                          active && styles.merchantChipTextActive,
                        ]}
                      >
                        {m.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : null}

            {summary ? (
              <View style={styles.subBanner}>
                <View>
                  <Text style={styles.subTitle}>
                    {summary.subscription.planName || 'Loyalty Subscription'}
                  </Text>
                  <Text style={styles.muted}>
                    {summary.stats.activePrograms} active program(s) ·{' '}
                    {summary.merchant.coalitionPartner
                      ? 'Raun Points Partner'
                      : 'Standard Merchant'}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    !summary.subscription.canEarn && styles.statusPillWarn,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      !summary.subscription.canEarn && { color: colors.error },
                    ]}
                  >
                    {summary.subscription.state}
                  </Text>
                </View>
              </View>
            ) : null}

            <View style={styles.quickRow}>
              {canScan ? (
                <TouchableOpacity
                  style={[styles.quickBtn, { backgroundColor: colors.primary }]}
                  onPress={() => navigation.navigate('LoyaltyScan')}
                >
                  <ScanLine size={20} color="#FFFFFF" />
                  <Text style={styles.quickBtnTitle}>Scan & Verify</Text>
                  <Text style={styles.quickBtnSub}>Award or redeem</Text>
                </TouchableOpacity>
              ) : null}
              {canCustomers ? (
                <TouchableOpacity
                  style={[styles.quickBtn, { backgroundColor: colors.secondary }]}
                  onPress={() => navigation.navigate('LoyaltyCustomers')}
                >
                  <Users size={20} color="#FFFFFF" />
                  <Text style={styles.quickBtnTitle}>Customers</Text>
                  <Text style={styles.quickBtnSub}>Balances & tiers</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {summary ? (
              <View style={styles.statsGrid}>
                <StatBox
                  label="Total Members"
                  value={String(summary.stats.totalMembers)}
                />
                <StatBox
                  label="Active (30d)"
                  value={String(summary.stats.activeMembers)}
                />
                <StatBox
                  label="Points Issued"
                  value={String(summary.stats.pointsIssued)}
                />
                <StatBox
                  label="Stamps Issued"
                  value={String(summary.stats.stampsIssued)}
                />
                <StatBox
                  label="Redeemed"
                  value={String(summary.stats.rewardsRedeemed)}
                />
                <StatBox
                  label="New Members"
                  value={String(summary.stats.newMembers)}
                />
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Manage on Web Portal</Text>
              <View style={styles.portalGrid}>
                {visiblePortalActions.map(({ label, path, Icon }) => (
                  <TouchableOpacity
                    key={path}
                    style={styles.portalTile}
                    onPress={() =>
                      navigation.navigate('LoyaltyWebPortal', {
                        path,
                        title: label,
                      })
                    }
                  >
                    <View style={styles.portalIcon}>
                      <Icon size={18} color={colors.primary} />
                    </View>
                    <Text style={styles.portalLabel}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {summary && summary.recentTransactions.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Recent Loyalty Activity</Text>
                {summary.recentTransactions.map(t => (
                  <View key={t.id} style={styles.txRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.txCustomer}>{t.customerName}</Text>
                      <Text style={styles.muted}>
                        {t.programName} · {formatTxDelta(t)}
                        {t.rewardName ? ` · ${t.rewardName}` : ''}
                      </Text>
                    </View>
                    {canReverse &&
                    !t.reversed &&
                    ['EARN', 'REDEEM', 'VOUCHER_REDEEMED'].includes(t.type) ? (
                      <TouchableOpacity
                        style={styles.reverseBtn}
                        onPress={() => handleReverse(t.id)}
                      >
                        <RotateCcw size={13} color={colors.error} />
                        <Text style={styles.reverseText}>Reverse</Text>
                      </TouchableOpacity>
                    ) : t.reversed ? (
                      <Text style={styles.reversedTag}>Reversed</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceMuted },
  headerActions: { flexDirection: 'row', gap: 8 },
  headerBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  body: { padding: 14, paddingBottom: 110, gap: 12 },
  center: { paddingVertical: 60, alignItems: 'center' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: colors.text, flex: 1 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  muted: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: colors.text },
  input: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderDark,
    paddingHorizontal: 12,
    color: colors.text,
    backgroundColor: colors.surfaceMuted,
    fontSize: 14,
  },
  primaryBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  outlineBtn: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  outlineBtnText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  linkRow: { alignItems: 'center', paddingVertical: 4 },
  linkText: { fontSize: 11, color: colors.primary, fontWeight: '600' },
  urlBox: { gap: 8 },
  errorText: { color: colors.error, fontSize: 13, fontWeight: '600' },
  merchantSwitcher: { gap: 8 },
  merchantChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  merchantChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  merchantChipText: { fontSize: 12, fontWeight: '700', color: colors.text },
  merchantChipTextActive: { color: '#FFFFFF' },
  subBanner: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  subTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  statusPill: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillWarn: { backgroundColor: colors.errorSoft },
  statusPillText: { fontSize: 11, fontWeight: '800', color: colors.success },
  quickRow: { flexDirection: 'row', gap: 10 },
  quickBtn: {
    flex: 1,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  quickBtnTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '800', marginTop: 4 },
  quickBtnSub: { color: 'rgba(255,255,255,0.85)', fontSize: 11 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statBox: {
    width: '31.5%',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statValue: { fontSize: 17, fontWeight: '800', color: colors.text },
  statLabel: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  portalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  portalTile: {
    width: '31.5%',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    gap: 6,
  },
  portalIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.secondaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  portalLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  txCustomer: { fontSize: 13, fontWeight: '700', color: colors.text },
  reverseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: colors.errorSoft,
  },
  reverseText: { fontSize: 11, fontWeight: '700', color: colors.error },
  reversedTag: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
});
