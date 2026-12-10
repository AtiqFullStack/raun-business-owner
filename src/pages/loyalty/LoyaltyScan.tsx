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
  Search,
  Ticket,
} from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import CommonHeader from '../../components/CommonHeader';
import {
  awardLoyaltyPurchase,
  extractLoyaltyError,
  isLoyaltyUnauthorized,
  lookupLoyaltyScan,
  redeemLoyaltyReward,
  redeemLoyaltyVoucher,
  type ScanLookupResponse,
} from '../../services/loyaltyService';
import { useLoyaltyAuth } from '../../store/useLoyaltyAuth';
import { useToast } from '../../store/useToast';
import { colors } from '../../styles/theme';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT } from '../../i18n';

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyScan'>;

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
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [qtys, setQtys] = useState<Record<string, string>>({});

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

  useEffect(() => {
    if (initialCode) {
      runLookup(initialCode);
    }
  }, [initialCode, runLookup]);

  const handleAward = async (membershipId: string, needsAmount: boolean) => {
    setBusyId(`award:${membershipId}`);
    try {
      const bnd = parseFloat(amounts[membershipId] || '0');
      const qty = parseInt(qtys[membershipId] || '1', 10) || 1;
      if (needsAmount && (!Number.isFinite(bnd) || bnd <= 0)) {
        showToast(t('scan.enterAmount'), 'error');
        return;
      }
      const res = await awardLoyaltyPurchase({
        membershipId,
        purchaseCents:
          Number.isFinite(bnd) && bnd > 0 ? Math.round(bnd * 100) : null,
        quantity: qty,
      });
      const extra =
        res.raunPoints && res.raunPoints > 0
          ? ` (+${res.raunPoints} Raun Points)`
          : '';
      showToast(`${res.summary || t('scan.awarded')}${extra}`, 'success');
      setAmounts(prev => ({ ...prev, [membershipId]: '' }));
      await runLookup(code);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleRedeemReward = async (membershipId: string, rewardId: string) => {
    setBusyId(`redeem:${rewardId}`);
    try {
      const res = await redeemLoyaltyReward({ membershipId, rewardId });
      showToast(res.summary || t('scan.redeemedReward'), 'success');
      await runLookup(code);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleRedeemVoucher = async (voucherCode: string) => {
    setBusyId(`voucher:${voucherCode}`);
    try {
      const res = await redeemLoyaltyVoucher(voucherCode);
      showToast(
        res.summary ||
          t('scan.redeemedVoucher', {
            name: res.rewardName ?? t('scan.voucherDefault'),
          }),
        'success',
      );
      await runLookup(code);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyId(null);
    }
  };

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
            onPress={() =>
              navigation.navigate('LoyaltyWebPortal', {
                path: '/merchant/scan',
                title: t('scan.cameraTitle'),
              })
            }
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
          <Text style={styles.label}>{t('scan.codeLabel')}</Text>
          <View style={styles.inputRow}>
            <Search size={16} color={colors.textMuted} />
            <TextInput
              style={styles.input}
              placeholder={t('scan.codePh')}
              placeholderTextColor={colors.placeholder}
              value={code}
              onChangeText={setCode}
              autoCapitalize="characters"
              returnKeyType="search"
              onSubmitEditing={() => runLookup(code)}
            />
          </View>
          <View style={styles.btnRow}>
            <TouchableOpacity
              style={styles.primaryBtn}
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
              onPress={() =>
                navigation.navigate('LoyaltyWebPortal', {
                  path: '/merchant/scan',
                  title: t('scan.cameraTitle'),
                })
              }
            >
              <Camera size={16} color={colors.primary} />
              <Text style={styles.outlineBtnText}>{t('scan.cameraBtn')}</Text>
            </TouchableOpacity>
          </View>
        </View>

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
            </View>
            <Text style={styles.meta}>
              {t('scan.customerPrefix', { name: result.voucher.customerName })}
            </Text>
            <Text style={styles.meta}>
              {t('scan.codeStatus', {
                code: result.voucher.code,
                status: result.voucher.status,
              })}
            </Text>
            {result.voucher.status === 'ISSUED' ? (
              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 12 }]}
                disabled={busyId === `voucher:${result.voucher.code}`}
                onPress={() => handleRedeemVoucher(result.voucher.code)}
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

        {result?.kind === 'customer' ? (
          <>
            <View style={styles.customerCard}>
              <View style={styles.customerRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.customerName}>
                    {result.customer.name}
                  </Text>
                  <Text style={styles.meta}>
                    {t('scan.memberCodeMeta', {
                      phone: result.customer.phone,
                      code: result.customer.memberCode,
                    })}
                  </Text>
                </View>
                {result.raunPoints ? (
                  <View style={styles.raunBadge}>
                    <Coins size={13} color={colors.primary} />
                    <Text style={styles.raunText}>
                      {result.raunPoints.balance} RP
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {result.vouchers.length > 0 ? (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Ticket size={17} color={colors.secondary} />
                  <Text style={styles.cardTitle}>
                    {t('scan.availableVouchers')}
                  </Text>
                </View>
                {result.vouchers.map(v => (
                  <View key={v.id} style={styles.rewardRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rewardName}>{v.rewardName}</Text>
                      <Text style={styles.meta}>
                        {v.code} · {v.reason}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.smallActionBtn}
                      disabled={busyId === `voucher:${v.code}`}
                      onPress={() => handleRedeemVoucher(v.code)}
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

            {result.memberships.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.meta}>{t('scan.notJoined')}</Text>
              </View>
            ) : (
              result.memberships.map(m => (
                <View key={m.id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <Award size={18} color={colors.primary} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{m.programName}</Text>
                      <Text style={styles.meta}>
                        {m.programType}
                        {m.tierName ? ` · ${m.tierName}` : ''}
                      </Text>
                    </View>
                    <View style={styles.progressPill}>
                      <Text style={styles.progressText}>
                        {m.progress.label}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.awardBox}>
                    <Text style={styles.subLabel}>
                      {m.needsAmount
                        ? t('scan.awardPurchaseBnd')
                        : t('scan.awardPurchaseStamps')}
                    </Text>
                    <View style={styles.awardInputs}>
                      <TextInput
                        style={[styles.smallInput, { flex: 1 }]}
                        placeholder={t('scan.amountPh')}
                        placeholderTextColor={colors.placeholder}
                        keyboardType="decimal-pad"
                        value={amounts[m.id] ?? ''}
                        onChangeText={val =>
                          setAmounts(p => ({ ...p, [m.id]: val }))
                        }
                      />
                      {!m.needsAmount ? (
                        <TextInput
                          style={[styles.smallInput, { width: 70 }]}
                          placeholder={t('scan.qtyPh')}
                          placeholderTextColor={colors.placeholder}
                          keyboardType="number-pad"
                          value={qtys[m.id] ?? '1'}
                          onChangeText={val =>
                            setQtys(p => ({ ...p, [m.id]: val }))
                          }
                        />
                      ) : null}
                      <TouchableOpacity
                        style={styles.awardBtn}
                        disabled={busyId === `award:${m.id}`}
                        onPress={() => handleAward(m.id, m.needsAmount)}
                      >
                        <Text style={styles.awardBtnText}>
                          {busyId === `award:${m.id}` ? '...' : t('scan.award')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {m.rewards.length > 0 ? (
                    <View style={styles.rewardsBlock}>
                      <View style={styles.rewardsTitleRow}>
                        <Gift size={14} color={colors.textMuted} />
                        <Text style={styles.subLabel}>{t('scan.rewards')}</Text>
                      </View>
                      {m.rewards.map(r => (
                        <View key={r.id} style={styles.rewardRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rewardName}>{r.name}</Text>
                            <Text style={styles.meta}>
                              {r.cost}
                              {!r.eligible && r.reason ? ` · ${r.reason}` : ''}
                            </Text>
                          </View>
                          <TouchableOpacity
                            style={[
                              styles.smallActionBtn,
                              !r.eligible && styles.smallActionDisabled,
                            ]}
                            disabled={
                              !r.eligible || busyId === `redeem:${r.id}`
                            }
                            onPress={() => handleRedeemReward(m.id, r.id)}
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
                              {busyId === `redeem:${r.id}`
                                ? '...'
                                : t('scan.redeem')}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ))
            )}
          </>
        ) : null}
      </ScrollView>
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
  body: { padding: 14, paddingBottom: 110, gap: 12 },
  lookupCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  label: { fontSize: 12, fontWeight: '700', color: colors.text },
  subLabel: { fontSize: 12, fontWeight: '700', color: colors.text },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderDark,
    paddingHorizontal: 12,
    backgroundColor: colors.surfaceMuted,
  },
  input: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '600' },
  btnRow: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  outlineBtn: {
    height: 42,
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
  },
  customerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  customerName: { fontSize: 16, fontWeight: '800', color: colors.text },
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
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.text, flex: 1 },
  meta: { fontSize: 12, color: colors.textMuted },
  progressPill: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  progressText: { fontSize: 11, fontWeight: '700', color: colors.success },
  awardBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  awardInputs: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  smallInput: {
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 10,
    fontSize: 13,
    color: colors.text,
  },
  awardBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  awardBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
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
  rewardName: { fontSize: 13, fontWeight: '700', color: colors.text },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  smallActionDisabled: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  smallActionText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
