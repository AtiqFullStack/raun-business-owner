import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import DailyChart from '../../components/loyalty/DailyChart';
import {
  Card,
  LoyaltyPage,
  PageState,
  Segments,
  Stats,
} from '../../components/loyalty/ui';
import { useLoyaltyData } from '../../hooks/useLoyaltyData';
import { fetchAnalytics } from '../../services/loyaltyManageService';
import { colors } from '../../styles/theme';
import { count, money, percent } from '../../utils/loyalty';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT, type TranslationKey } from '../../i18n';

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyAnalytics'>;
type Range = '7' | '30' | '90';

const CHARTS = [
  ['visits', count],
  ['members', count],
  ['spend', money],
  ['redemptions', count],
] as const;

export default function LoyaltyAnalytics({ navigation }: Props) {
  const { t } = useT();
  const [days, setDays] = useState<Range>('30');
  const q = useLoyaltyData(() => fetchAnalytics(Number(days)), days);
  const a = q.data;
  const period = t('lm.ana.days', { n: days });

  return (
    <LoyaltyPage
      title={t('web.path.analytics')}
      onBack={navigation.goBack}
      refreshing={q.refreshing}
      onRefresh={q.refresh}
      top={
        <Segments
          value={days}
          onChange={setDays}
          options={(['7', '30', '90'] as Range[]).map(n => ({
            value: n,
            label: t('lm.ana.days', { n }),
          }))}
        />
      }
    >
      {!a ? (
        <PageState error={q.error} onRetry={q.refresh} />
      ) : (
        <>
          <Text style={styles.section}>{t('web.path.customers')}</Text>
          <Stats
            items={[
              {
                label: t('lm.ana.members'),
                value: count(a.customers.totalMembers),
              },
              {
                label: t('loyalty.newMembersHeader'),
                value: count(a.customers.newMembers),
              },
              {
                label: t('lm.ana.active'),
                value: count(a.customers.activeMembers),
              },
              {
                label: t('loyalty.insReturning'),
                value: count(a.customers.returningCustomers),
              },
            ]}
          />
          <Text style={styles.section}>{t('lm.ana.given')}</Text>
          <Stats
            items={[
              {
                label: t('lm.ana.points'),
                value: count(a.loyalty.pointsIssued),
                hint: t('lm.ana.used', {
                  n: count(a.loyalty.pointsRedeemed),
                }),
              },
              {
                label: t('lm.ana.stamps'),
                value: count(a.loyalty.stampsIssued),
                hint: t('lm.ana.used', {
                  n: count(a.loyalty.stampsRedeemed),
                }),
              },
              {
                label: t('lm.ana.rewards'),
                value: count(a.loyalty.rewardsRedeemed),
                hint: t('lm.ana.vouchers', {
                  n: count(a.loyalty.vouchersIssued),
                }),
              },
              {
                label: t('lm.ana.cashback'),
                value: money(a.loyalty.cashbackIssuedCents),
                hint: t('lm.ana.used', {
                  n: money(a.loyalty.cashbackUsedCents),
                }),
              },
            ]}
          />
          <Text style={styles.section}>{t('lm.ana.howOften')}</Text>
          <Stats
            items={[
              {
                label: t('loyalty.insRepeat'),
                value: percent(a.rates.repeatCustomerRate),
              },
              {
                label: t('loyalty.insRetention'),
                value: percent(a.rates.retentionRate),
              },
              {
                label: t('lm.ana.avgVisits'),
                value: a.rates.avgVisits.toFixed(1),
              },
              {
                label: t('lm.ana.avgSpend'),
                value: money(a.rates.avgSpendCents),
              },
            ]}
          />

          {CHARTS.map(([key, format]) => (
            <DailyChart
              key={`${key}${a.days}`}
              title={t(`lm.ana.chart.${key}` as TranslationKey)}
              totalLabel={period}
              format={format}
              points={a.series.map(s => ({ label: s.label, value: s[key] }))}
            />
          ))}

          <Ranking
            title={t('lm.ana.topRewards')}
            empty={t('lm.ana.noRewards')}
            rows={a.topRewards.map(r => ({ ...r, value: r.count }))}
          />
          <Ranking
            title={t('web.path.campaigns')}
            empty={t('lm.camp.none')}
            rows={a.campaigns
              .slice(0, 5)
              .map(c => ({ ...c, value: c.participations }))}
          />
          {a.tiers.length ? (
            <Ranking
              title={t('lm.ana.tiers')}
              empty=""
              rows={a.tiers.map(x => ({
                id: x.label,
                name: x.label,
                value: x.value,
              }))}
            />
          ) : null}
        </>
      )}
    </LoyaltyPage>
  );
}

function Ranking({
  title,
  empty,
  rows,
}: {
  title: string;
  empty: string;
  rows: Array<{ id: string; name: string; value: number }>;
}) {
  const max = Math.max(...rows.map(r => r.value), 1);
  return (
    <Card title={title}>
      {rows.length === 0 ? <Text style={styles.muted}>{empty}</Text> : null}
      {rows.map(r => (
        <View key={r.id} style={styles.rank}>
          <View style={styles.rankHead}>
            <Text style={styles.rankName} numberOfLines={1}>
              {r.name}
            </Text>
            <Text style={styles.rankValue}>{count(r.value)}</Text>
          </View>
          <View style={styles.track}>
            <View
              style={[styles.fill, { width: `${(r.value / max) * 100}%` }]}
            />
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  section: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginTop: 6,
  },
  muted: { fontSize: 13, color: '#5C6B68' },
  rank: { gap: 6 },
  rankHead: { flexDirection: 'row', gap: 12 },
  rankName: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.text },
  rankValue: { fontSize: 13, fontWeight: '800', color: colors.text },
  track: { height: 6, borderRadius: 3, backgroundColor: '#E3EAE8' },
  fill: { height: 6, borderRadius: 3, backgroundColor: '#0F8378' },
});
