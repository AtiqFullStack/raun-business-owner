import React from 'react';
import { Share } from 'react-native';
import { Share2 } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Card,
  HeaderButton,
  Line,
  LoyaltyPage,
  PageState,
  StatusPill,
} from '../../components/loyalty/ui';
import { useLoyaltyAction, useLoyaltyData } from '../../hooks/useLoyaltyData';
import { fetchInvoice, sendBilling } from '../../services/loyaltyManageService';
import { day, money } from '../../utils/loyalty';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT, type TranslationKey } from '../../i18n';

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyInvoice'>;

export default function LoyaltyInvoice({ navigation, route }: Props) {
  const { t, language } = useT();
  const { invoiceId } = route.params;
  const q = useLoyaltyData(() => fetchInvoice(invoiceId), invoiceId);
  const { busy, run } = useLoyaltyAction();
  const i = q.data;
  const lines: Array<[string, string]> = i
    ? (
        [
          ['lm.inv.number', i.number],
          ['lm.inv.issued', day(i.issuedAt, language)],
          ['lm.inv.due', i.dueAt && day(i.dueAt, language)],
          ['lm.inv.paid', i.paidAt && day(i.paidAt, language)],
          [
            'lm.pay.period',
            i.periodStart &&
              `${day(i.periodStart, language)} – ${day(i.periodEnd, language)}`,
          ],
          ['lm.pay.method', i.paymentMethod],
          ['lm.pay.reference', i.paymentRef],
        ] as Array<[TranslationKey, string | null]>
      )
        .filter((l): l is [TranslationKey, string] => Boolean(l[1]))
        .map(([key, value]) => [t(key), value])
    : [];
  const pay = async () => {
    const r = await run(() => sendBilling({ action: 'payInvoice', invoiceId }));
    if (r?.paymentId)
      navigation.navigate('LoyaltyCheckout', { paymentId: r.paymentId });
  };
  const share = () =>
    i &&
    Share.share({
      message: [
        `Raun · ${t('lm.inv.title')}`,
        i.description,
        `${t('lm.inv.to')}: ${i.billedTo.name}`,
        ...lines.map(([label, value]) => `${label}: ${value}`),
        `${t('lm.pay.total')}: ${money(i.amountCents)}`,
        t(`lm.status.${i.status}` as TranslationKey),
      ].join('\n'),
    }).catch(() => undefined);

  return (
    <LoyaltyPage
      title={t('lm.inv.title')}
      subtitle={i?.number}
      onBack={navigation.goBack}
      refreshing={q.refreshing}
      onRefresh={q.refresh}
      right={
        i ? (
          <HeaderButton label={t('lm.share')} icon={Share2} onPress={share} />
        ) : undefined
      }
    >
      {!i ? (
        <PageState error={q.error} onRetry={q.refresh} />
      ) : (
        <>
          <Card
            title={i.description}
            note={t('lm.inv.from')}
            right={<StatusPill status={i.status} />}
          >
            {lines.map(([label, value]) => (
              <Line key={label} label={label} value={value} />
            ))}
            <Line
              strong
              label={t('lm.pay.total')}
              value={money(i.amountCents)}
            />
          </Card>
          <Card
            title={t('lm.inv.to')}
            note={[
              i.billedTo.name,
              i.billedTo.address,
              i.billedTo.email,
              i.billedTo.phone,
            ]
              .filter(Boolean)
              .join('\n')}
          />
          {i.status === 'PENDING' || i.status === 'FAILED' ? (
            <Button busy={busy} label={t('lm.inv.pay')} onPress={pay} />
          ) : null}
        </>
      )}
    </LoyaltyPage>
  );
}
