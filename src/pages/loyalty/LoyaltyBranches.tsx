import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  Building2,
  MapPin,
  Pencil,
  Plus,
  Power,
  ReceiptText,
} from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Card,
  Empty,
  Field,
  HeaderButton,
  LoyaltyPage,
  PageState,
  Pill,
  useBackTo,
} from '../../components/loyalty/ui';
import { colors } from '../../styles/theme';
import AddressField from '../../components/loyalty/AddressField';
import { useLoyaltyAction, useLoyaltyData } from '../../hooks/useLoyaltyData';
import {
  fetchBranches,
  sendBranch,
  type Branches,
} from '../../services/loyaltyManageService';
import type { FormFields } from '../../services/loyaltyService';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT } from '../../i18n';
import { confirmThen } from '../../store/useConfirm';

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyBranches'>;

const NEW_BRANCH: FormFields = {
  name: '',
  address: '',
  district: '',
  phone: '',
};

export default function LoyaltyBranches({ navigation }: Props) {
  const { t } = useT();
  const q = useLoyaltyData(fetchBranches);
  const { busy, run } = useLoyaltyAction();
  const [form, setForm] = useState<{ id?: string; fields: FormFields } | null>(
    null,
  );
  const [errors, setErrors] = useState<FormFields>({});
  const close = () => setForm(null);
  useBackTo(Boolean(form), close);

  const open = (b?: Branches['items'][number]) => {
    setErrors({});
    setForm(b ? { id: b.id, fields: b.fields } : { fields: NEW_BRANCH });
  };
  const set = (patch: FormFields) => {
    setForm(old => old && { ...old, fields: { ...old.fields, ...patch } });
    setErrors(old => ({
      ...old,
      ...Object.fromEntries(Object.keys(patch).map(k => [k, ''])),
    }));
  };
  const save = async () => {
    if (!form) return;
    setErrors({});
    const r = await run(
      () =>
        sendBranch({ action: 'save', branchId: form.id, fields: form.fields }),
      setErrors,
    );
    if (!r) return;
    q.setData(r);
    close();
  };
  const toggle = async (branchId: string) => {
    const r = await run(() => sendBranch({ action: 'toggle', branchId }));
    if (r) q.setData(r);
  };
  const confirmClose = (b: Branches['items'][number]) =>
    confirmThen(
      {
        title: t('lm.br.close'),
        message: t('lm.br.closeAsk', { name: b.fields.name }),
        confirmLabel: t('lm.br.close'),
        tone: 'danger',
      },
      () => toggle(b.id),
    );

  if (form && q.data)
    return (
      <LoyaltyPage
        form
        title={t(form.id ? 'lm.br.edit' : 'lm.br.add')}
        onBack={close}
      >
        <Card>
          <Field
            label={t('lm.br.name')}
            value={form.fields.name}
            error={errors.name}
            maxLength={80}
            onChange={v => set({ name: v })}
          />
          <AddressField fields={form.fields} errors={errors} onChange={set} />
          <Field
            label={t('lm.phone')}
            value={form.fields.phone}
            error={errors.phone}
            maxLength={30}
            keyboardType="phone-pad"
            onChange={v => set({ phone: v })}
          />
        </Card>
        <Button busy={busy} label={t('common.save')} onPress={save} />
      </LoyaltyPage>
    );

  return (
    <LoyaltyPage
      title={t('web.path.branches')}
      onBack={navigation.goBack}
      refreshing={q.refreshing}
      onRefresh={q.refresh}
      right={
        q.data ? (
          <HeaderButton
            label={t('lm.br.add')}
            icon={Plus}
            onPress={() => open()}
          />
        ) : undefined
      }
    >
      {!q.data ? (
        <PageState error={q.error} onRetry={q.refresh} />
      ) : q.data.items.length === 0 ? (
        <Empty
          icon={Building2}
          title={t('lm.br.none')}
          text={t('lm.br.noneText')}
          action={<Button label={t('lm.br.add')} onPress={() => open()} />}
        />
      ) : (
        q.data.items.map(b => (
          <BranchCard
            key={b.id}
            branch={b}
            busy={busy}
            onHistory={() =>
              navigation.navigate('LoyaltyTransactions', { branchId: b.id })
            }
            onEdit={() => open(b)}
            onToggle={() => (b.active ? confirmClose(b) : toggle(b.id))}
          />
        ))
      )}
    </LoyaltyPage>
  );
}

