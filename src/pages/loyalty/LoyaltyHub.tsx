import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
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
  Megaphone,
  RotateCcw,
  ScanLine,
  Settings,
  UserCog,
  Users,
} from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import CommonHeader from '../../components/CommonHeader';
import {
  ensureOwnerLoyaltySession,
  extractLoyaltyError,
  fetchMerchantSummary,
  isLoyaltyUnauthorized,
  reverseLoyaltyTransaction,
  type MerchantSummaryResponse,
} from '../../services/loyaltyService';
import { useAuth } from '../../store/useAuth';
import { useLoyaltyAuth } from '../../store/useLoyaltyAuth';
import { useToast } from '../../store/useToast';
import { colors } from '../../styles/theme';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT, type TranslationKey } from '../../i18n';

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyHub'>;

type PortalAction = {
  labelKey: TranslationKey;
  path: string;
  perm?: string;
  Icon: typeof Gift;
};

const PORTAL_ACTIONS: PortalAction[] = [
  { labelKey: 'home.programs', path: '/merchant/programs', perm: 'programs', Icon: Gift },
  {
    labelKey: 'home.campaigns',
    path: '/merchant/campaigns',
    perm: 'campaigns',
    Icon: Megaphone,
  },
  {
    labelKey: 'loyalty.transactions',
    path: '/merchant/transactions',
    perm: 'customers',
    Icon: ArrowLeftRight,
  },
  {
    labelKey: 'loyalty.analytics',
    path: '/merchant/analytics',
    perm: 'analytics',
    Icon: BarChart3,
  },
  { labelKey: 'home.staff', path: '/merchant/staff', perm: 'staff', Icon: UserCog },
  {
    labelKey: 'loyalty.branches',
    path: '/merchant/branches',
    perm: 'staff',
    Icon: Building2,
  },
  {
    labelKey: 'loyalty.subscription',
    path: '/merchant/subscription',
    perm: 'billing',
    Icon: CreditCard,
  },
  {
    labelKey: 'loyalty.raunPoints',
    path: '/merchant/settlement',
    perm: 'billing',
    Icon: Coins,
  },
  {
    labelKey: 'loyalty.profileQr',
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
  const { t, language } = useT();
  const showToast = useToast(s => s.showToast);
  const appToken = useAuth(s => s.token);
  const ownerUserId = useAuth(s => s.user?.id ?? null);
  const loyaltyToken = useLoyaltyAuth(state => state.loyaltyToken);
  const loyaltyOwnerId = useLoyaltyAuth(state => state.ownerUserId);
  const portalUrl = useLoyaltyAuth(state => state.portalUrl);
  const setMerchantId = useLoyaltyAuth(state => state.setMerchantId);
  const clearLoyaltySession = useLoyaltyAuth(state => state.clearLoyaltySession);
  const hasMatchingLoyalty = Boolean(
    loyaltyToken && (!ownerUserId || loyaltyOwnerId === ownerUserId),
  );

  const [syncing, setSyncing] = useState(false);
  const [summary, setSummary] = useState<MerchantSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(
    async (isRefresh = false) => {
      setError(null);
      let activeToken = hasMatchingLoyalty ? loyaltyToken : null;
      if (!activeToken) {
        if (loyaltyToken && ownerUserId && loyaltyOwnerId !== ownerUserId) {
          clearLoyaltySession();
          setSummary(null);
        }
        setSyncing(true);
        const session = await ensureOwnerLoyaltySession(appToken, language);
        setSyncing(false);
        activeToken = session?.token ?? null;
      }
      if (!activeToken) {
        setSummary(null);
        setError(t('loyalty.syncFailed'));
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await fetchMerchantSummary();
        setSummary(res);
        setMerchantId(res.merchant.id);
      } catch (err) {
        if (isLoyaltyUnauthorized(err)) {
          clearLoyaltySession();
          const refreshed = await ensureOwnerLoyaltySession(appToken, language);
          if (refreshed) {
            try {
              const res = await fetchMerchantSummary();
              setSummary(res);
              setMerchantId(res.merchant.id);
              return;
            } catch {
              // fall through to error state
            }
          }
          setSummary(null);
          setError(t('loyalty.syncFailed'));
          return;
        }
        const msg = extractLoyaltyError(err);
        setError(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      hasMatchingLoyalty,
      loyaltyToken,
      ownerUserId,
      loyaltyOwnerId,
      appToken,
      language,
      setMerchantId,
      clearLoyaltySession,
      t,
    ],
  );

  useFocusEffect(
    useCallback(() => {
      loadSummary(Boolean(summary));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hasMatchingLoyalty, loyaltyToken, ownerUserId, appToken]),
  );

  const handleReverse = (txId: string) => {
    Alert.alert(t('loyalty.reverseTitle'), t('loyalty.reverseMsg'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('loyalty.reverseBtn'),
        style: 'destructive',
        onPress: async () => {
          try {
            const r = await reverseLoyaltyTransaction(
              txId,
              'Reversed from Business Owner App',
            );
            showToast(r.summary || t('loyalty.reversedSuccess'), 'success');
            loadSummary(true);
          } catch (err) {
            showToast(extractLoyaltyError(err), 'error');
          }
        },
      },
    ]);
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
        title={t('loyalty.businessLoyalty')}
        subtitle={
          summary
            ? `${summary.merchant.name} · ${summary.role}`
            : t('loyalty.moduleSubtitle')
        }
        right={
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('LoyaltyWebPortal', {
                  path: '/merchant',
                  title: t('home.merchantWebPortal'),
                })
              }
              style={styles.headerBtn}
              accessibilityLabel={t('loyalty.openWebPortal')}
            >
              <Globe size={18} color="#FFFFFF" />
            </TouchableOpacity>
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
        {(syncing || loading) && !summary ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.muted, { marginTop: 10 }]}>
              {t('loyalty.syncingWorkspace')}
            </Text>
          </View>
        ) : (error || !loyaltyToken) && !summary ? (
          <View style={styles.card}>
            <Text style={styles.errorText}>{error || t('loyalty.syncFailed')}</Text>
            <Text style={[styles.muted, { marginBottom: 4 }]}>
              {`Server: ${portalUrl}`}
            </Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => loadSummary(true)}
            >
              <Text style={styles.primaryBtnText}>{t('common.retry')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() =>
                navigation.navigate('LoyaltyWebPortal', {
                  path: '/merchant',
                  title: t('home.merchantWebPortal'),
                })
              }
            >
              <Globe size={16} color={colors.primary} />
              <Text style={styles.outlineBtnText}>
                {t('loyalty.openWebPortal')}
              </Text>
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
                    {summary.subscription.planName || t('loyalty.subDefault')}
                  </Text>
                  <Text style={styles.muted}>
                    {t('loyalty.activeProgsPartner', {
                      count: summary.stats.activePrograms,
                      tier: summary.merchant.coalitionPartner
                        ? t('loyalty.raunPartner')
                        : t('loyalty.standardMerchant'),
                    })}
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
                  <Text style={styles.quickBtnTitle}>
                    {t('home.scanVerify')}
                  </Text>
                  <Text style={styles.quickBtnSub}>
                    {t('loyalty.awardOrRedeem')}
                  </Text>
                </TouchableOpacity>
              ) : null}
              {canCustomers ? (
                <TouchableOpacity
                  style={[styles.quickBtn, { backgroundColor: colors.secondary }]}
                  onPress={() => navigation.navigate('LoyaltyCustomers')}
                >
                  <Users size={20} color="#FFFFFF" />
                  <Text style={styles.quickBtnTitle}>
                    {t('home.customers')}
                  </Text>
                  <Text style={styles.quickBtnSub}>
                    {t('loyalty.balancesTiers')}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {summary ? (
              <View style={styles.statsGrid}>
                <StatBox
                  label={t('home.totalMembers').replace('\n', ' ')}
                  value={String(summary.stats.totalMembers)}
                />
                <StatBox
                  label={t('loyalty.active30Header')}
                  value={String(summary.stats.activeMembers)}
                />
                <StatBox
                  label={t('home.pointsIssued').replace('\n', ' ')}
                  value={String(summary.stats.pointsIssued)}
                />
                <StatBox
                  label={t('home.stampsCount', { count: '' }).trim()}
                  value={String(summary.stats.stampsIssued)}
                />
                <StatBox
                  label={t('loyalty.redeemedHeader')}
                  value={String(summary.stats.rewardsRedeemed)}
                />
                <StatBox
                  label={t('loyalty.newMembersHeader')}
                  value={String(summary.stats.newMembers)}
                />
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                {t('loyalty.managePortal')}
              </Text>
              <View style={styles.portalGrid}>
                {visiblePortalActions.map(({ labelKey, path, Icon }) => {
                  const label = t(labelKey);
                  return (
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
                  );
                })}
              </View>
            </View>

            {summary && summary.recentTransactions.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  {t('home.recentActivity')}
                </Text>
                {summary.recentTransactions.map(tx => (
                  <View key={tx.id} style={styles.txRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.txCustomer}>{tx.customerName}</Text>
                      <Text style={styles.muted}>
                        {tx.programName} · {formatTxDelta(tx)}
                        {tx.rewardName ? ` · ${tx.rewardName}` : ''}
                      </Text>
                    </View>
                    {canReverse &&
                    !tx.reversed &&
                    ['EARN', 'REDEEM', 'VOUCHER_REDEEMED'].includes(tx.type) ? (
                      <TouchableOpacity
                        style={styles.reverseBtn}
                        onPress={() => handleReverse(tx.id)}
                      >
                        <RotateCcw size={13} color={colors.error} />
                        <Text style={styles.reverseText}>
                          {t('loyalty.reverseBtn')}
                        </Text>
                      </TouchableOpacity>
                    ) : tx.reversed ? (
                      <Text style={styles.reversedTag}>
                        {t('home.reversed')}
                      </Text>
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
  cardTitle: { fontSize: 15, fontWeight: '800', color: colors.text, flex: 1 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  muted: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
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
