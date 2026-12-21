import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowLeft,
  Award,
  Camera,
  CheckCircle2,
  Coins,
  Gift,
  Minus,
  Plus,
  Search,
  Ticket,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import CommonHeader from '../../components/CommonHeader';
import QrScannerModal from '../../components/QrScannerModal';
import {
  applyLoyaltyCashback,
  awardLoyaltyPurchase,
  enrollLoyaltyCustomer,
  extractLoyaltyError,
  fetchMerchantSummary,
  isLoyaltyUnauthorized,
  lookupLoyaltyScan,
  redeemLoyaltyReward,
  redeemLoyaltyVoucher,
  refreshedCustomer,
  type ScanActionResponse,
  type ScanLookupResponse,
} from '../../services/loyaltyService';
import { useLoyaltyAuth } from '../../store/useLoyaltyAuth';
import { useToast } from '../../store/useToast';
import { colors } from '../../styles/theme';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT, type TranslationKey } from '../../i18n';
import { confirmThen } from '../../store/useConfirm';

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyScan'>;
type CustomerResult = Extract<ScanLookupResponse, { kind: 'customer' }>;
type Membership = CustomerResult['memberships'][number];
type TFn = ReturnType<typeof useT>['t'];

const STAMP_TYPES = ['STAMP', 'BUY_X_GET_Y'];
const MAX_QTY = 20;

function money(cents: number) {
  return (cents / 100).toFixed(2);
}

/** Parses "12.5" / "12.50" into cents; null when the text is not a positive amount. */
function toCents(text: string): number | null {
  const n = Number(text.replace(',', '.').trim());
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100);
}

function programTypeLabel(t: TFn, type: string) {
  const key = `scan.type.${type}` as TranslationKey;
  const label = t(key);
  return label === key ? type : label;
}

function voucherStatusLabel(t: TFn, status: string) {
  const key = `scan.voucher.${status}` as TranslationKey;
  const label = t(key);
  return label === key ? status : label;
}

function formatDate(value: string | null) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function progressText(m: Membership) {
  const { unit, current, target } = m.progress;
  if (unit === 'spend') {
    return `B$ ${money(current)}${target ? ` / B$ ${money(target)}` : ''}`;
  }
  if (unit === 'cashback') return `B$ ${money(m.cashbackBalanceCents)}`;
  const label = unit === 'items' ? m.itemLabel || 'items' : unit;
  return target ? `${current} / ${target} ${label}` : `${current} ${label}`;
}

