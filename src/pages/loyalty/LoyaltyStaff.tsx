import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Building2, ChevronRight, Plus } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Card,
  Field,
  HeaderButton,
  LoyaltyPage,
  PageState,
  Pill,
  SelectField,
  TextLink,
  useBackTo,
} from '../../components/loyalty/ui';
import { useLoyaltyAction, useLoyaltyData } from '../../hooks/useLoyaltyData';
import {
  fetchTeam,
  sendTeam,
  type StaffMember,
  type TeamAction,
} from '../../services/loyaltyManageService';
import type { FormFields } from '../../services/loyaltyService';
import { colors } from '../../styles/theme';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT, type TranslationKey } from '../../i18n';
import { confirmThen } from '../../store/useConfirm';

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyStaff'>;

const ROLES = [
  'SCANNER',
  'LOYALTY_MANAGER',
  'CAMPAIGN_MANAGER',
  'ANALYTICS',
  'FULL_ACCESS',
];
const NEW_MEMBER: FormFields = { name: '', phone: '', role: 'SCANNER' };

export default function LoyaltyStaff({ navigation }: Props) {
  const { t } = useT();
  const q = useLoyaltyData(fetchTeam);
  const { busy, run } = useLoyaltyAction();
  const [form, setForm] = useState<FormFields | null>(null);
  const [errors, setErrors] = useState<FormFields>({});
  const close = () => setForm(null);
  useBackTo(Boolean(form), close);
  const team = q.data;

  const roleOptions = ROLES.filter(
    r => r !== 'FULL_ACCESS' || team?.canGrantFullAccess,
  ).map(r => ({
    value: r,
    label: t(`lm.role.${r}` as TranslationKey),
    description: t(`lm.role.can.${r}` as TranslationKey),
  }));
  const send = async (input: TeamAction) => {
    const r = await run(() => sendTeam(input), setErrors);
    if (r) q.setData(r);
    return r;
  };
  const add = async () => {
    setErrors({});
    if (form && (await send({ action: 'add', fields: form }))) close();
  };
  const remove = (s: StaffMember) =>
    confirmThen(
      {
        title: t('lm.staff.remove'),
        message: t('lm.staff.removeAsk', { name: s.name ?? s.phone }),
        confirmLabel: t('lm.staff.remove'),
        tone: 'danger',
      },
      () => send({ action: 'remove', staffId: s.id }),
    );

  if (form && team)
    return (
      <LoyaltyPage form title={t('lm.staff.add')} onBack={close}>
        <Card note={t('lm.staff.addText')} title={t('lm.staff.who')}>
          <Field
            label={t('lm.staff.name')}
            value={form.name}
            error={errors.name}
            maxLength={80}
            onChange={name => setForm({ ...form, name })}
          />
          <Field
            label={t('lm.staff.phone')}
            hint={t('lm.staff.phoneHint')}
            value={form.phone}
            error={errors.phone}
            keyboardType="phone-pad"
            onChange={phone => {
              setForm({ ...form, phone });
              setErrors({});
            }}
          />
          <SelectField
            label={t('lm.staff.role')}
            hint={t(`lm.role.can.${form.role}` as TranslationKey)}
            value={form.role}
            error={errors.role}
            options={roleOptions}
            onChange={role => setForm({ ...form, role })}
          />
        </Card>
        <Button busy={busy} label={t('lm.staff.add')} onPress={add} />
      </LoyaltyPage>
    );

  return (
    <LoyaltyPage
      title={t('web.path.staff')}
      onBack={navigation.goBack}
      refreshing={q.refreshing}
      onRefresh={q.refresh}
      right={
        team ? (
          <HeaderButton
            label={t('lm.staff.add')}
            icon={Plus}
            onPress={() => {
              setErrors({});
              setForm(NEW_MEMBER);
            }}
          />
        ) : undefined
      }
    >
      {!team ? (
        <PageState error={q.error} onRetry={q.refresh} />
      ) : (
        <>
          {team.items.map(s => (
            <StaffCard
              key={s.id}
              member={s}
              busy={busy}
              roleOptions={roleOptions}
              branches={team.branches}
              onRemove={() => remove(s)}
              onRole={role =>
                role !== s.role && send({ action: 'role', staffId: s.id, role })
              }
              onBranch={branchId =>
                branchId !== (s.branchId ?? '') &&
                send({ action: 'branch', staffId: s.id, branchId })
              }
            />
          ))}
          {team.branches.length ? (
            <TouchableOpacity
              style={styles.branchLink}
              onPress={() => navigation.navigate('LoyaltyBranches')}
              accessibilityRole="button"
            >
              <Building2 size={18} color={colors.primary} />
              <Text style={styles.branchLinkText}>
                {t('lm.staff.manageBranches', { n: team.branches.length })}
              </Text>
              <ChevronRight size={18} color={colors.primary} />
            </TouchableOpacity>
          ) : (
            <Card
              title={t('web.path.branches')}
              note={t('lm.staff.branchesText')}
              right={<Building2 size={20} color="#5C6B68" />}
            >
              <Button
                kind="outline"
                label={t('lm.staff.openBranches')}
                onPress={() => navigation.navigate('LoyaltyBranches')}
              />
            </Card>
          )}
        </>
      )}
    </LoyaltyPage>
  );
}

