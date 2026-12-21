import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Archive,
  ArrowLeft,
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  Gift,
  Percent,
  RotateCcw,
  Stamp,
  Star,
  Wallet,
} from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import CommonHeader from '../../components/CommonHeader';
import KeyboardWrapper from '../../components/KeyboardWrapper';
import {
  Button,
  CARD_COLORS,
  ColorField,
  DateTimeField,
  ImageField,
  StatusPill,
} from '../../components/loyalty/ui';
import {
  extractFieldErrors,
  extractLoyaltyError,
  fetchLoyaltyProgram,
  sendProgramAction,
  type FormFields,
  type ProgramAction,
  type ProgramDetail,
  type ProgramReward,
  type ProgramType,
} from '../../services/loyaltyService';
import { withLoyaltySession } from '../../services/loyaltySession';
import { useToast } from '../../store/useToast';
import { colors } from '../../styles/theme';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT, type TranslationKey } from '../../i18n';
import { confirmThen } from '../../store/useConfirm';

type Props = NativeStackScreenProps<
  LoyaltyStackParamList,
  'LoyaltyProgramForm'
>;

type Keyboard = 'number-pad' | 'decimal-pad' | 'default';
type FieldDef = {
  key: string;
  label: TranslationKey;
  keyboard: Keyboard;
  hint?: TranslationKey;
};

const TYPE_ICONS: Record<
  ProgramType,
  React.ComponentType<{ size?: number; color?: string }>
> = {
  STAMP: Stamp,
  POINTS: Star,
  SPEND: Wallet,
  VISIT: CalendarCheck,
  CASHBACK: Percent,
  BUY_X_GET_Y: Gift,
  MEMBERSHIP: Crown,
};

const TYPES: ProgramType[] = [
  'STAMP',
  'POINTS',
  'SPEND',
  'VISIT',
  'CASHBACK',
  'BUY_X_GET_Y',
  'MEMBERSHIP',
];

const field = (
  key: string,
  label: TranslationKey,
  keyboard: Keyboard,
  hint?: TranslationKey,
): FieldDef => ({ key, label, keyboard, hint });
const POINT_RULES = [
  field(
    'pointsPerUnit',
    'pf.pointsPerUnit',
    'decimal-pad',
    'pf.hint.pointsPerUnit',
  ),
  field(
    'pointsExpiryDays',
    'pf.pointsExpiryDays',
    'number-pad',
    'pf.hint.pointsExpiryDays',
  ),
];
const RULES: Record<ProgramType, FieldDef[]> = {
  STAMP: [
    field(
      'stampsRequired',
      'pf.stampsRequired',
      'number-pad',
      'pf.hint.stampsRequired',
    ),
  ],
  BUY_X_GET_Y: [
    field('stampsRequired', 'pf.buyQty', 'number-pad', 'pf.hint.buyQty'),
    field('getQty', 'pf.getQty', 'number-pad', 'pf.hint.getQty'),
    field('itemLabel', 'pf.itemLabel', 'default'),
  ],
  POINTS: POINT_RULES,
  MEMBERSHIP: POINT_RULES,
  SPEND: [
    field(
      'spendTarget',
      'pf.spendTarget',
      'decimal-pad',
      'pf.hint.spendTarget',
    ),
  ],
  VISIT: [
    field('visitTarget', 'pf.visitTarget', 'number-pad', 'pf.hint.visitTarget'),
  ],
  CASHBACK: [
    field(
      'cashbackPercent',
      'pf.cashbackPercent',
      'decimal-pad',
      'pf.hint.cashbackPercent',
    ),
  ],
};
/** What a customer must reach to get a reward, per program type. */
const REWARD_COST: Record<ProgramType, FieldDef> = {
  STAMP: field('costStamps', 'pf.costStamps', 'number-pad'),
  BUY_X_GET_Y: field('costStamps', 'pf.costItems', 'number-pad'),
  POINTS: field('costPoints', 'pf.costPoints', 'number-pad'),
  MEMBERSHIP: field('costPoints', 'pf.costPoints', 'number-pad'),
  VISIT: field('requiredVisits', 'pf.requiredVisits', 'number-pad'),
  SPEND: field('requiredSpend', 'pf.requiredSpend', 'decimal-pad'),
  CASHBACK: field('cashbackPercent', 'pf.cashbackPercent', 'decimal-pad'),
};
/** Types whose rewards are always of one kind; the others choose free item or voucher. */
const FIXED_KIND: Partial<Record<ProgramType, string>> = {
  BUY_X_GET_Y: 'BUY_X_GET_Y',
  CASHBACK: 'CASHBACK',
  SPEND: 'DISCOUNT_VOUCHER',
};
/** Reward kinds an owner can pick, as on the portal; occasion kinds are sent by campaigns. */
const COUNTER_KINDS = ['FREE_PRODUCT', 'DISCOUNT_VOUCHER', 'PROMOTIONAL'];
const OCCASION_KINDS = ['WELCOME', 'BIRTHDAY', 'ANNIVERSARY'];
const kindsFor = (type: ProgramType) => [
  ...COUNTER_KINDS,
  ...(type === 'MEMBERSHIP' ? ['MEMBERSHIP_UPGRADE'] : []),
  ...OCCASION_KINDS,
];

