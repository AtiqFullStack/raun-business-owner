import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ArrowLeftRight, Search, SlidersHorizontal } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import DatePicker from '../../components/DatePicker';
import {
  Button,
  Card,
  Empty,
  HeaderButton,
  LoyaltyPage,
  PageState,
  Pill,
  SelectField,
  TextLink,
  ui,
} from '../../components/loyalty/ui';
import { useLoyaltyAction, useLoyaltyData } from '../../hooks/useLoyaltyData';
import {
  fetchTransactions,
  type TxFilters,
  type TxItem,
  type TxPage,
} from '../../services/loyaltyManageService';
import {
  extractLoyaltyError,
  reverseLoyaltyTransaction,
} from '../../services/loyaltyService';
import { withLoyaltySession } from '../../services/loyaltySession';
import { colors } from '../../styles/theme';
import { count, dayTime, money } from '../../utils/loyalty';
import { useToast } from '../../store/useToast';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT, type TranslationKey } from '../../i18n';
import { confirmThen } from '../../store/useConfirm';

type Props = NativeStackScreenProps<
  LoyaltyStackParamList,
  'LoyaltyTransactions'
>;

const TYPES = [
  'EARN',
  'REDEEM',
  'VOUCHER_ISSUED',
  'VOUCHER_REDEEMED',
  'CASHBACK_USED',
  'JOIN',
  'REVERSAL',
  'EXPIRY',
  'TIER_CHANGE',
  'LEAVE',
  'ADJUSTMENT',
];

/** What moved, e.g. "+12 pts · +1 stamps". */
function change(tx: TxItem, t: ReturnType<typeof useT>['t']) {
  const signed = (n: number) => `${n > 0 ? '+' : ''}${n}`;
  const cash = (n: number) => `${n > 0 ? '+' : ''}${money(n)}`;
  return [
    tx.pointsDelta && t('loyalty.deltaPts', { n: signed(tx.pointsDelta) }),
    tx.stampsDelta && t('loyalty.deltaStamps', { n: signed(tx.stampsDelta) }),
    tx.visitsDelta && t('loyalty.deltaVisits', { n: signed(tx.visitsDelta) }),
    tx.spendDeltaCents && cash(tx.spendDeltaCents),
    tx.cashbackDeltaCents && cash(tx.cashbackDeltaCents),
  ]
    .filter(Boolean)
    .join(' · ');
}