export default function LoyaltyScan({ navigation, route }: Props) {
  const { t } = useT();
  const showToast = useToast(s => s.showToast);
  const clearLoyaltySession = useLoyaltyAuth(s => s.clearLoyaltySession);
  const handleApiError = useCallback(
    (err: unknown) => {
      if (isLoyaltyUnauthorized(err)) {
        clearLoyaltySession();
        showToast(t('loyalty.sessionExpired'), 'error');
        navigation.navigate('LoyaltyHub');
        return;
      }
      showToast(extractLoyaltyError(err), 'error');
    },
    [clearLoyaltySession, showToast, navigation, t],
  );
  const initialCode = route.params?.initialCode ?? '';
  const [code, setCode] = useState(initialCode);
  const [lookingUp, setLookingUp] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [result, setResult] = useState<ScanLookupResponse | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const branches = useLoyaltyAuth(s => s.branches);
  const branchId = useLoyaltyAuth(s => s.branchId);
  const lockedBranchId = useLoyaltyAuth(s => s.lockedBranchId);
  const setBranchId = useLoyaltyAuth(s => s.setBranchId);
  const setBranches = useLoyaltyAuth(s => s.setBranches);

  // Opened straight from Home: load the branch list once so scans land on the right branch.
  useEffect(() => {
    if (useLoyaltyAuth.getState().branches.length) return;
    fetchMerchantSummary()
      .then(res => setBranches(res.branches ?? [], res.staffBranchId ?? null))
      .catch(() => {});
  }, [setBranches]);

  const runLookup = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      setLookingUp(true);
      try {
        const res = await lookupLoyaltyScan(trimmed);
        setResult(res);
        if (res.kind === 'error') {
          showToast(res.message, 'error');
        }
      } catch (err) {
        handleApiError(err);
      } finally {
        setLookingUp(false);
      }
    },
    [handleApiError, showToast],
  );

  // Also runs when the screen is opened again with another customer's code.
  useEffect(() => {
    if (initialCode) {
      setCode(initialCode);
      runLookup(initialCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  const handleScanned = (scanned: string) => {
    setCameraOpen(false);
    setCode(scanned);
    runLookup(scanned);
  };

  const resetForNextCustomer = () => {
    setCode('');
    setResult(null);
  };

  const customer = result?.kind === 'customer' ? result : null;
  const customerId = customer?.customer.id;

  /**
   * Runs one staff action, shows its message and puts the refreshed customer on screen.
   * Falls back to looking the code up again when the server did not send the customer back.
   */
  const runAction = async (
    id: string,
    fn: () => Promise<ScanActionResponse>,
    fallbackMessage: string,
  ): Promise<boolean> => {
    setBusyId(id);
    try {
      const res = await fn();
      const extra =
        res.raunPoints && res.raunPoints > 0
          ? ` (+${res.raunPoints} Raun Points)`
          : '';
      showToast(
        `${res.message || res.summary || fallbackMessage}${extra}`,
        'success',
      );
      const fresh = refreshedCustomer(res);
      if (fresh) setResult(fresh);
      else await runLookup(code);
      return true;
    } catch (err) {
      handleApiError(err);
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const confirm = (title: string, message: string, onYes: () => void) => {
    confirmThen({ title, message, confirmLabel: t('scan.yesGive') }, onYes);
  };

  const handleRedeemVoucher = (voucherCode: string, name: string) =>
    confirm(
      t('scan.confirmVoucherTitle'),
      t('scan.confirmVoucherMsg', { name }),
      () =>
        runAction(
          `voucher:${voucherCode}`,
          () => redeemLoyaltyVoucher(voucherCode, customerId),
          t('scan.redeemedVoucher', { name }),
        ),
    );

  return (
    <View style={styles.screen}>
      <CommonHeader
        useSafeAreaTop
        title={t('scan.title')}
        subtitle={t('scan.subtitle')}
        left={
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.headerBtn}
            accessibilityLabel={t('common.back')}
          >
            <ArrowLeft size={20} color="#FFFFFF" />
          </TouchableOpacity>
        }
        right={
          <TouchableOpacity
            onPress={() => setCameraOpen(true)}
            style={styles.headerBtn}
            accessibilityLabel={t('scan.cameraTitle')}
          >
            <Camera size={18} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.lookupCard}>
          <Text style={styles.label}>{t('scan.findCustomer')}</Text>
          <View style={styles.inputRow}>
            <Search size={16} color={colors.textMuted} />
            <TextInput
              style={styles.input}
              placeholder={t('scan.codePh')}
              placeholderTextColor={colors.placeholder}
              value={code}
              onChangeText={setCode}
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={() => runLookup(code)}
            />
            {code ? (
              <TouchableOpacity
                onPress={resetForNextCustomer}
                hitSlop={8}
                accessibilityLabel={t('scan.nextCustomer')}
              >
                <X size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>
          <View style={styles.btnRow}>
            <TouchableOpacity
              style={[styles.primaryBtn, !code.trim() && styles.btnDisabled]}
              onPress={() => runLookup(code)}
              disabled={lookingUp || !code.trim()}
            >
              {lookingUp ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.primaryBtnText}>{t('scan.verifyBtn')}</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => setCameraOpen(true)}
            >
              <Camera size={16} color={colors.primary} />
              <Text style={styles.outlineBtnText}>{t('scan.cameraBtn')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {branches.length > 1 || lockedBranchId ? (
          <View style={styles.branchCard}>
            <Text style={styles.subLabel}>{t('scan.branchLabel')}</Text>
            {lockedBranchId ? (
              <Text style={styles.meta}>
                {branches.find(b => b.id === lockedBranchId)?.name ??
                  t('scan.branchYours')}
              </Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.branchRow}
              >
                {branches.map(b => {
                  const active = b.id === branchId;
                  return (
                    <TouchableOpacity
                      key={b.id}
                      style={[
                        styles.branchChip,
                        active && styles.branchChipActive,
                      ]}
                      onPress={() => setBranchId(active ? null : b.id)}
                    >
                      <Text
                        style={[
                          styles.branchChipText,
                          active && styles.branchChipTextActive,
                        ]}
                      >
                        {b.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
            {!lockedBranchId && !branchId ? (
              <Text style={styles.fieldHint}>{t('scan.branchPick')}</Text>
            ) : null}
          </View>
        ) : null}

        {!result ? (
          <View style={styles.tipsCard}>
            <Text style={styles.meta}>{t('scan.emptyHint')}</Text>
            <Text style={styles.tip}>{t('scan.tip1')}</Text>
            <Text style={styles.tip}>{t('scan.tip2')}</Text>
            <Text style={styles.tip}>{t('scan.tip3')}</Text>
          </View>
        ) : null}

        {result?.kind === 'error' ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{result.message}</Text>
          </View>
        ) : null}

        {result?.kind === 'voucher' ? (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ticket size={18} color={colors.primary} />
              <Text style={styles.cardTitle}>{result.voucher.rewardName}</Text>
              <StatusPill
                text={voucherStatusLabel(t, result.voucher.status)}
                ok={result.voucher.status === 'ISSUED'}
              />
            </View>
            <Text style={styles.meta}>
              {t('scan.customerPrefix', { name: result.voucher.customerName })}
            </Text>
            <Text style={styles.meta}>
              {result.voucher.code}
              {formatDate(result.voucher.expiresAt)
                ? ` · ${t('scan.expires', {
                    date: formatDate(result.voucher.expiresAt) ?? '',
                  })}`
                : ''}
            </Text>
            {result.voucher.status === 'ISSUED' ? (
              <TouchableOpacity
                style={[styles.primaryBtn, styles.fullBtn]}
                disabled={busyId === `voucher:${result.voucher.code}`}
                onPress={() =>
                  handleRedeemVoucher(
                    result.voucher.code,
                    result.voucher.rewardName,
                  )
                }
              >
                <Text style={styles.primaryBtnText}>
                  {busyId === `voucher:${result.voucher.code}`
                    ? t('scan.redeeming')
                    : t('scan.redeemVoucher')}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {customer ? (
          <>
            <View style={styles.customerCard}>
              <View style={styles.customerRow}>
                <View style={styles.flex1}>
                  <Text style={styles.customerName}>
                    {customer.customer.name}
                  </Text>
                  <Text style={styles.meta}>
                    {t('scan.memberCodeMeta', {
                      phone: customer.customer.phone,
                      code: customer.customer.memberCode,
                    })}
                  </Text>
                </View>
                {customer.raunPoints ? (
                  <View style={styles.raunBadge}>
                    <Coins size={13} color={colors.primary} />
                    <Text style={styles.raunText}>
                      {customer.raunPoints.balance} RP
                    </Text>
                  </View>
                ) : null}
              </View>
              <TouchableOpacity
                style={styles.nextBtn}
                onPress={resetForNextCustomer}
              >
                <Text style={styles.nextBtnText}>{t('scan.nextCustomer')}</Text>
              </TouchableOpacity>
            </View>

            {customer.vouchers.length > 0 ? (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Ticket size={17} color={colors.secondary} />
                  <Text style={styles.cardTitle}>
                    {t('scan.availableVouchers')}
                  </Text>
                </View>
                {customer.vouchers.map(v => (
                  <View key={v.id} style={styles.rewardRow}>
                    <View style={styles.flex1}>
                      <Text style={styles.rewardName}>{v.rewardName}</Text>
                      <Text style={styles.meta}>
                        {v.code}
                        {formatDate(v.expiresAt)
                          ? ` · ${t('scan.expires', {
                              date: formatDate(v.expiresAt) ?? '',
                            })}`
                          : ''}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.smallActionBtn}
                      disabled={busyId === `voucher:${v.code}`}
                      onPress={() => handleRedeemVoucher(v.code, v.rewardName)}
                    >
                      <Text style={styles.smallActionText}>
                        {busyId === `voucher:${v.code}`
                          ? '...'
                          : t('scan.redeem')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : null}

            {customer.memberships.map(m => (
              <MembershipCard
                key={m.id}
                m={m}
                t={t}
                busyId={busyId}
                preselectRewardId={customer.preselectRewardId}
                raunPartner={Boolean(customer.raunPoints)}
                onAward={(purchaseCents, quantity) =>
                  runAction(
                    `award:${m.id}`,
                    () =>
                      awardLoyaltyPurchase({
                        membershipId: m.id,
                        customerId,
                        purchaseCents,
                        quantity,
                      }),
                    t('scan.awarded'),
                  )
                }
                onCashback={amountCents =>
                  runAction(
                    `cashback:${m.id}`,
                    () =>
                      applyLoyaltyCashback({
                        membershipId: m.id,
                        amountCents,
                        customerId,
                      }),
                    t('scan.awarded'),
                  )
                }
                onRedeem={(rewardId, rewardName) =>
                  confirm(
                    t('scan.confirmRedeemTitle'),
                    t('scan.confirmRedeemMsg', {
                      name: rewardName,
                      customer: customer.customer.name,
                    }),
                    () =>
                      runAction(
                        `redeem:${rewardId}`,
                        () =>
                          redeemLoyaltyReward({
                            membershipId: m.id,
                            rewardId,
                            customerId,
                          }),
                        t('scan.redeemedReward'),
                      ),
                  )
                }
              />
            ))}

            {customer.joinable.length > 0 ? (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <UserPlus size={17} color={colors.primary} />
                  <Text style={styles.cardTitle}>{t('scan.joinTitle')}</Text>
                </View>
                <Text style={styles.meta}>{t('scan.joinHint')}</Text>
                {customer.joinable.map(p => (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.primaryBtn, styles.fullBtn]}
                    disabled={busyId === `join:${p.id}`}
                    onPress={() =>
                      runAction(
                        `join:${p.id}`,
                        () =>
                          enrollLoyaltyCustomer({
                            customerId: customer.customer.id,
                            programId: p.id,
                          }),
                        t('scan.joined'),
                      )
                    }
                  >
                    {busyId === `join:${p.id}` ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.primaryBtnText}>
                        {t('scan.joinBtn', { name: p.name })}
                      </Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {customer.memberships.length === 0 &&
            customer.joinable.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.meta}>{t('scan.noPrograms')}</Text>
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      <QrScannerModal
        visible={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onScanned={handleScanned}
      />
    </View>
  );
}

function StatusPill({ text, ok }: { text: string; ok: boolean }) {
  return (
    <View style={[styles.pill, !ok && styles.pillWarn]}>
      <Text style={[styles.pillText, !ok && { color: colors.error }]}>
        {text}
      </Text>
    </View>
  );
}

function MembershipCard({
  m,
  t,
  busyId,
  preselectRewardId,
  raunPartner,
  onAward,
  onCashback,
  onRedeem,
}: {
  m: Membership;
  t: TFn;
  busyId: string | null;
  preselectRewardId: string | null;
  raunPartner: boolean;
  onAward: (
    purchaseCents: number | null,
    quantity: number | null,
  ) => Promise<boolean>;
  onCashback: (amountCents: number) => Promise<boolean>;
  onRedeem: (rewardId: string, rewardName: string) => void;
}) {
  const [amount, setAmount] = useState('');
  const [qty, setQty] = useState(1);
  const [cashback, setCashback] = useState('');
  const showToast = useToast(s => s.showToast);

  const type = m.programType;
  const isStamp = STAMP_TYPES.includes(type);
  const active = m.status === 'ACTIVE';
  const minCents = m.minSpendCents ?? 0;
  const showAmount = m.needsAmount || minCents > 0 || raunPartner;
  const pct = Math.round(Math.max(0, Math.min(1, m.progress.ratio || 0)) * 100);
  const remaining = m.progress.remaining;
  const awarding = busyId === `award:${m.id}`;

  const unit =
    type === 'STAMP'
      ? t(qty === 1 ? 'scan.unitStamp' : 'scan.unitStamps')
      : m.itemLabel || t('scan.unitItems');
  const giveLabel =
    type === 'VISIT'
      ? t('scan.recordVisit')
      : isStamp
      ? t('scan.giveStamps', { qty, unit })
      : type === 'SPEND'
      ? t('scan.recordSpend')
      : type === 'CASHBACK'
      ? t('scan.addCashback')
      : t('scan.givePoints');

  const handleGive = async () => {
    const cents = amount.trim() ? toCents(amount) : null;
    // A typed amount must be valid; an empty one is only fine when the program does not need it.
    if (amount.trim() ? !cents : m.needsAmount || minCents > 0) {
      showToast(t('scan.enterAmount'), 'error');
      return;
    }
    if (minCents > 0 && (cents ?? 0) < minCents) {
      showToast(t('scan.belowMin', { min: money(minCents) }), 'error');
      return;
    }
    const ok = await onAward(cents, isStamp ? qty : null);
    if (ok) {
      setAmount('');
      setQty(1);
    }
  };

  const handleCashback = async () => {
    const cents = toCents(cashback);
    if (!cents) {
      showToast(t('scan.cashbackInvalid'), 'error');
      return;
    }
    if (await onCashback(cents)) setCashback('');
  };

  // Rewards the customer can take right now go first.
  const rewards = [...m.rewards].sort(
    (a, b) => Number(b.eligible) - Number(a.eligible),
  );

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Award size={18} color={colors.primary} />
        <View style={styles.flex1}>
          <Text style={styles.cardTitle}>{m.programName}</Text>
          <Text style={styles.meta}>
            {programTypeLabel(t, type)}
            {m.tierName ? ` · ${m.tierName}` : ''}
          </Text>
        </View>
        {!active ? <StatusPill text={t('scan.notActive')} ok={false} /> : null}
      </View>

      <View>
        <View style={styles.progressRow}>
          <Text style={styles.progressText}>{progressText(m)}</Text>
          {remaining ? (
            <Text style={styles.meta}>
              {t('scan.toGo', {
                val:
                  m.progress.unit === 'spend'
                    ? `B$ ${money(remaining)}`
                    : remaining,
              })}
            </Text>
          ) : null}
        </View>
        {m.progress.target ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${pct}%` }]} />
          </View>
        ) : null}
      </View>

      {active ? (
        <View style={styles.awardBox}>
          <Text style={styles.subLabel}>{t('scan.giveTitle')}</Text>
          {showAmount ? (
            <View>
              <Text style={styles.fieldHint}>
                {minCents > 0
                  ? t('scan.billMin', { min: money(minCents) })
                  : m.needsAmount
                  ? t('scan.billAmount')
                  : t('scan.billOptional')}
              </Text>
              <View style={styles.moneyInput}>
                <Text style={styles.moneyPrefix}>B$</Text>
                <TextInput
                  style={styles.moneyField}
                  placeholder="0.00"
                  placeholderTextColor={colors.placeholder}
                  keyboardType="decimal-pad"
                  value={amount}
                  onChangeText={setAmount}
                />
              </View>
            </View>
          ) : null}
          {isStamp ? (
            <View style={styles.stepperRow}>
              <Text style={styles.fieldHint}>{t('scan.howMany')}</Text>
              <View style={styles.stepper}>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => setQty(q => Math.max(1, q - 1))}
                  accessibilityLabel="-"
                >
                  <Minus size={16} color={colors.text} />
                </TouchableOpacity>
                <Text style={styles.stepValue}>{qty}</Text>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => setQty(q => Math.min(MAX_QTY, q + 1))}
                  accessibilityLabel="+"
                >
                  <Plus size={16} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
          <TouchableOpacity
            style={[styles.awardBtn, awarding && styles.btnDisabled]}
            disabled={awarding}
            onPress={handleGive}
          >
            {awarding ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.awardBtnText}>{giveLabel}</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : null}

      {type === 'CASHBACK' && active && m.cashbackBalanceCents > 0 ? (
        <View style={styles.awardBox}>
          <View style={styles.rewardsTitleRow}>
            <Wallet size={14} color={colors.textMuted} />
            <Text style={styles.subLabel}>{t('scan.cashbackTitle')}</Text>
          </View>
          <Text style={styles.fieldHint}>
            {t('scan.cashbackAvailable', {
              amount: money(m.cashbackBalanceCents),
            })}
          </Text>
          <View style={styles.awardInputs}>
            <View style={[styles.moneyInput, styles.flex1]}>
              <Text style={styles.moneyPrefix}>B$</Text>
              <TextInput
                style={styles.moneyField}
                placeholder={money(m.cashbackBalanceCents)}
                placeholderTextColor={colors.placeholder}
                keyboardType="decimal-pad"
                value={cashback}
                onChangeText={setCashback}
              />
            </View>
            <TouchableOpacity
              style={styles.outlineBtn}
              disabled={busyId === `cashback:${m.id}`}
              onPress={handleCashback}
            >
              <Text style={styles.outlineBtnText}>
                {busyId === `cashback:${m.id}`
                  ? '...'
                  : t('scan.applyCashback')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {rewards.length > 0 ? (
        <View style={styles.rewardsBlock}>
          <View style={styles.rewardsTitleRow}>
            <Gift size={14} color={colors.textMuted} />
            <Text style={styles.subLabel}>{t('scan.rewards')}</Text>
          </View>
          {rewards.map(r => {
            const picked = r.id === preselectRewardId;
            return (
              <View
                key={r.id}
                style={[styles.rewardRow, picked && styles.rewardPicked]}
              >
                <View style={styles.flex1}>
                  <View style={styles.rewardNameRow}>
                    <Text style={styles.rewardName}>{r.name}</Text>
                    {r.eligible ? (
                      <StatusPill text={t('scan.ready')} ok />
                    ) : null}
                  </View>
                  <Text style={styles.meta}>
                    {picked ? `${t('scan.customerPicked')} · ` : ''}
                    {r.eligible ? r.cost : r.reason || r.cost}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.smallActionBtn,
                    !r.eligible && styles.smallActionDisabled,
                  ]}
                  disabled={!r.eligible || busyId === `redeem:${r.id}`}
                  onPress={() => onRedeem(r.id, r.name)}
                >
                  <CheckCircle2
                    size={13}
                    color={r.eligible ? '#FFFFFF' : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.smallActionText,
                      !r.eligible && { color: colors.textMuted },
                    ]}
                  >
                    {busyId === `redeem:${r.id}` ? '...' : t('scan.redeem')}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      ) : null}

      {m.recent.length > 0 ? (
        <View style={styles.rewardsBlock}>
          <Text style={styles.subLabel}>{t('scan.recentActivity')}</Text>
          {m.recent.slice(0, 3).map(tx => (
            <Text
              key={tx.id}
              style={[styles.meta, tx.reversed && styles.struck]}
              numberOfLines={1}
            >
              {tx.summary}
              {formatDate(tx.createdAt) ? ` · ${formatDate(tx.createdAt)}` : ''}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceMuted },
  flex1: { flex: 1 },
  headerBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  body: { padding: 14, paddingBottom: 110, gap: 12 },
  lookupCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  branchCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  branchRow: { gap: 8 },
  branchChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  branchChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  branchChipText: { fontSize: 12, fontWeight: '700', color: colors.text },
  branchChipTextActive: { color: '#FFFFFF' },
  tipsCard: {
    backgroundColor: colors.infoSoft,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  tip: { fontSize: 12, color: colors.text, lineHeight: 18 },
  label: { fontSize: 13, fontWeight: '800', color: colors.text },
  subLabel: { fontSize: 12, fontWeight: '800', color: colors.text },
  fieldHint: { fontSize: 11, color: colors.textMuted, marginBottom: 4 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderDark,
    paddingHorizontal: 12,
    backgroundColor: colors.surfaceMuted,
  },
  input: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '700' },
  btnRow: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  fullBtn: { flex: 0, marginTop: 4 },
  btnDisabled: { opacity: 0.5 },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  outlineBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.surface,
  },
  outlineBtnText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  errorCard: {
    backgroundColor: colors.errorSoft,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: { color: colors.error, fontSize: 13, fontWeight: '600' },
  customerCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  customerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  customerName: { fontSize: 17, fontWeight: '800', color: colors.text },
  nextBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  nextBtnText: { fontSize: 12, fontWeight: '700', color: colors.primary },
  raunBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.secondaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  raunText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: colors.text, flex: 1 },
  meta: { fontSize: 12, color: colors.textMuted },
  struck: { textDecorationLine: 'line-through' },
  pill: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillWarn: { backgroundColor: colors.errorSoft },
  pillText: { fontSize: 11, fontWeight: '800', color: colors.success },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressText: { fontSize: 14, fontWeight: '800', color: colors.text },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.divider,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.success,
  },
  awardBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  awardInputs: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  moneyInput: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderDark,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    gap: 6,
  },
  moneyPrefix: { fontSize: 14, fontWeight: '700', color: colors.textMuted },
  moneyField: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.text },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderDark,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  stepBtn: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    minWidth: 32,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  awardBtn: {
    height: 48,
    borderRadius: 10,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  awardBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  rewardsBlock: { gap: 8, paddingTop: 4 },
  rewardsTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  rewardPicked: {
    backgroundColor: colors.warningSoft,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  rewardNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rewardName: { fontSize: 13, fontWeight: '700', color: colors.text },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  smallActionDisabled: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  smallActionText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
