import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Coins } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Card,
  Empty,
  Line,
  LoyaltyPage,
  Notice,
  PageState,
  Stats,
  StatusPill,
} from '../../components/loyalty/ui';
import { useLoyaltyData } from '../../hooks/useLoyaltyData';
import { fetchSettlement } from '../../services/loyaltyManageService';
import { colors } from '../../styles/theme';
import { count, day, money, month } from '../../utils/loyalty';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT } from '../../i18n';

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltySettlement'>;

/** Raun Points money: what the business owes Raun for points, and what Raun owes it for perks. */
export default function LoyaltySettlement({ navigation }: Props) {
  const { t, language } = useT();
  const q = useLoyaltyData(fetchSettlement);
  const s = q.data;
  const net = (cents: number) =>
    cents > 0
      ? t('lm.set.youPay', { amount: money(cents) })
      : cents < 0
      ? t('lm.set.raunPays', { amount: money(-cents) })
      : t('lm.set.nothing');

  return (
    <LoyaltyPage
      title={t('web.path.settlement')}
      onBack={navigation.goBack}
      refreshing={q.refreshing}
      onRefresh={q.refresh}
    >
      {!s ? (
        <PageState error={q.error} onRetry={q.refresh} />
      ) : !s.current ? (
        <Empty
          icon={Coins}
          title={t('lm.set.notPartner')}
          text={t('lm.set.notPartnerText')}
        />
      ) : (
        <>
          {s.partner ? null : (
            <Notice
              tone="warn"
              title={t('lm.set.paused')}
              text={t('lm.set.pausedText')}
            />
          )}
          <Card
            title={t('lm.set.soFar', {
              month: month(s.current.periodStart, language),
            })}
            note={t('lm.set.draftNote')}
          >
            <Text style={styles.net}>{net(s.current.netCents)}</Text>
          </Card>
          <Stats
            items={[
              {
                label: t('lm.set.issued'),
                value: count(s.current.pointsIssued),
                hint: t('lm.set.perPoint', {
                  // The fee can be a fraction of a cent.
                  fee: `B$ ${(s.feeCentsPerPoint / 100).toFixed(
                    Number.isInteger(s.feeCentsPerPoint) ? 2 : 4,
                  )}`,
                }),
              },
              {
                label: t('lm.set.fee'),
                value: money(s.current.issuanceFeeCents),
              },
              {
                label: t('lm.set.perks'),
                value: count(s.current.redemptions),
              },
              {
                label: t('lm.set.back'),
                value: money(s.current.redemptionValueCents),
              },
            ]}
          />
          <Text style={styles.section}>{t('lm.set.statements')}</Text>
          {s.statements.length === 0 ? (
            <Text style={styles.muted}>{t('lm.set.noStatements')}</Text>
          ) : null}
          {s.statements.map(x => (
            <Card
              key={x.id}
              title={month(x.periodStart, language)}
              note={net(x.netCents)}
              right={<StatusPill status={x.status} />}
            >
              <Line label={t('lm.set.issued')} value={count(x.pointsIssued)} />
              <Line label={t('lm.set.fee')} value={money(x.issuanceFeeCents)} />
              <Line label={t('lm.set.perks')} value={count(x.redemptions)} />
              <Line
                label={t('lm.set.back')}
                value={money(x.redemptionValueCents)}
              />
              {x.paidAt ? (
                <Line
                  label={t('lm.inv.paid')}
                  value={[day(x.paidAt, language), x.paymentRef]
                    .filter(Boolean)
                    .join(' · ')}
                />
              ) : null}
            </Card>
          ))}
        </>
      )}
    </LoyaltyPage>
  );
}

const styles = StyleSheet.create({
  net: { fontSize: 20, fontWeight: '800', color: colors.text },
  section: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginTop: 6,
  },
  muted: { fontSize: 13, color: '#5C6B68' },
});
