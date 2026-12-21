import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check, Sparkles } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Card,
  Line,
  LoyaltyPage,
  Notice,
  PageState,
  Pill,
  Row,
  StatusPill,
} from '../../components/loyalty/ui';
import { useLoyaltyAction, useLoyaltyData } from '../../hooks/useLoyaltyData';
import {
  fetchBilling,
  sendBilling,
  type BillingAction,
  type Plan,
} from '../../services/loyaltyManageService';
import { colors } from '../../styles/theme';
import { day, money } from '../../utils/loyalty';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT } from '../../i18n';
import { confirmThen } from '../../store/useConfirm';

type Props = NativeStackScreenProps<
  LoyaltyStackParamList,
  'LoyaltySubscription'
>;

/** The loyalty plan: what is active, changing it, and every invoice and payment (PRS §6.11, §8). */
export default function LoyaltySubscription({ navigation }: Props) {
  const { t, language } = useT();
  const q = useLoyaltyData(fetchBilling);
  const { busy, run } = useLoyaltyAction();
  const b = q.data;
  const [picked, setPicked] = useState<string | null>(null);

  const send = async (input: BillingAction) => {
    const r = await run(() => sendBilling(input));
    if (!r) return;
    if (r.paymentId)
      navigation.navigate('LoyaltyCheckout', { paymentId: r.paymentId });
    else q.reload();
  };
  const ask = (title: string, text: string, input: BillingAction) =>
    confirmThen(
      { title, message: text, confirmLabel: t('common.continue') },
      () => send(input),
    );
  const choose = (p: Plan) => {
    if (!b?.live) return send({ action: 'subscribe', planId: p.id });
    const text =
      b.state === 'TRIAL'
        ? t('lm.sub.trialAsk', { name: p.name })
        : p.upgrade
        ? t('lm.sub.upgradeAsk', { name: p.name })
        : t('lm.sub.downgradeAsk', {
            name: p.name,
            date: day(b.currentPeriodEnd, language),
          });
    return ask(t('lm.sub.change'), text, {
      action: 'changePlan',
      planId: p.id,
    });
  };
  const planButton = (p: Plan) => {
    if (b?.live)
      return b.state === 'TRIAL'
        ? t('lm.sub.payNow', { name: p.name })
        : t(p.upgrade ? 'lm.sub.upgrade' : 'lm.sub.downgrade', {
            name: p.name,
          });
    if (p.trialDays) return t('lm.sub.startTrial', { days: p.trialDays });
    return t(b?.state === 'GRACE' ? 'loyalty.renew' : 'lm.sub.choose');
  };

  // Until the owner picks one: the plan they are on, else the first plan.
  const selected =
    b?.plans.find(p => p.id === picked) ??
    b?.plans.find(p => p.current) ??
    b?.plans[0];
  const monthly = b?.plans.find(p => p.interval === 'MONTHLY');
  const perMonth = (p: Plan) => {
    const months = MONTHS[p.interval];
    if (months === 1) return null;
    const each = Math.round(p.priceCents / months);
    const save = monthly
      ? Math.round((1 - each / monthly.priceCents) * 100)
      : 0;
    return save > 0
      ? t('lm.sub.perMonthSave', { amount: money(each), save })
      : t('lm.sub.perMonth', { amount: money(each) });
  };
  const trialDays = b?.plans.find(p => p.trialDays)?.trialDays ?? 0;

  return (
    <LoyaltyPage
      title={t('web.path.subscription')}
      onBack={navigation.goBack}
      refreshing={q.refreshing}
      onRefresh={q.refresh}
    >
      {!b ? (
        <PageState error={q.error} onRetry={q.refresh} />
      ) : (
        <>
          {b.openPayment ? (
            <Notice
              tone="warn"
              title={t('loyalty.payPending')}
              text={t('loyalty.payPendingMsg', {
                amount: money(b.openPayment.amountCents),
                invoice: b.openPayment.invoiceNumber,
              })}
              action={
                <Button
                  label={t('loyalty.payComplete')}
                  onPress={() =>
                    navigation.navigate('LoyaltyCheckout', {
                      paymentId: b.openPayment!.id,
                    })
                  }
                />
              }
            />
          ) : null}
          {b.state === 'GRACE' ? (
            <Notice
              tone="warn"
              title={t('lm.sub.graceTitle')}
              text={t('lm.sub.graceText', {
                ended: day(b.currentPeriodEnd, language),
                grace: day(b.graceEndsAt, language),
              })}
            />
          ) : b.state === 'EXPIRED' ? (
            <Notice
              tone="bad"
              title={t('lm.sub.expiredTitle')}
              text={t('lm.sub.expiredText')}
            />
          ) : null}

          {b.state === 'NONE' ? (
            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <Sparkles size={22} color={colors.secondary} />
              </View>
              <Text style={styles.heroTitle}>
                {trialDays
                  ? t('lm.sub.heroTitle', { days: trialDays })
                  : t('loyalty.subNone')}
              </Text>
              <Text style={styles.heroText}>{t('lm.sub.noneText')}</Text>
            </View>
          ) : (
            <Card
              title={b.planName ?? t('loyalty.subNone')}
              right={<StatusPill status={b.state} />}
            >
              {b.currentPeriodEnd ? (
                <>
                  <Line
                    label={t(
                      b.state === 'TRIAL'
                        ? 'lm.sub.trialEnds'
                        : 'lm.sub.renewal',
                    )}
                    value={day(b.currentPeriodEnd, language)}
                  />
                  {b.live ? (
                    <Line
                      label={t('lm.sub.daysLeft')}
                      value={String(b.daysRemaining)}
                    />
                  ) : null}
                  <Line
                    label={t('lm.sub.autoRenew')}
                    value={t(b.autoRenew ? 'lm.on' : 'lm.off')}
                  />
                  {b.pendingPlanName ? (
                    <Text style={styles.note}>
                      {t('lm.sub.switching', {
                        name: b.pendingPlanName,
                        date: day(b.currentPeriodEnd, language),
                      })}
                    </Text>
                  ) : null}
                  {['TRIAL', 'GRACE', 'EXPIRED'].includes(b.state) ? (
                    <Button
                      busy={busy}
                      label={
                        b.state === 'TRIAL'
                          ? t('lm.sub.payNow', { name: b.planName ?? '' })
                          : t('lm.sub.renewNow')
                      }
                      onPress={() => send({ action: 'renew' })}
                    />
                  ) : null}
                  {b.state === 'CANCELLING' ? (
                    <Button
                      busy={busy}
                      label={t('lm.sub.keep')}
                      onPress={() => send({ action: 'reactivate' })}
                    />
                  ) : null}
                  {b.state === 'ACTIVE' || b.state === 'TRIAL' ? (
                    <Button
                      kind="danger"
                      disabled={busy}
                      label={t('lm.sub.cancel')}
                      onPress={() =>
                        ask(
                          t('lm.sub.cancel'),
                          t('lm.sub.cancelAsk', {
                            date: day(b.currentPeriodEnd, language),
                          }),
                          { action: 'cancel' },
                        )
                      }
                    />
                  ) : null}
                </>
              ) : null}
            </Card>
          )}

          <Text style={styles.section}>
            {t(b.live ? 'lm.sub.change' : 'lm.sub.choosePlan')}
          </Text>
          <Card>
            {b.plans.map(p => {
              const on = p.id === selected?.id;
              const sub = perMonth(p);
              return (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.plan, on && styles.planOn]}
                  onPress={() => setPicked(p.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  <View style={[styles.radio, on && styles.radioOn]}>
                    {on ? <View style={styles.radioDot} /> : null}
                  </View>
                  <View style={styles.planInfo}>
                    <View style={styles.planHead}>
                      <Text style={styles.planName} numberOfLines={1}>
                        {p.name}
                      </Text>
                      {p.current ? (
                        <Pill label={t('lm.sub.yourPlan')} tone="good" />
                      ) : p.interval === 'ANNUAL' ? (
                        <Pill label={t('lm.sub.bestValue')} tone="warn" />
                      ) : null}
                    </View>
                    {sub ? <Text style={styles.planSub}>{sub}</Text> : null}
                  </View>
                  <View style={styles.planPrice}>
                    <Text style={styles.price}>{money(p.priceCents)}</Text>
                    <Text style={styles.per}>
                      {t(`lm.sub.per.${p.interval}`)}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
            {selected ? (
              <View style={styles.features}>
                {selected.description ? (
                  <Text style={styles.note}>{selected.description}</Text>
                ) : null}
                {selected.features.map(f => (
                  <View key={f} style={styles.feature}>
                    <Check size={16} color={colors.success} />
                    <Text style={styles.featureText}>{f}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {selected && !selected.current ? (
              <Button
                busy={busy}
                label={planButton(selected)}
                onPress={() => choose(selected)}
              />
            ) : null}
          </Card>
          <Text style={styles.note}>
            {t('lm.sub.graceNote', { days: b.graceDays })}
          </Text>

          <Card title={t('lm.sub.invoices')}>
            {b.invoices.length === 0 ? (
              <Text style={styles.note}>{t('lm.sub.noInvoices')}</Text>
            ) : null}
            {b.invoices.map((i, n) => (
              <Row
                key={i.id}
                first={n === 0}
                title={i.description}
                text={`${money(i.amountCents)} · ${day(i.issuedAt, language)}`}
                meta={i.number}
                right={<StatusPill status={i.status} />}
                onPress={() =>
                  navigation.navigate('LoyaltyInvoice', { invoiceId: i.id })
                }
              />
            ))}
          </Card>
          {b.payments.length ? (
            <Card title={t('lm.sub.payments')}>
              {b.payments.map((p, n) => (
                <Row
                  key={p.id}
                  first={n === 0}
                  title={p.description}
                  text={`${money(p.amountCents)} · ${day(
                    p.createdAt,
                    language,
                  )}`}
                  meta={p.reference ?? p.invoiceNumber}
                  right={<StatusPill status={p.status} />}
                  onPress={() =>
                    navigation.navigate('LoyaltyCheckout', { paymentId: p.id })
                  }
                />
              ))}
            </Card>
          ) : null}
        </>
      )}
    </LoyaltyPage>
  );
}

const MONTHS: Record<Plan['interval'], number> = {
  MONTHLY: 1,
  QUARTERLY: 3,
  ANNUAL: 12,
};

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.primary,
    borderRadius: 18,
    padding: 18,
    gap: 6,
  },
  heroIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  heroTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  heroText: { fontSize: 13, lineHeight: 19, color: 'rgba(255,255,255,0.85)' },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  planOn: {
    borderColor: colors.primary,
    borderWidth: 1.5,
    backgroundColor: colors.primarySoft,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.borderDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.primary },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  planInfo: { flex: 1, gap: 3 },
  planSub: { fontSize: 12, color: colors.success, fontWeight: '600' },
  planPrice: { alignItems: 'flex-end' },
  features: { gap: 8, paddingTop: 4 },
  section: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
    marginTop: 8,
  },
  note: { fontSize: 13, lineHeight: 19, color: '#5C6B68' },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  planName: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  price: { fontSize: 18, fontWeight: '800', color: colors.text },
  per: { fontSize: 12, fontWeight: '500', color: '#5C6B68' },
  feature: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  featureText: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.text },
});
