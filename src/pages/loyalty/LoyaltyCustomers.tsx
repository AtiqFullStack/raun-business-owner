import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ArrowLeft, Search, UserCheck } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import CommonHeader from '../../components/CommonHeader';
import {
  extractLoyaltyError,
  fetchMerchantCustomers,
  isLoyaltyUnauthorized,
  type MerchantCustomerItem,
} from '../../services/loyaltyService';
import { useLoyaltyAuth } from '../../store/useLoyaltyAuth';
import { useToast } from '../../store/useToast';
import { colors } from '../../styles/theme';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT } from '../../i18n';

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyCustomers'>;

function formatBalance(
  item: MerchantCustomerItem,
  t: ReturnType<typeof useT>['t'],
): string {
  switch (item.programType) {
    case 'STAMP':
      return t('loyalty.deltaStamps', { n: item.stamps });
    case 'BUY_X_GET_Y':
      return `${item.stamps} ${item.itemLabel || t('scan.unitItems')}`;
    case 'VISIT':
      return t('loyalty.deltaVisits', { n: item.visits });
    case 'SPEND':
      return `B$ ${(item.spendProgressCents / 100).toFixed(2)}`;
    case 'CASHBACK':
      return `B$ ${(item.cashbackBalanceCents / 100).toFixed(2)}`;
    default:
      return t('loyalty.deltaPts', { n: item.points });
  }
}

export default function LoyaltyCustomers({ navigation }: Props) {
  const { t } = useT();
  const showToast = useToast(s => s.showToast);
  const clearLoyaltySession = useLoyaltyAuth(s => s.clearLoyaltySession);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<MerchantCustomerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(
    async (q: string, pull = false) => {
      // Only the newest search may update the list: slower old replies are dropped.
      const id = ++requestId.current;
      if (pull) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const list = await fetchMerchantCustomers(q);
        if (id === requestId.current) setItems(list);
      } catch (err) {
        if (id !== requestId.current) return;
        if (isLoyaltyUnauthorized(err)) {
          clearLoyaltySession();
          showToast(t('loyalty.sessionExpired'), 'error');
          navigation.navigate('LoyaltyHub');
          return;
        }
        setError(extractLoyaltyError(err));
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [clearLoyaltySession, showToast, navigation, t],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      load(query.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [query, load]);

  return (
    <View style={styles.screen}>
      <CommonHeader
        useSafeAreaTop
        title={t('cust.title')}
        subtitle={t('cust.subtitle')}
        left={
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.headerBtn}
            accessibilityLabel={t('common.back')}
          >
            <ArrowLeft size={20} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />

      <View style={styles.searchWrap}>
        <Search size={16} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder={t('cust.searchPh')}
          placeholderTextColor={colors.placeholder}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
        />
        {loading && items.length > 0 ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : null}
      </View>

      {error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => load(query.trim())}
          >
            <Text style={styles.retryText}>{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : loading && items.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(query.trim(), true)}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.8}
              onPress={() =>
                navigation.navigate('LoyaltyScan', {
                  initialCode: item.memberCode,
                })
              }
            >
              <View style={styles.cardTop}>
                <View style={styles.avatar}>
                  <UserCheck size={16} color={colors.primary} />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.name}>{item.customerName}</Text>
                  <Text style={styles.meta}>
                    {t('cust.codePrefix', {
                      phone: item.phone,
                      code: item.memberCode,
                    })}
                  </Text>
                </View>
                <View style={styles.balBadge}>
                  <Text style={styles.balText}>{formatBalance(item, t)}</Text>
                </View>
              </View>
              <View style={styles.cardFooter}>
                <Text style={styles.progName}>{item.programName}</Text>
                {item.tierName ? (
                  <Text style={styles.tierPill}>{item.tierName}</Text>
                ) : null}
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyText}>{t('cust.empty')}</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceMuted },
  headerBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 14,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 14 },
  list: { paddingHorizontal: 14, paddingBottom: 110, gap: 10 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.secondaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: { flex: 1 },
  name: { fontSize: 14, fontWeight: '700', color: colors.text },
  meta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  balBadge: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  balText: { fontSize: 11, fontWeight: '700', color: colors.success },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  progName: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  tierPill: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  errorText: { color: colors.error, fontSize: 13, textAlign: 'center' },
  emptyText: { color: colors.textMuted, fontSize: 13 },
  retryBtn: {
    marginTop: 12,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  retryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
});
