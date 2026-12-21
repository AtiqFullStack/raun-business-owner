import React, { useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { isAxiosError } from 'axios';
import {
  Button,
  Card,
  Chips,
  DateTimeField,
  Field,
  Group,
  LoyaltyPage,
  Notice,
  PageState,
  SelectField,
  Stats,
  StatusPill,
  ui,
} from '../../components/loyalty/ui';
import { useLoyaltyAction, useLoyaltyData } from '../../hooks/useLoyaltyData';
import {
  fetchCampaign,
  saveCampaign,
  setCampaignStatus,
  type CampaignDetail,
} from '../../services/loyaltyManageService';
import type { FormFields } from '../../services/loyaltyService';
import { useToast } from '../../store/useToast';
import { count } from '../../utils/loyalty';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT, type TranslationKey } from '../../i18n';
import { confirmThen } from '../../store/useConfirm';

type Props = NativeStackScreenProps<
  LoyaltyStackParamList,
  'LoyaltyCampaignForm'
>;

/** Choosing a type fills in what that kind of campaign usually gives (same as the portal). */
const PRESETS: Record<string, FormFields> = {
  DOUBLE_POINTS: { multiplier: '2' },
  WEEKEND: { multiplier: '2', daysOfWeek: '0,6' },
  HAPPY_HOUR: {
    multiplier: '2',
    startHour: '14',
    endHour: '17',
    daysOfWeek: '1,2,3,4,5',
  },
  FLASH: { multiplier: '3' },
  HOLIDAY: { bonusPoints: '50' },
  SEASONAL: { multiplier: '1.5' },
  LIMITED_TIME: { bonusStamps: '1' },
  WELCOME: {},
  BIRTHDAY: {},
  ANNIVERSARY: {},
};
const TYPES = Object.keys(PRESETS);
const OCCASIONS = ['WELCOME', 'BIRTHDAY', 'ANNIVERSARY'];
const RULES: FormFields = {
  multiplier: '1',
  bonusPoints: '0',
  bonusStamps: '0',
  daysOfWeek: '',
  startHour: '',
  endHour: '',
  rewardId: '',
};
const HOURS = Array.from({ length: 24 }, (_, h) => ({
  value: String(h),
  label: `${String(h).padStart(2, '0')}:00`,
}));
const ORDER = [
  'name',
  'description',
  'rewardName',
  'voucherValidityDays',
  'multiplier',
  'bonusPoints',
  'bonusStamps',
];

