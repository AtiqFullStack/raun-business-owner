import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CircleCheck, CircleX } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Card,
  Line,
  LoyaltyPage,
  Notice,
  PageState,
  SelectField,
  StatusPill,
} from '../../components/loyalty/ui';
import { useLoyaltyAction, useLoyaltyData } from '../../hooks/useLoyaltyData';
import {
  fetchCheckout,
  sendBilling,
} from '../../services/loyaltyManageService';
import { colors } from '../../styles/theme';
import { day, dayTime, money } from '../../utils/loyalty';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT, type TranslationKey } from '../../i18n';

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyCheckout'>;

/**
 * Paying for a plan. Until a real payment gateway is connected the portal answers `test: true`,
 * and the owner marks the payment successful or failed; nothing changes before that.
 */
export default function LoyaltyCheckout({ navigation, route }: Props) {
  const { t, language } = useT();
  const { paymentId } = route.params;
  const q = useLoyaltyData(() => fetchCheckout(paymentId), paymentId);
  const { busy, run } = useLoyaltyAction();
  const [method, setMethod] = useState('CARD');
  const p = q.data;
  const methodName = (m: string) => t(`lm.pay.method.${m}` as TranslationKey);
  const toPlan = () => navigation.popTo('LoyaltySubscription');

  const complete = async (outcome: 'success' | 'fail') => {
    await run(() =>
      sendBilling({ action: 'complete', paymentId, outcome, method }),
    );
    q.reload(); // also after an error: the payment may already be closed
  };
  const retry = async () => {
    const r = await run(() =>
      sendBilling({ action: 'payInvoice', invoiceId: p!.invoice.id }),
    );
    if (r?.paymentId)
      navigation.replace('LoyaltyCheckout', { paymentId: r.paymentId });
  };
  const cancel = async () => {
    if (await run(() => sendBilling({ action: 'cancelPayment', paymentId })))
      toPlan();
  };

  const paid = p?.status === 'SUCCEEDED';
  return (
    <LoyaltyPage
      title={t('lm.pay.title')}
      onBack={navigation.goBack}
      refreshing={q.refreshing}
      onRefresh={q.refresh}
    >
      {!p ? (
        <PageState error={q.error} onRetry={q.refresh} />
      ) : (
        <>
          {p.status !== 'PENDING' ? (
            <Card>
              <View style={styles.result}>
                {paid ? (
                  <CircleCheck size={52} color={colors.success} />
                ) : (
                  <CircleX
                    size={52}
                    color={
                      p.status === 'FAILED' ? colors.error : colors.textMuted
                    }
                  />
                )}
                <Text style={styles.resultTitle}>
                  {t(
                    paid
                      ? 'lm.pay.done'
                      : p.status === 'FAILED'
                      ? 'lm.pay.failed'
                      : 'lm.pay.cancelled',
                  )}
                </Text>
                {!paid && p.failureReason ? (
                  <Text style={styles.reason}>{p.failureReason}</Text>
                ) : null}
              </View>
            </Card>
          ) : null}

          <Card
            title={p.invoice.description}
            note={p.invoice.number}
            right={<StatusPill status={p.status} />}
          >
            <Line label={t('lm.pay.business')} value={p.merchantName} />
            {p.planName ? (
              <Line label={t('lm.pay.plan')} value={p.planName} />
            ) : null}
            {p.invoice.periodStart && p.invoice.periodEnd ? (
              <Line
                label={t('lm.pay.period')}
                value={`${day(p.invoice.periodStart, language)} – ${day(
                  p.invoice.periodEnd,
                  language,
                )}`}
              />
            ) : null}
            {p.creditCents > 0 ? (
              <Line label={t('lm.pay.credit')} value={money(-p.creditCents)} />
            ) : null}
            {p.method ? (
              <Line label={t('lm.pay.method')} value={methodName(p.method)} />
            ) : null}
            {p.reference ? (
              <Line label={t('lm.pay.reference')} value={p.reference} />
            ) : null}
            {p.completedAt ? (
              <Line
                label={t('lm.pay.when')}
                value={dayTime(p.completedAt, language)}
              />
            ) : null}
            <Line
              strong
              label={t('lm.pay.total')}
              value={money(p.amountCents)}
            />
          </Card>

          {p.status === 'PENDING' ? (
            <>
              {p.test ? (
                <Notice title={t('lm.pay.testTitle')} text={t('lm.pay.test')} />
              ) : null}
              {p.test ? (
                <Card>
                  <SelectField
                    label={t('lm.pay.method')}
                    value={method}
                    onChange={setMethod}
                    options={p.methods.map(m => ({
                      value: m,
                      label: methodName(m),
                    }))}
                  />
                  <Button
                    busy={busy}
                    label={t('lm.pay.markPaid', {
                      amount: money(p.amountCents),
                    })}
                    onPress={() => complete('success')}
                  />
                  <Button
                    kind="danger"
                    disabled={busy}
                    label={t('lm.pay.markFailed')}
                    onPress={() => complete('fail')}
                  />
                </Card>
              ) : null}
              <Button
                kind="outline"
                disabled={busy}
                label={t('lm.pay.cancel')}
                onPress={cancel}
              />
            </>
          ) : (
            <>
              {p.status === 'FAILED' && p.invoice.status === 'FAILED' ? (
                <Button
                  busy={busy}
                  label={t('common.tryAgain')}
                  onPress={retry}
                />
              ) : null}
              {paid ? (
                <Button
                  label={t('lm.pay.viewInvoice')}
                  onPress={() =>
                    navigation.navigate('LoyaltyInvoice', {
                      invoiceId: p.invoice.id,
                    })
                  }
                />
              ) : null}
              <Button
                kind="outline"
                label={t('lm.pay.back')}
                onPress={toPlan}
              />
            </>
          )}
        </>
      )}
    </LoyaltyPage>
  );
}

const styles = StyleSheet.create({
  result: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  resultTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
  },
  reason: { fontSize: 13, color: '#5C6B68', textAlign: 'center' },
});