const NEW_PROGRAM: FormFields = {
  type: 'STAMP',
  name: '',
  description: '',
  terms: 'Rewards are non-transferable and have no cash value.',
  primaryColor: CARD_COLORS[0],
  secondaryColor: '#fbbf24',
  stampsRequired: '10',
  pointsPerUnit: '1',
  pointsExpiryDays: '',
  spendTarget: '100.00',
  visitTarget: '10',
  cashbackPercent: '5',
  getQty: '1',
  itemLabel: '',
  minSpend: '',
  autoJoin: 'false',
  allowLeave: 'true',
  startsAt: '',
  endsAt: '',
};
const NEW_TIER: FormFields = {
  name: '',
  minPoints: '',
  pointsMultiplier: '1',
  color: '#64748b',
  benefits: '',
};
/** Reward settings most owners leave alone, behind "More options". */
const VOUCHER_DAYS = field(
  'voucherValidityDays',
  'lm.rew.validDays',
  'number-pad',
  'lm.rew.validDaysHint',
);
const REWARD_LIMITS = [
  field('dailyLimit', 'lm.rew.dailyLimit', 'number-pad', 'lm.rew.limitHint'),
  field('monthlyLimit', 'lm.rew.monthlyLimit', 'number-pad'),
];
/** Settings kept under "More options"; a reward that uses any of them opens with them shown. */
const MORE_REWARD_KEYS = [
  'dailyLimit',
  'monthlyLimit',
  'validFrom',
  'expiresAt',
  'description',
  'terms',
];

// Some keyboards only offer a comma as the decimal key; the server would read "5,50" as 550.
const clean = (value: string, keyboard: Keyboard) =>
  keyboard === 'default' ? value : value.replace(/,/g, '.');