export default function LoyaltyCampaignForm({ navigation, route }: Props) {
  const { t } = useT();
  const showToast = useToast(s => s.showToast);
  const campaignId = route.params?.campaignId;
  const q = useLoyaltyData(() => fetchCampaign(campaignId), campaignId ?? '');
  const { busy, run } = useLoyaltyAction();
  const campaignType = (type: string) =>
    t(`lm.camp.type.${type}` as TranslationKey);
  const [saved, setSaved] = useState<CampaignDetail | null>(null);
  const [fields, setFields] = useState<FormFields>(() => ({
    ...RULES,
    ...PRESETS.DOUBLE_POINTS,
    type: 'DOUBLE_POINTS',
    name: campaignType('DOUBLE_POINTS'),
    description: '',
    programId: '',
    rewardName: '',
    voucherValidityDays: '14',
    startsAt: '',
    endsAt: '',
    eligibility: 'ALL',
  }));
  const [errors, setErrors] = useState<FormFields>({});
  const inputs = useRef<Record<string, TextInput | null>>({});
  // Set once a new campaign was stored as a draft but could not go live.
  const draftId = useRef<string | undefined>(undefined);

  // Coming back to this page reads it again; what was typed must not be replaced by that.
  const filled = useRef(false);
  useEffect(() => {
    if (!q.data?.campaign || filled.current) return;
    filled.current = true;
    setSaved(q.data.campaign);
    setFields(old => ({ ...old, ...q.data!.campaign!.fields }));
  }, [q.data]);

  const set = (patch: FormFields) => {
    setFields(old => ({ ...old, ...patch }));
    setErrors(old => ({
      ...old,
      ...Object.fromEntries(Object.keys(patch).map(k => [k, ''])),
    }));
  };
  const chooseType = (type: string) => {
    const untouched = TYPES.some(x => campaignType(x) === fields.name);
    set({
      ...(saved ? {} : { ...RULES, ...PRESETS[type] }),
      type,
      ...(!saved && (untouched || !fields.name)
        ? { name: campaignType(type) }
        : {}),
    });
    setErrors({});
  };
  const apply = (campaign: CampaignDetail) => {
    setSaved(campaign);
    setFields(old => ({ ...old, ...campaign.fields, rewardName: '' }));
  };

  const occasion = OCCASIONS.includes(fields.type);
  const save = async (activate: boolean) => {
    setErrors({});
    const r = await run(
      () =>
        saveCampaign({
          campaignId: saved?.id ?? draftId.current,
          activate,
          // An occasion campaign has no time rules; they are hidden, so they must not be sent.
          fields: occasion
            ? { ...fields, ...RULES, ...pick(fields, KEPT) }
            : { ...fields, rewardId: '', rewardName: '' },
        }),
      (errs, err) => {
        setErrors(errs);
        const id = isAxiosError(err) && err.response?.data?.data?.campaignId;
        if (id) draftId.current = id;
        inputs.current[ORDER.find(k => errs[k]) ?? '']?.focus();
      },
    );
    if (r) apply(r.campaign);
  };
  const status = async (
    op: 'activate' | 'pause' | 'archive' | 'restore' | 'duplicate',
  ) => {
    if (!saved) return;
    const r = await run(() => setCampaignStatus(saved.id, op));
    if (!r) return;
    if (op === 'duplicate')
      navigation.push('LoyaltyCampaignForm', { campaignId: r.campaign.id });
    else {
      setSaved(r.campaign);
      if (!r.message) showToast(t('lm.saved'), 'success');
    }
  };
  const confirmArchive = () =>
    confirmThen(
      {
        title: t('lm.archive'),
        message: t('lm.camp.archiveAsk'),
        confirmLabel: t('lm.archive'),
        tone: 'danger',
      },
      () => status('archive'),
    );

  const options = q.data?.options;
  const text = (key: string, label: TranslationKey, extra: object = {}) => (
    <Field
      key={key}
      label={t(label)}
      value={fields[key] ?? ''}
      error={errors[key]}
      onChange={v => set({ [key]: v })}
      inputRef={el => {
        inputs.current[key] = el;
      }}
      {...extra}
    />
  );
  const number = { keyboardType: 'number-pad' };
  const suspended = saved?.status === 'SUSPENDED';
  const archived = saved?.status === 'ARCHIVED';
  const live = saved?.status === 'ACTIVE';
  const ready = options && (!campaignId || saved);

  return (
    <LoyaltyPage
      form={Boolean(ready)}
      title={t(saved ? 'lm.camp.edit' : 'web.path.newCampaign')}
      subtitle={saved?.fields.name}
      onBack={navigation.goBack}
    >
      {!ready || !options ? (
        <PageState error={q.error} onRetry={q.refresh} />
      ) : (
        <>
          {saved ? (
            <>
              <Card
                title={t('lm.camp.results')}
                right={<StatusPill status={saved.phase} />}
              >
                <Stats
                  items={[
                    {
                      label: t('lm.camp.usesLabel'),
                      value: count(saved.stats.uses),
                    },
                    {
                      label: t('web.path.customers'),
                      value: count(saved.stats.customers),
                    },
                    {
                      label: t('lm.camp.given'),
                      value: `${count(saved.stats.points)} / ${count(
                        saved.stats.stamps,
                      )}`,
                    },
                    {
                      label: t('lm.camp.vouchers'),
                      value: `${saved.stats.vouchersUsed} / ${saved.stats.vouchersIssued}`,
                    },
                  ]}
                />
                {suspended ? null : (
                  <>
                    {archived ? null : (
                      <Button
                        kind={live ? 'outline' : 'accent'}
                        busy={busy}
                        label={t(live ? 'lm.camp.pause' : 'lm.camp.activate')}
                        // Start what is on screen, not an older saved version.
                        onPress={() => (live ? status('pause') : save(true))}
                      />
                    )}
                    <View style={ui.buttons}>
                      <Button
                        style={ui.grow}
                        kind="outline"
                        disabled={busy}
                        label={t('lm.duplicate')}
                        onPress={() => status('duplicate')}
                      />
                      <Button
                        style={ui.grow}
                        kind={archived ? 'outline' : 'danger'}
                        disabled={busy}
                        label={t(archived ? 'lm.restore' : 'lm.archive')}
                        onPress={
                          archived ? () => status('restore') : confirmArchive
                        }
                      />
                    </View>
                  </>
                )}
              </Card>
              {suspended ? (
                <Notice tone="bad" title={t('lm.camp.suspended')} />
              ) : null}
            </>
          ) : null}

          <Card title={t('lm.camp.what')}>
            <SelectField
              label={t('lm.camp.type')}
              value={fields.type}
              error={errors.type}
              hint={t(`lm.camp.hint.${fields.type}` as TranslationKey)}
              onChange={chooseType}
              options={TYPES.map(type => ({
                value: type,
                label: campaignType(type),
                description: t(`lm.camp.hint.${type}` as TranslationKey),
              }))}
            />
            {text('name', 'lm.camp.name', { maxLength: 80 })}
            <SelectField
              label={t('lm.program')}
              value={fields.programId}
              error={errors.programId}
              onChange={programId => set({ programId, rewardId: '' })}
              options={[
                {
                  value: '',
                  label: t(
                    occasion ? 'lm.camp.chooseProgram' : 'lm.allPrograms',
                  ),
                },
                ...options.programs.map(p => ({ value: p.id, label: p.name })),
              ]}
            />
            {text('description', 'lm.camp.description', {
              maxLength: 500,
              multiline: true,
            })}
          </Card>

          <Card title={t('lm.camp.gives')}>
            {occasion ? (
              <>
                <SelectField
                  label={t('lm.camp.reward')}
                  value={fields.rewardId}
                  error={errors.rewardId}
                  onChange={rewardId => set({ rewardId })}
                  options={[
                    { value: '', label: t('lm.camp.newReward') },
                    ...options.rewards
                      .filter(
                        r =>
                          r.type === fields.type &&
                          (!fields.programId ||
                            r.programId === fields.programId),
                      )
                      .map(r => ({ value: r.id, label: r.name })),
                  ]}
                />
                {fields.rewardId ? null : (
                  <>
                    {text('rewardName', 'lm.camp.rewardName', {
                      maxLength: 80,
                      hint: t('lm.camp.rewardHint'),
                    })}
                    {text('voucherValidityDays', 'lm.camp.validDays', number)}
                  </>
                )}
              </>
            ) : (
              text('multiplier', 'lm.camp.multiplier', {
                keyboardType: 'decimal-pad',
                hint: t('lm.camp.multiplierHint'),
              })
            )}
            {text('bonusPoints', 'lm.camp.bonusPoints', number)}
            {text('bonusStamps', 'lm.camp.bonusStamps', number)}
          </Card>

          <Card title={t('lm.camp.when')}>
            <DateTimeField
              label={t('lm.starts')}
              hint={t('lm.camp.startHint')}
              error={errors.startsAt}
              value={fields.startsAt}
              onChange={startsAt => set({ startsAt })}
            />
            <DateTimeField
              label={t('lm.ends')}
              hint={t('lm.camp.endHint')}
              error={errors.endsAt}
              value={fields.endsAt}
              onChange={endsAt => set({ endsAt })}
            />
            {occasion ? null : (
              <>
                <SelectField
                  label={t('lm.camp.hours')}
                  value={fields.startHour}
                  onChange={startHour =>
                    set(
                      startHour
                        ? {
                            startHour,
                            endHour:
                              fields.endHour ||
                              String((Number(startHour) + 3) % 24),
                          }
                        : { startHour: '', endHour: '' },
                    )
                  }
                  options={[
                    { value: '', label: t('lm.camp.allDay') },
                    ...HOURS,
                  ]}
                />
                {fields.startHour ? (
                  <SelectField
                    label={t('lm.camp.until')}
                    value={fields.endHour}
                    error={errors.endHour}
                    onChange={endHour => set({ endHour })}
                    options={HOURS}
                  />
                ) : null}
                <Group title={t('lm.camp.days')} note={t('lm.camp.daysHint')}>
                  <Chips
                    selected={fields.daysOfWeek.split(',').filter(Boolean)}
                    options={t('lm.camp.dayNames')
                      .split(',')
                      .map((label, i) => ({ value: String(i), label }))}
                    onToggle={d => {
                      const on = fields.daysOfWeek.split(',').filter(Boolean);
                      set({
                        daysOfWeek: (on.includes(d)
                          ? on.filter(x => x !== d)
                          : [...on, d]
                        )
                          .sort()
                          .join(','),
                      });
                    }}
                  />
                </Group>
                <SelectField
                  label={t('lm.camp.who')}
                  value={fields.eligibility}
                  error={errors.eligibility}
                  onChange={eligibility => set({ eligibility })}
                  options={[
                    { value: 'ALL', label: t('lm.camp.whoAll') },
                    { value: 'NEW_MEMBERS', label: t('lm.camp.whoNew') },
                    { value: 'INACTIVE_30D', label: t('lm.camp.whoLapsed') },
                    ...options.tiers.map(x => ({
                      value: `TIER:${x.id}`,
                      label: `${x.name} (${x.programName})`,
                    })),
                  ]}
                />
              </>
            )}
          </Card>

          {suspended ? null : (
            <>
              <Button
                kind={saved ? 'primary' : 'outline'}
                busy={busy}
                label={t(saved ? 'pf.save' : 'lm.camp.saveDraft')}
                onPress={() => save(false)}
              />
              {saved ? null : (
                <Button
                  kind="accent"
                  disabled={busy}
                  label={t('lm.camp.saveStart')}
                  onPress={() => save(true)}
                />
              )}
            </>
          )}
        </>
      )}
    </LoyaltyPage>
  );
}

const KEPT = ['bonusPoints', 'bonusStamps', 'rewardId'];
const pick = (from: FormFields, keys: string[]) =>
  Object.fromEntries(keys.map(k => [k, from[k] ?? '']));