type Branch = Branches['items'][number];

/** Google adds a plus code (e.g. "WW2G+XP7, ") in front of some addresses; it means nothing to people. */
const PLUS_CODE =
  /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3},?\s*/i;

function branchAddress({ address, district }: Branch['fields']) {
  const street = (address ?? '').replace(PLUS_CODE, '').trim();
  const inStreet =
    district && street.toLowerCase().includes(district.toLowerCase());
  return [street, inStreet ? '' : district].filter(Boolean).join(', ');
}

function BranchCard({
  branch: b,
  busy,
  onHistory,
  onEdit,
  onToggle,
}: {
  branch: Branch;
  busy: boolean;
  onHistory: () => void;
  onEdit: () => void;
  onToggle: () => void;
}) {
  const { t } = useT();
  const address = branchAddress(b.fields);
  const stats = [
    { label: t('lm.br.statStaff'), value: b.staff },
    { label: t('lm.br.statScans'), value: b.earned30 },
    { label: t('lm.br.statUsed'), value: b.redeemed30 },
  ];
  const actions = [
    {
      label: t('lm.br.transactions'),
      icon: ReceiptText,
      onPress: onHistory,
      tint: colors.primary,
    },
    {
      label: t('lm.edit'),
      icon: Pencil,
      onPress: onEdit,
      tint: colors.primary,
    },
    b.active
      ? {
          label: t('lm.br.close'),
          icon: Power,
          onPress: onToggle,
          tint: colors.error,
        }
      : {
          label: t('lm.br.reopen'),
          icon: Power,
          onPress: onToggle,
          tint: colors.success,
        },
  ];
  return (
    <Card style={styles.card}>
      <View style={[styles.body, !b.active && styles.closed]}>
        <View style={styles.head}>
          <View style={styles.icon}>
            <Building2 size={18} color={colors.primary} />
          </View>
          <Text style={styles.name} numberOfLines={1}>
            {b.fields.name}
          </Text>
          <Pill
            tone={b.active ? 'good' : 'quiet'}
            label={t(b.active ? 'lm.br.open' : 'lm.br.closed')}
          />
        </View>
        <View style={styles.addressRow}>
          <MapPin size={14} color="#5C6B68" />
          <Text style={styles.address} numberOfLines={2}>
            {address || t('lm.br.noAddress')}
          </Text>
        </View>
        <View style={styles.stats}>
          {stats.map(s => (
            <View key={s.label} style={styles.stat}>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                {s.label}
              </Text>
            </View>
          ))}
        </View>
        <Text style={styles.period}>{t('lm.br.last30')}</Text>
      </View>
      <View style={styles.actions}>
        {actions.map(({ label, icon: Icon, onPress, tint }, i) => (
          <TouchableOpacity
            key={label}
            style={[styles.action, i > 0 && styles.actionDivider]}
            onPress={onPress}
            disabled={busy}
            accessibilityRole="button"
          >
            <Icon size={15} color={tint} />
            <Text
              style={[styles.actionText, { color: tint }]}
              numberOfLines={1}
            >
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 0, gap: 0, overflow: 'hidden' },
  body: { padding: 14, gap: 8 },
  closed: { opacity: 0.6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.text },
  addressRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  address: { flex: 1, fontSize: 13, lineHeight: 18, color: '#5C6B68' },
  stats: { flexDirection: 'row', gap: 8, marginTop: 2 },
  stat: {
    flex: 1,
    backgroundColor: '#F4F7F6',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  statValue: { fontSize: 18, fontWeight: '800', color: colors.text },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#5C6B68',
    marginTop: 1,
  },
  period: { fontSize: 11, color: '#7A8986', textAlign: 'right' },
  actions: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  actionDivider: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.border,
  },
  actionText: { fontSize: 13, fontWeight: '700' },
});