function FormInput({
  def,
  value,
  error,
  onChange,
  multiline = false,
  maxLength,
  inputRef,
}: {
  def: FieldDef;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  maxLength?: number;
  inputRef?: (input: TextInput | null) => void;
}) {
  const { t } = useT();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{t(def.label)}</Text>
      <TextInput
        ref={inputRef}
        accessibilityLabel={t(def.label)}
        style={[
          styles.input,
          multiline && styles.inputMultiline,
          error ? styles.inputError : null,
        ]}
        value={value}
        onChangeText={text => onChange(clean(text, def.keyboard))}
        keyboardType={def.keyboard}
        multiline={multiline}
        maxLength={maxLength}
        placeholderTextColor={colors.placeholder}
      />
      {error ? (
        <Text style={styles.errorText} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {def.hint ? <Text style={styles.muted}>{t(def.hint)}</Text> : null}
    </View>
  );
}

/**
 * Create or edit a loyalty program (PRS §6.3): rules, card, schedule, rewards and tiers. The portal
 * validates and saves; an update only sends the fields shown here, and the server keeps the rest.
 */
export default function LoyaltyProgramForm({ navigation, route }: Props) {
  const { t } = useT();
  const showToast = useToast(s => s.showToast);
  const programId = route.params?.programId;
  const [program, setProgram] = useState<ProgramDetail | null>(null);
  const [fields, setFields] = useState<FormFields>(NEW_PROGRAM);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<FormFields>({});
  const inputs = useRef<Record<string, TextInput | null>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  // The reward being added (no id) or edited.
  const [reward, setReward] = useState<{
    id?: string;
    fields: FormFields;
  } | null>(null);
  const [rewardErrors, setRewardErrors] = useState<FormFields>({});
  const [moreReward, setMoreReward] = useState(false);
  const [tier, setTier] = useState<{ id?: string; fields: FormFields } | null>(
    null,
  );
  const [tierErrors, setTierErrors] = useState<FormFields>({});
  // New images as data URLs; an empty text removes the saved one.
  const [images, setImages] = useState<FormFields>({});

  const load = useCallback(async () => {
    if (!programId) return;
    setLoadError(null);
    try {
      const saved = await withLoyaltySession(() =>
        fetchLoyaltyProgram(programId),
      );
      setProgram(saved);
      setFields(saved.fields);
      setDirty(false);
    } catch (err) {
      setLoadError(extractLoyaltyError(err));
    }
  }, [programId]);

  useEffect(() => {
    load();
  }, [load]);

  const type = (program?.type ?? fields.type) as ProgramType;
  const set = (key: string, value: string) => {
    setFields(old => ({ ...old, [key]: value }));
    setErrors(old => ({ ...old, [key]: '' }));
    setDirty(true);
  };

  /** Sends one action; returns the saved program, or null after showing what went wrong. */
  const send = async (
    input: ProgramAction,
    onFieldErrors: (errs: FormFields) => void = () => undefined,
  ) => {
    try {
      const saved = await withLoyaltySession(() => sendProgramAction(input));
      setProgram(saved);
      return saved;
    } catch (err) {
      onFieldErrors(extractFieldErrors(err));
      showToast(extractLoyaltyError(err), 'error');
      return null;
    }
  };

  /** One write at a time: a double tap must not create two programs. */
  const run = async (work: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await work();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const shownFields = () => {
    const keys = [
      'name',
      'description',
      'terms',
      'primaryColor',
      'secondaryColor',
      'startsAt',
      'endsAt',
      'minSpend',
      'autoJoin',
      'allowLeave',
      ...RULES[type].map(r => r.key),
      ...(program ? [] : ['type']),
    ];
    return Object.fromEntries(keys.map(k => [k, fields[k] ?? '']));
  };

  /** Marks the fields to fix and moves to the first one, which may be off screen. */
  const showErrors = (errs: FormFields) => {
    setErrors(errs);
    const order = [
      ...RULES[type].map(r => r.key),
      'minSpend',
      'name',
      'description',
      'terms',
    ];
    const first = order.find(key => errs[key]);
    if (first) inputs.current[first]?.focus();
  };

  const saveProgram = async () => {
    setErrors({});
    const added = Object.fromEntries(
      Object.entries(images).filter(([, data]) => data),
    );
    const body = {
      fields: {
        ...shownFields(),
        ...(images.logo === '' ? { removeLogo: 'on' } : {}),
        ...(images.background === '' ? { removeBackground: 'on' } : {}),
      },
      ...(Object.keys(added).length ? { images: added } : {}),
    };
    const saved = await send(
      program
        ? { action: 'update', programId: program.id, ...body }
        : { action: 'create', ...body },
      showErrors,
    );
    if (saved) {
      setFields(saved.fields);
      setImages({});
      setDirty(false);
    }
    return saved;
  };

  const save = () =>
    run(async () => {
      const isNew = !program;
      if (await saveProgram())
        showToast(t(isNew ? 'pf.created' : 'pf.saved'), 'success');
    });

  const toggleLive = () =>
    run(async () => {
      if (!program) return;
      const live = program.status === 'ACTIVE';
      // Publish what is on screen, not an older saved version.
      if (!live && dirty && !(await saveProgram())) return;
      const saved = await send({
        action: 'status',
        programId: program.id,
        op: live ? 'deactivate' : 'activate',
      });
      if (saved) showToast(t(live ? 'pf.paused' : 'pf.published'), 'success');
    });

  const changeStatus = (op: 'archive' | 'restore' | 'duplicate') =>
    run(async () => {
      if (!program) return;
      try {
        const saved = await withLoyaltySession(() =>
          sendProgramAction({ action: 'status', programId: program.id, op }),
        );
        showToast(t('lm.saved'), 'success');
        // A copy opens on its own page, so nothing typed here is lost.
        if (op === 'duplicate')
          navigation.push('LoyaltyProgramForm', { programId: saved.id });
        else setProgram(saved);
      } catch (err) {
        showToast(extractLoyaltyError(err), 'error');
      }
    });
  const confirm = (title: string, text: string, onYes: () => void) =>
    confirmThen(
      { title, message: text, confirmLabel: title, tone: 'danger' },
      onYes,
    );

  const saveTier = () =>
    run(async () => {
      if (!program || !tier) return;
      setTierErrors({});
      const saved = await send(
        {
          action: 'tier',
          programId: program.id,
          tierId: tier.id,
          fields: tier.fields,
        },
        setTierErrors,
      );
      if (!saved) return;
      setTier(null);
      showToast(t('lm.saved'), 'success');
    });
  const removeTier = (id: string, name: string) =>
    confirm(t('lm.remove'), t('lm.tier.removeAsk', { name }), () =>
      run(async () => {
        if (await send({ action: 'deleteTier', tierId: id })) setTier(null);
      }),
    );

  const cost = REWARD_COST[type];
  const openReward = (r?: ProgramReward) => {
    setRewardErrors({});
    setMoreReward(Boolean(r && MORE_REWARD_KEYS.some(k => r.fields[k])));
    setReward(
      r
        ? { id: r.id, fields: r.fields }
        : {
            fields: {
              name: '',
              type: FIXED_KIND[type] ?? 'FREE_PRODUCT',
              voucherValidityDays: '30',
            },
          },
    );
  };
  const setRewardField = (key: string, value: string) => {
    setReward(old =>
      old ? { ...old, fields: { ...old.fields, [key]: value } } : old,
    );
    setRewardErrors(old => ({ ...old, [key]: '' }));
  };
  const isVoucher = reward?.fields.type === 'DISCOUNT_VOUCHER';
  // Occasion rewards are issued by a campaign, so they have no counter cost.
  const isOccasion = OCCASION_KINDS.includes(reward?.fields.type ?? '');

  const saveReward = () =>
    run(async () => {
      if (!program || !reward) return;
      const required = [
        ...(isOccasion ? [] : [cost.key]),
        ...(isVoucher ? ['voucherValue'] : []),
      ];
      const missing = required.filter(k => !(Number(reward.fields[k]) > 0));
      if (missing.length) {
        setRewardErrors(
          Object.fromEntries(missing.map(k => [k, t('pf.enterValue')])),
        );
        return;
      }
      const keys = [
        'name',
        'type',
        'quantity',
        'voucherValue',
        cost.key,
        'description',
        'terms',
        'validFrom',
        'expiresAt',
        VOUCHER_DAYS.key,
        ...REWARD_LIMITS.map(l => l.key),
      ];
      const saved = await send(
        {
          action: 'reward',
          programId: program.id,
          rewardId: reward.id,
          fields: Object.fromEntries(
            keys.map(k => [k, reward.fields[k] ?? '']),
          ),
        },
        errs => {
          setRewardErrors(errs);
          // Never leave a refused field out of sight.
          if (
            Object.keys(errs).some(
              k =>
                ![
                  'name',
                  'type',
                  'quantity',
                  'voucherValue',
                  cost.key,
                ].includes(k),
            )
          )
            setMoreReward(true);
        },
      );
      if (saved) {
        setReward(null);
        showToast(t('pf.rewardSaved'), 'success');
      }
    });

  const toggleReward = (r: ProgramReward) =>
    run(async () => {
      await send({
        action: 'rewardStatus',
        rewardId: r.id,
        status: r.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE',
      });
    });

  const removeReward = (id: string, name: string) =>
    confirm(
      t('lm.prog.removeReward'),
      t('lm.prog.removeRewardAsk', { name }),
      () =>
        run(async () => {
          const saved = await send({
            action: 'rewardStatus',
            rewardId: id,
            status: 'REMOVED',
          });
          if (saved) setReward(null);
        }),
    );

  const suspended = program?.status === 'SUSPENDED';
  const archived = program?.status === 'ARCHIVED';
  const tiered = type === 'POINTS' || type === 'MEMBERSHIP';
  const input = (def: FieldDef, extra?: object) => (
    <FormInput
      key={def.key}
      def={def}
      value={fields[def.key] ?? ''}
      error={errors[def.key]}
      onChange={v => set(def.key, v)}
      inputRef={el => {
        inputs.current[def.key] = el;
      }}
      {...extra}
    />
  );
  const rewardInput = (def: FieldDef, extra?: object) => (
    <FormInput
      key={def.key}
      def={def}
      value={reward?.fields[def.key] ?? ''}
      error={rewardErrors[def.key]}
      onChange={v => setRewardField(def.key, v)}
      {...extra}
    />
  );
  const tierInput = (def: FieldDef, extra?: object) => (
    <FormInput
      key={def.key}
      def={def}
      value={tier?.fields[def.key] ?? ''}
      error={tierErrors[def.key]}
      onChange={v => {
        setTier(
          old => old && { ...old, fields: { ...old.fields, [def.key]: v } },
        );
        setTierErrors(old => ({ ...old, [def.key]: '' }));
      }}
      {...extra}
    />
  );
  const image = (key: 'logo' | 'background', saved?: string | null) => (
    <ImageField
      label={t(`lm.prog.${key}`)}
      saved={images[key] === '' ? null : saved}
      value={images[key]}
      onChange={data => {
        setImages(old => ({ ...old, [key]: data }));
        setDirty(true);
      }}
      onRemove={() => {
        setImages(old => ({ ...old, [key]: '' }));
        setDirty(true);
      }}
    />
  );

  return (
    <View style={styles.screen}>
      <CommonHeader
        useSafeAreaTop
        title={t(programId || program ? 'pf.editTitle' : 'pf.newTitle')}
        subtitle={program?.fields.name}
        left={
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.headerBtn}
            accessibilityLabel={t('common.back')}
          >
            <ArrowLeft size={20} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />
      {programId && !program ? (
        <View style={styles.center}>
          {loadError ? (
            <>
              <Text style={styles.errorText}>{loadError}</Text>
              <TouchableOpacity style={styles.primaryBtn} onPress={load}>
                <Text style={styles.primaryText}>{t('common.retry')}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <ActivityIndicator size="large" color={colors.primary} />
          )}
        </View>
      ) : (
        <KeyboardWrapper scroll>
          <View style={styles.body}>
            {program ? (
              <View style={styles.card}>
                <View style={styles.statusHead}>
                  <Text style={[styles.sectionTitle, styles.flex1]}>
                    {t('lm.prog.statusTitle')}
                  </Text>
                  <StatusPill status={program.status} />
                </View>
                {suspended ? (
                  <Text style={styles.errorText}>{t('pf.suspended')}</Text>
                ) : program.status === 'DRAFT' ? (
                  <Text style={styles.muted}>{t('pf.draftNote')}</Text>
                ) : archived ? (
                  <Text style={styles.muted}>{t('lm.prog.archivedNote')}</Text>
                ) : null}
                {suspended ? null : (
                  <>
                    <Button
                      kind={program.status === 'ACTIVE' ? 'outline' : 'primary'}
                      busy={busy}
                      label={t(
                        program.status === 'ACTIVE' ? 'pf.pause' : 'pf.publish',
                      )}
                      onPress={toggleLive}
                    />
                    <View style={styles.statusActions}>
                      <SmallAction
                        icon={Copy}
                        label={t('lm.duplicate')}
                        disabled={busy}
                        onPress={() => changeStatus('duplicate')}
                      />
                      {archived ? (
                        <SmallAction
                          icon={RotateCcw}
                          label={t('lm.restorePaused')}
                          disabled={busy}
                          onPress={() => changeStatus('restore')}
                        />
                      ) : (
                        <SmallAction
                          icon={Archive}
                          label={t('lm.archive')}
                          danger
                          disabled={busy}
                          onPress={() =>
                            confirm(
                              t('lm.archive'),
                              t('lm.prog.archiveAsk'),
                              () => changeStatus('archive'),
                            )
                          }
                        />
                      )}
                    </View>
                  </>
                )}
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('pf.type')}</Text>
              <View style={styles.typeGrid}>
                {(program ? [type] : TYPES).map(option => {
                  const selected = option === type;
                  const Icon = TYPE_ICONS[option];
                  return (
                    <TouchableOpacity
                      key={option}
                      disabled={Boolean(program)}
                      style={[
                        styles.typeTile,
                        program ? styles.typeTileWide : null,
                        selected && styles.typeTileSelected,
                      ]}
                      onPress={() => {
                        set('type', option);
                        setErrors({});
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <View
                        style={[
                          styles.typeIcon,
                          selected && styles.typeIconSelected,
                        ]}
                      >
                        <Icon
                          size={16}
                          color={selected ? '#FFFFFF' : colors.primary}
                        />
                      </View>
                      <View style={styles.typeText}>
                        <Text style={styles.typeTitle} numberOfLines={1}>
                          {t(`scan.type.${option}` as TranslationKey)}
                        </Text>
                        <Text style={styles.typeHint} numberOfLines={2}>
                          {t(`pf.ex.${option}` as TranslationKey)}
                        </Text>
                      </View>
                      {selected && !program ? (
                        <View style={styles.typeCheck}>
                          <Check size={10} color="#FFFFFF" />
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('pf.rules')}</Text>
              {RULES[type].map(def => input(def))}
              {input(
                field(
                  'minSpend',
                  'pf.minSpend',
                  'decimal-pad',
                  'pf.hint.minSpend',
                ),
              )}
              {(['autoJoin', 'allowLeave'] as const).map(key => (
                <View key={key} style={styles.switchRow}>
                  <Text style={styles.switchLabel}>{t(`pf.${key}`)}</Text>
                  <Switch
                    accessibilityLabel={t(`pf.${key}`)}
                    value={fields[key] === 'true'}
                    onValueChange={on => set(key, String(on))}
                    trackColor={{ true: colors.primary }}
                  />
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('pf.card')}</Text>
              {input(field('name', 'pf.name', 'default', 'pf.hint.name'), {
                maxLength: 80,
              })}
              {input(field('description', 'pf.description', 'default'), {
                maxLength: 500,
              })}
              <ColorField
                label={t('pf.color')}
                value={fields.primaryColor}
                onChange={v => set('primaryColor', v)}
              />
              {errors.primaryColor ? (
                <Text style={styles.errorText}>{errors.primaryColor}</Text>
              ) : null}
              <ColorField
                label={t('lm.prog.accent')}
                value={fields.secondaryColor}
                onChange={v => set('secondaryColor', v)}
              />
              {image('logo', program?.logoUrl)}
              {image('background', program?.backgroundUrl)}
              {input(field('terms', 'pf.terms', 'default'), {
                multiline: true,
                maxLength: 4000,
              })}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('lm.prog.schedule')}</Text>
              <Text style={styles.muted}>{t('lm.prog.scheduleText')}</Text>
              <DateTimeField
                label={t('lm.starts')}
                value={fields.startsAt ?? ''}
                error={errors.startsAt}
                onChange={v => set('startsAt', v)}
              />
              <DateTimeField
                label={t('lm.ends')}
                value={fields.endsAt ?? ''}
                error={errors.endsAt}
                onChange={v => set('endsAt', v)}
              />
            </View>

            {!suspended ? (
              <TouchableOpacity
                style={[styles.primaryBtn, busy && styles.disabled]}
                disabled={busy}
                onPress={save}
                accessibilityRole="button"
              >
                {busy ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryText}>
                    {t(program ? 'pf.save' : 'pf.create')}
                  </Text>
                )}
              </TouchableOpacity>
            ) : null}

            {program && !suspended ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>{t('pf.rewards')}</Text>
                {program.rewards.length === 0 ? (
                  <Text style={styles.muted}>{t('pf.noRewards')}</Text>
                ) : null}
                {program.rewards.map(r => (
                  <View key={r.id} style={styles.rewardRow}>
                    <TouchableOpacity
                      style={styles.flex1}
                      disabled={busy}
                      onPress={() => openReward(r)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.optionTitle}>{r.name}</Text>
                      <Text style={styles.muted}>
                        {`${t(cost.label)}: ${r.fields[cost.key] || '-'}`}
                        {r.status === 'ACTIVE'
                          ? ''
                          : ` · ${t('pf.rewardPaused')}`}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={busy}
                      hitSlop={10}
                      onPress={() => toggleReward(r)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.link}>
                        {t(
                          r.status === 'ACTIVE'
                            ? 'pf.pauseReward'
                            : 'pf.resumeReward',
                        )}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {reward ? (
                  <View style={styles.rewardForm}>
                    {rewardInput(field('name', 'pf.rewardName', 'default'))}
                    <Text style={styles.label}>{t('lm.rew.kind')}</Text>
                    {FIXED_KIND[type] ? (
                      <Text style={styles.muted}>
                        {t(`pf.kind.${reward.fields.type}` as TranslationKey)}
                      </Text>
                    ) : (
                      <>
                        <View style={styles.kindRow}>
                          {kindsFor(type).map(kind => {
                            const selected = reward.fields.type === kind;
                            return (
                              <TouchableOpacity
                                key={kind}
                                style={[styles.kind, selected && styles.kindOn]}
                                onPress={() => setRewardField('type', kind)}
                                accessibilityRole="radio"
                                accessibilityState={{ selected }}
                              >
                                <Text
                                  style={[
                                    styles.kindText,
                                    selected && styles.kindTextOn,
                                  ]}
                                >
                                  {t(`pf.kind.${kind}` as TranslationKey)}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                        <Text style={styles.muted}>
                          {t(
                            `lm.rew.kindHint.${reward.fields.type}` as TranslationKey,
                          )}
                        </Text>
                      </>
                    )}
                    {isOccasion ? null : rewardInput(cost)}
                    {isVoucher
                      ? rewardInput(
                          field(
                            'voucherValue',
                            'pf.voucherValue',
                            'decimal-pad',
                          ),
                        )
                      : null}
                    {/* Every reward is handed out as a voucher with this life, so it is not hidden. */}
                    {rewardInput(VOUCHER_DAYS)}
                    {rewardInput(
                      field('quantity', 'pf.quantity', 'number-pad'),
                    )}
                    <TouchableOpacity
                      style={styles.moreRow}
                      onPress={() => setMoreReward(open => !open)}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: moreReward }}
                    >
                      <View style={styles.flex1}>
                        <Text style={styles.moreTitle}>{t('lm.rew.more')}</Text>
                        <Text style={styles.muted}>{t('lm.rew.moreText')}</Text>
                      </View>
                      {moreReward ? (
                        <ChevronUp size={18} color={colors.primary} />
                      ) : (
                        <ChevronDown size={18} color={colors.primary} />
                      )}
                    </TouchableOpacity>
                    {moreReward ? (
                      <>
                        {REWARD_LIMITS.map(def => rewardInput(def))}
                        {(['validFrom', 'expiresAt'] as const).map(key => (
                          <DateTimeField
                            key={key}
                            label={t(`lm.rew.${key}`)}
                            value={reward.fields[key] ?? ''}
                            error={rewardErrors[key]}
                            onChange={v => setRewardField(key, v)}
                          />
                        ))}
                        {rewardInput(
                          field('description', 'pf.description', 'default'),
                        )}
                        {rewardInput(field('terms', 'pf.terms', 'default'), {
                          multiline: true,
                        })}
                      </>
                    ) : null}
                    <TouchableOpacity
                      style={[styles.primaryBtn, busy && styles.disabled]}
                      disabled={busy}
                      onPress={saveReward}
                      accessibilityRole="button"
                    >
                      <Text style={styles.primaryText}>
                        {t('pf.saveReward')}
                      </Text>
                    </TouchableOpacity>
                    {reward.id ? (
                      <Button
                        kind="danger"
                        disabled={busy}
                        label={t('lm.prog.removeReward')}
                        onPress={() =>
                          removeReward(reward.id!, reward.fields.name)
                        }
                      />
                    ) : null}
                    <TouchableOpacity
                      style={styles.textBtn}
                      onPress={() => setReward(null)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.muted}>{t('common.cancel')}</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.outlineBtn}
                    onPress={() => openReward()}
                    accessibilityRole="button"
                  >
                    <Text style={styles.outlineText}>{t('pf.addReward')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : null}

            {program && tiered && !suspended ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>{t('lm.tier.title')}</Text>
                <Text style={styles.muted}>{t('lm.tier.text')}</Text>
                {(program.tiers ?? []).map(x => (
                  <TouchableOpacity
                    key={x.id}
                    style={styles.rewardRow}
                    disabled={busy}
                    accessibilityRole="button"
                    onPress={() => {
                      setTierErrors({});
                      setTier({ id: x.id, fields: x.fields });
                    }}
                  >
                    <View
                      style={[
                        styles.tierDot,
                        { backgroundColor: x.fields.color },
                      ]}
                    />
                    <View style={styles.flex1}>
                      <Text style={styles.optionTitle}>{x.fields.name}</Text>
                      <Text style={styles.muted}>
                        {t('lm.tier.line', {
                          min: x.fields.minPoints,
                          x: x.fields.pointsMultiplier,
                        })}
                      </Text>
                    </View>
                    <Text style={styles.link}>{t('lm.edit')}</Text>
                  </TouchableOpacity>
                ))}
                {tier ? (
                  <View style={styles.rewardForm}>
                    {tierInput(field('name', 'lm.tier.name', 'default'), {
                      maxLength: 40,
                    })}
                    {tierInput(field('minPoints', 'lm.tier.min', 'number-pad'))}
                    {tierInput(
                      field(
                        'pointsMultiplier',
                        'lm.tier.multiplier',
                        'decimal-pad',
                      ),
                    )}
                    {tierInput(
                      field('benefits', 'lm.tier.benefits', 'default'),
                      { maxLength: 300 },
                    )}
                    <ColorField
                      label={t('lm.tier.color')}
                      value={tier.fields.color}
                      onChange={color =>
                        setTier({ ...tier, fields: { ...tier.fields, color } })
                      }
                    />
                    <Button
                      busy={busy}
                      label={t('lm.tier.save')}
                      onPress={saveTier}
                    />
                    {tier.id ? (
                      <Button
                        kind="danger"
                        disabled={busy}
                        label={t('lm.remove')}
                        onPress={() => removeTier(tier.id!, tier.fields.name)}
                      />
                    ) : null}
                    <TouchableOpacity
                      style={styles.textBtn}
                      onPress={() => setTier(null)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.muted}>{t('common.cancel')}</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Button
                    kind="outline"
                    label={t('lm.tier.add')}
                    onPress={() => {
                      setTierErrors({});
                      setTier({ fields: NEW_TIER });
                    }}
                  />
                )}
              </View>
            ) : null}
          </View>
        </KeyboardWrapper>
      )}
    </View>
  );
}

/** A secondary step of the status card, smaller than the main button. */
function SmallAction({
  icon: Icon,
  label,
  onPress,
  danger,
  disabled,
}: {
  icon: React.ComponentType<{ size?: number; color?: string }>;
  label: string;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  const ink = danger ? colors.error : colors.primary;
  return (
    <TouchableOpacity
      style={[
        styles.smallAction,
        danger && styles.smallActionDanger,
        disabled && styles.disabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
    >
      <Icon size={15} color={ink} />
      <Text style={[styles.smallActionText, { color: ink }]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  body: { padding: 14, paddingBottom: 110, gap: 12 },
  flex1: { flex: 1 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  muted: { fontSize: 12, color: colors.textMuted },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  optionTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeTile: {
    flexBasis: '47%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 9,
    backgroundColor: '#FFFFFF',
  },
  typeTileWide: { flexBasis: '100%' },
  typeTileSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  typeIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeIconSelected: { backgroundColor: colors.primary },
  typeText: { flex: 1, minWidth: 0 },
  typeCheck: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.text,
    paddingRight: 14,
  },
  typeHint: { fontSize: 11, lineHeight: 14, color: '#5C6B68', marginTop: 1 },
  field: { gap: 5 },
  label: { fontSize: 12, fontWeight: '600', color: colors.text },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 44,
    color: colors.text,
    fontSize: 14,
  },
  inputMultiline: {
    minHeight: 80,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  inputError: { borderColor: colors.error, borderWidth: 1.5 },
  errorText: { color: colors.error, fontSize: 12 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchLabel: { flex: 1, fontSize: 13, color: colors.text },
  tierDot: { width: 14, height: 14, borderRadius: 7 },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  rewardForm: {
    gap: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#F7FAF9',
  },
  moreTitle: { fontSize: 14, fontWeight: '700', color: colors.primary },
  kindRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kind: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
  },
  kindOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  kindText: { fontSize: 13, fontWeight: '600', color: colors.text },
  kindTextOn: { color: '#FFFFFF', fontWeight: '700' },
  link: { fontSize: 13, fontWeight: '700', color: colors.primary },
  textBtn: { alignItems: 'center', paddingVertical: 12 },
  outlineBtn: {
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
  },
  outlineText: { color: colors.primary, fontWeight: '800', fontSize: 13 },
  primaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  primaryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  disabled: { opacity: 0.6 },
  statusHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusActions: { flexDirection: 'row', gap: 8 },
  smallAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#F7FAF9',
  },
  smallActionDanger: { borderColor: '#F5C2BE', backgroundColor: '#FFF6F5' },
  smallActionText: { fontSize: 13, fontWeight: '700' },
});