type Option = { value: string; label: string; description?: string };

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]!.toUpperCase())
    .join('') || '?';

function StaffCard({
  member: s,
  busy,
  roleOptions,
  branches,
  onRemove,
  onRole,
  onBranch,
}: {
  member: StaffMember;
  busy: boolean;
  roleOptions: Option[];
  branches: Array<{ id: string; name: string }>;
  onRemove: () => void;
  onRole: (role: string) => void;
  onBranch: (branchId: string) => void;
}) {
  const { t } = useT();
  const roleLabel = t(`lm.role.${s.role}` as TranslationKey);
  const owner = s.role === 'OWNER';
  // A role the current user may not grant (e.g. full access) still shows as chosen.
  const options = roleOptions.some(r => r.value === s.role)
    ? roleOptions
    : [{ value: s.role, label: roleLabel }, ...roleOptions];
  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={[styles.avatar, owner && styles.avatarOwner]}>
          <Text style={[styles.avatarText, owner && styles.avatarTextOwner]}>
            {initials(s.name ?? '')}
          </Text>
        </View>
        <View style={styles.who}>
          <Text style={styles.name} numberOfLines={1}>
            {s.name ?? s.phone}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {s.name ? `${s.phone} · ` : ''}
            {t('lm.staff.scans30', { n: s.scans30 })}
          </Text>
        </View>
        {s.editable ? (
          <TextLink
            danger
            disabled={busy}
            label={t('lm.staff.remove')}
            onPress={onRemove}
          />
        ) : (
          <Pill tone="info" label={roleLabel} />
        )}
      </View>
      {s.editable || branches.length ? (
        <View style={styles.selects}>
          {s.editable ? (
            <View style={styles.select}>
              <SelectField
                compact
                label={t('lm.staff.role')}
                value={s.role}
                options={options}
                onChange={onRole}
              />
            </View>
          ) : null}
          {branches.length ? (
            <View style={styles.select}>
              <SelectField
                compact
                label={t('lm.staff.branch')}
                value={s.branchId ?? ''}
                options={[
                  { value: '', label: t('lm.staff.anyBranch') },
                  ...branches.map(b => ({ value: b.id, label: b.name })),
                ]}
                onChange={onBranch}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 12, paddingHorizontal: 14, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarOwner: { backgroundColor: colors.primary },
  avatarText: { fontSize: 14, fontWeight: '800', color: colors.primary },
  avatarTextOwner: { color: '#FFFFFF' },
  who: { flex: 1 },
  name: { fontSize: 16, fontWeight: '800', color: colors.text },
  meta: { fontSize: 12, color: '#5C6B68', marginTop: 1 },
  selects: { flexDirection: 'row', gap: 10 },
  select: { flex: 1, minWidth: 0 },
  branchLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  branchLinkText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
});