export default function LoyaltyTransactions({ navigation, route }: Props) {
  const { t, language } = useT();
  const showToast = useToast(s => s.showToast);
  const [filters, setFilters] = useState<TxFilters>({
    branch: route.params?.branchId,
  });
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const { busy, run } = useLoyaltyAction();
  const key = JSON.stringify(filters);
  const q = useLoyaltyData(() => fetchTransactions(filters, 1), key);

  useEffect(() => {
    const timer = setTimeout(() => {
      const text = query.trim();
      setFilters(old => ((old.q ?? '') === text ? old : { ...old, q: text }));
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  // Older pages are added below the first one, and dropped when the first one is read again.
  const [more, setMore] = useState<{ first: TxPage; pages: TxPage[] } | null>(
    null,
  );
  const pages = q.data
    ? [q.data, ...(more?.first === q.data ? more.pages : [])]
    : [];
  const last = pages[pages.length - 1];
  const seen = new Set<string>();
  // A new scan shifts the pages, which would repeat a row.
  const items = pages
    .flatMap(p => p.items)
    .filter(tx => !seen.has(tx.id) && seen.add(tx.id));
  const loadingMore = useRef(false);
  const [showMore, setShowMore] = useState(false);
  const loadMore = async () => {
    const first = q.data;
    if (!first || !last?.hasMore || loadingMore.current) return;
    loadingMore.current = true;
    setShowMore(true);
    try {
      const next = await withLoyaltySession(() =>
        fetchTransactions(filters, last.page + 1),
      );
      setMore(old => ({
        first,
        pages: [...(old?.first === first ? old.pages : []), next],
      }));
    } catch (err) {
      showToast(extractLoyaltyError(err), 'error');
    } finally {
      loadingMore.current = false;
      setShowMore(false);
    }
  };

  // The choices only come with a first page; keep them while another filter loads.
  const choices = useRef<TxPage['filters']>(null);
  if (q.data?.filters) choices.current = q.data.filters;
  const set = (patch: TxFilters) => setFilters(old => ({ ...old, ...patch }));
  const active = (['type', 'program', 'branch', 'from', 'to'] as const).filter(
    k => filters[k],
  ).length;

  const reverse = (tx: TxItem) =>
    confirmThen(
      {
        title: t('loyalty.reverseTitle'),
        message: t('loyalty.reverseMsg'),
        confirmLabel: t('loyalty.reverseBtn'),
        tone: 'danger',
      },
      async () => {
        const done = await run(() =>
          reverseLoyaltyTransaction(tx.id, 'Reversed from Business Owner App'),
        );
        if (!done) return;
        if (!done.message)
          showToast(done.summary || t('loyalty.reversedSuccess'), 'success');
        q.reload();
      },
    );

  return (
    <LoyaltyPage
      title={t('web.path.transactions')}
      onBack={navigation.goBack}
      scroll={false}
      right={
        <HeaderButton
          label={t('lm.filters')}
          icon={SlidersHorizontal}
          onPress={() => setOpen(v => !v)}
        />
      }
      top={
        <View style={styles.search}>
          <Search size={17} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder={t('cust.searchPh')}
            accessibilityLabel={t('cust.searchPh')}
            placeholderTextColor={colors.placeholder}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            returnKeyType="search"
          />
        </View>
      }
    >
      <FlatList
        data={items}
        keyExtractor={tx => tx.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={q.refreshing}
            onRefresh={q.refresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.head}>
            {open ? (
              <Card title={t('lm.filters')}>
                <SelectField
                  label={t('lm.tx.type')}
                  value={filters.type ?? ''}
                  onChange={type => set({ type })}
                  options={[
                    { value: '', label: t('lm.tx.allTypes') },
                    ...TYPES.map(v => ({
                      value: v,
                      label: t(`lm.tx.${v}` as TranslationKey),
                    })),
                  ]}
                />
                <SelectField
                  label={t('lm.program')}
                  value={filters.program ?? ''}
                  onChange={program => set({ program })}
                  options={[
                    { value: '', label: t('lm.allPrograms') },
                    ...(choices.current?.programs ?? []).map(p => ({
                      value: p.id,
                      label: p.name,
                    })),
                  ]}
                />
                {choices.current?.branches.length ? (
                  <SelectField
                    label={t('lm.branch')}
                    value={filters.branch ?? ''}
                    onChange={branch => set({ branch })}
                    options={[
                      { value: '', label: t('lm.tx.allBranches') },
                      ...choices.current.branches.map(b => ({
                        value: b.id,
                        label: b.active
                          ? b.name
                          : `${b.name} (${t('lm.br.closed')})`,
                      })),
                      { value: 'none', label: t('lm.tx.noBranch') },
                    ]}
                  />
                ) : null}
                <View style={styles.dates}>
                  <DatePicker
                    label={t('lm.from')}
                    containerStyle={styles.date}
                    placeholder={t('lm.chooseDate')}
                    value={filters.from}
                    maxDate={filters.to}
                    onChange={from => set({ from })}
                  />
                  <DatePicker
                    label={t('lm.to')}
                    containerStyle={styles.date}
                    placeholder={t('lm.chooseDate')}
                    value={filters.to}
                    minDate={filters.from}
                    onChange={to => set({ to })}
                  />
                </View>
                <View style={ui.buttons}>
                  <Button
                    style={ui.grow}
                    kind="outline"
                    label={t('lm.tx.clear')}
                    disabled={!active}
                    onPress={() => setFilters({ q: filters.q })}
                  />
                  <Button
                    style={ui.grow}
                    label={t('lm.done')}
                    onPress={() => setOpen(false)}
                  />
                </View>
              </Card>
            ) : active ? (
              <View style={styles.activeRow}>
                <Pill label={t('lm.tx.active', { n: active })} tone="info" />
                <TextLink
                  label={t('lm.tx.clear')}
                  onPress={() => setFilters({ q: filters.q })}
                />
              </View>
            ) : null}
            {q.data ? (
              <Text style={styles.total}>
                {t('lm.tx.count', { n: count(q.data.total) })}
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          q.data ? (
            <Empty
              icon={ArrowLeftRight}
              title={t(active || filters.q ? 'lm.tx.noMatch' : 'lm.tx.none')}
              text={active || filters.q ? undefined : t('lm.tx.noneText')}
            />
          ) : (
            <PageState error={q.error} onRetry={q.refresh} />
          )
        }
        ListFooterComponent={
          showMore ? <ActivityIndicator color={colors.primary} /> : null
        }
        renderItem={({ item: tx }) => {
          const moved = change(tx, t);
          return (
            <View style={styles.tx}>
              <View style={styles.line}>
                <Text style={styles.customer} numberOfLines={1}>
                  {tx.customerName}
                </Text>
                <Text
                  style={[
                    styles.change,
                    moved.startsWith('-') && styles.minus,
                    tx.reversed && styles.struck,
                  ]}
                >
                  {moved}
                </Text>
              </View>
              <Text style={styles.text}>
                {[
                  t(`lm.tx.${tx.type}` as TranslationKey),
                  tx.programName,
                  tx.rewardName,
                  tx.purchaseAmountCents
                    ? t('lm.tx.bill', { amount: money(tx.purchaseAmountCents) })
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              <View style={styles.line}>
                <Text style={[styles.meta, ui.flex1]}>
                  {[
                    dayTime(tx.createdAt, language),
                    tx.branchName,
                    tx.staffName && t('lm.tx.by', { name: tx.staffName }),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                {tx.reversed ? (
                  <Pill label={t('home.reversed')} />
                ) : q.data?.canReverse && tx.reversible ? (
                  <TextLink
                    danger
                    disabled={busy}
                    label={t('loyalty.reverseBtn')}
                    onPress={() => reverse(tx)}
                  />
                ) : null}
              </View>
            </View>
          );
        }}
      />
    </LoyaltyPage>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 15 },
  list: { padding: 14, paddingBottom: 110, gap: 10 },
  head: { gap: 10 },
  dates: { flexDirection: 'row', gap: 10 },
  date: { flex: 1, marginBottom: 0 },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  total: { fontSize: 12, fontWeight: '600', color: '#5C6B68' },
  tx: {
    gap: 4,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  customer: { flex: 1, fontSize: 14, fontWeight: '800', color: colors.text },
  change: { fontSize: 13, fontWeight: '800', color: '#05603F' },
  minus: { color: '#A8190F' },
  struck: { color: colors.textMuted, textDecorationLine: 'line-through' },
  text: { fontSize: 13, lineHeight: 18, color: '#5C6B68' },
  meta: { fontSize: 12, lineHeight: 17, color: colors.textMuted },
});
