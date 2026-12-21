import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { ArrowLeft, ChevronRight, ImagePlus } from 'lucide-react-native';
import CommonHeader from '../CommonHeader';
import DatePicker from '../DatePicker';
import KeyboardWrapper from '../KeyboardWrapper';
import Select from '../Select';
import { colors } from '../../styles/theme';
import { portalImage } from '../../utils/loyalty';
import { useToast } from '../../store/useToast';
import { useT, type TranslationKey } from '../../i18n';

type Icon = React.ComponentType<{ size?: number; color?: string }>;

// ───────────── Page ─────────────

export function HeaderButton({
  label,
  icon: IconComponent,
  onPress,
}: {
  label: string;
  icon: Icon;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.headerBtn}
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <IconComponent size={20} color="#FFFFFF" />
    </TouchableOpacity>
  );
}

/** A loyalty page: header with back, then scrolling content (or the children as they are). */
export function LoyaltyPage({
  title,
  subtitle,
  onBack,
  right,
  top,
  form = false,
  scroll = true,
  refreshing = false,
  onRefresh,
  children,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  right?: React.ReactNode;
  /** Stays in place above the scrolling part, e.g. tabs. */
  top?: React.ReactNode;
  /** Has text fields: keeps them above the keyboard. */
  form?: boolean;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  children: React.ReactNode;
}) {
  const { t } = useT();
  let body = <View style={styles.flex1}>{children}</View>;
  if (form)
    body = (
      <KeyboardWrapper scroll>
        <View style={[styles.body, styles.formBody]}>{children}</View>
      </KeyboardWrapper>
    );
  else if (scroll)
    body = (
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    );
  return (
    <View style={styles.page}>
      <CommonHeader
        useSafeAreaTop
        title={title}
        subtitle={subtitle}
        left={
          <HeaderButton
            label={t('common.back')}
            icon={ArrowLeft}
            onPress={onBack}
          />
        }
        right={right}
      />
      {top ? <View style={styles.top}>{top}</View> : null}
      {body}
    </View>
  );
}

/** While a form is open inside a list page, the phone's back button closes the form only. */
export function useBackTo(active: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!active) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeRef.current();
      return true;
    });
    return () => sub.remove();
  }, [active]);
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  const fade = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(fade, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(fade, {
          toValue: 0.5,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [fade]);
  return (
    <View accessibilityLabel="loading" style={styles.gap12}>
      {Array.from({ length: rows }, (_, i) => (
        <Animated.View key={i} style={[styles.skeleton, { opacity: fade }]} />
      ))}
    </View>
  );
}

/** Loading, then an error with "try again"; nothing once there is data. */
export function PageState({
  error,
  onRetry,
}: {
  error: string | null;
  onRetry: () => void;
}) {
  const { t } = useT();
  if (!error) return <Skeleton />;
  return (
    <Card>
      <Text style={styles.error}>{error}</Text>
      <Button label={t('common.retry')} onPress={onRetry} />
    </Card>
  );
}

export function Empty({
  icon: IconComponent,
  title,
  text,
  action,
}: {
  icon: Icon;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <IconComponent size={26} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {text ? <Text style={[styles.muted, styles.center]}>{text}</Text> : null}
      {action}
    </View>
  );
}

// ───────────── Blocks ─────────────

export function Card({
  title,
  note,
  right,
  children,
  style,
}: {
  title?: string;
  note?: string;
  right?: React.ReactNode;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.card, style]}>
      {title ? (
        <View style={styles.cardHead}>
          <View style={styles.flex1}>
            <Text style={styles.cardTitle}>{title}</Text>
            {note ? <Text style={styles.muted}>{note}</Text> : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Row({
  title,
  text,
  meta,
  left,
  right,
  onPress,
  first,
}: {
  title: string;
  text?: string | null;
  meta?: string | null;
  left?: React.ReactNode;
  right?: React.ReactNode;
  onPress?: () => void;
  first?: boolean;
}) {
  const content = (
    <>
      {left}
      <View style={styles.flex1}>
        <Text style={styles.rowTitle}>{title}</Text>
        {text ? <Text style={styles.muted}>{text}</Text> : null}
        {meta ? <Text style={styles.meta}>{meta}</Text> : null}
      </View>
      {right}
      {onPress ? <ChevronRight size={18} color={colors.placeholder} /> : null}
    </>
  );
  const style = [styles.row, !first && styles.rowLine];
  return onPress ? (
    <TouchableOpacity
      style={style}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {content}
    </TouchableOpacity>
  ) : (
    <View style={style}>{content}</View>
  );
}

/** A labelled part inside a card. */
export function Group({
  title,
  note,
  error,
  children,
}: {
  title: string;
  note?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{title}</Text>
      {children}
      <FieldNote error={error} hint={note} />
    </View>
  );
}

/** Label on the left, value on the right. */
export function Line({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <View style={styles.line}>
      <Text style={strong ? styles.rowTitle : styles.muted}>{label}</Text>
      <Text style={[styles.lineValue, strong && styles.lineStrong]} selectable>
        {value}
      </Text>
    </View>
  );
}

type Tone = 'good' | 'warn' | 'bad' | 'info' | 'quiet';
const TONES: Record<Tone, { bg: string; ink: string }> = {
  good: { bg: colors.successSoft, ink: '#05603F' },
  warn: { bg: colors.warningSoft, ink: '#8A5300' },
  bad: { bg: colors.errorSoft, ink: '#A8190F' },
  info: { bg: colors.infoSoft, ink: '#1D4ED8' },
  quiet: { bg: '#EEF2F1', ink: '#4B5A57' },
};
const STATUS_TONE: Record<string, Tone> = {
  ACTIVE: 'good',
  LIVE: 'good',
  PAID: 'good',
  SUCCEEDED: 'good',
  TRIAL: 'info',
  SCHEDULED: 'info',
  APPROVED: 'info',
  IDLE: 'info',
  PENDING: 'warn',
  GRACE: 'warn',
  CANCELLING: 'warn',
  DRAFT: 'quiet',
  FAILED: 'bad',
  EXPIRED: 'bad',
  SUSPENDED: 'bad',
};

export function Pill({
  label,
  tone = 'quiet',
}: {
  label: string;
  tone?: Tone;
}) {
  return (
    <View style={[styles.pill, { backgroundColor: TONES[tone].bg }]}>
      <Text style={[styles.pillText, { color: TONES[tone].ink }]}>{label}</Text>
    </View>
  );
}
export function StatusPill({ status }: { status: string }) {
  const { t } = useT();
  const key = status.toUpperCase();
  return (
    <Pill
      label={t(`lm.status.${key}` as TranslationKey)}
      tone={STATUS_TONE[key] ?? 'quiet'}
    />
  );
}

export function Notice({
  tone = 'info',
  title,
  text,
  action,
}: {
  tone?: Tone;
  title: string;
  text?: string | null;
  action?: React.ReactNode;
}) {
  return (
    <View style={[styles.notice, { backgroundColor: TONES[tone].bg }]}>
      <Text style={[styles.noticeTitle, { color: TONES[tone].ink }]}>
        {title}
      </Text>
      {text ? <Text style={styles.noticeText}>{text}</Text> : null}
      {action}
    </View>
  );
}

export function Stats({
  items,
}: {
  items: Array<{ label: string; value: string; hint?: string }>;
}) {
  return (
    <View style={styles.stats}>
      {items.map(s => (
        <View key={s.label} style={styles.stat}>
          <Text style={styles.statLabel}>{s.label}</Text>
          <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
            {s.value}
          </Text>
          {s.hint ? <Text style={styles.meta}>{s.hint}</Text> : null}
        </View>
      ))}
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  busy,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'outline' | 'danger' | 'accent';
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const solid = kind === 'primary' || kind === 'accent';
  const ink = solid
    ? '#FFFFFF'
    : kind === 'danger'
    ? colors.error
    : colors.primary;
  return (
    <TouchableOpacity
      style={[
        styles.button,
        solid
          ? {
              backgroundColor:
                kind === 'accent' ? colors.secondary : colors.primary,
            }
          : { borderWidth: 1, borderColor: ink },
        (busy || disabled) && styles.disabled,
        style,
      ]}
      disabled={busy || disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(busy || disabled) }}
    >
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : (
        <Text style={[styles.buttonText, { color: ink }]}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

/** One choice out of a few, side by side. */
export function Segments<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segments}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            style={[styles.segment, on && styles.segmentOn]}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.segmentText, on && styles.segmentTextOn]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Any number of choices; wraps onto more lines. */
export function Chips({
  options,
  selected,
  onToggle,
}: {
  options: Array<{ value: string; label: string }>;
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <View style={styles.chips}>
      {options.map(o => {
        const on = selected.includes(o.value);
        return (
          <Pressable
            key={o.value}
            style={[styles.chip, on && styles.chipOn]}
            onPress={() => onToggle(o.value)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={o.label}
          >
            <Text style={[styles.chipText, on && styles.chipTextOn]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ───────────── Form fields ─────────────

export function Field({
  label,
  hint,
  error,
  value,
  onChange,
  inputRef,
  ...input
}: {
  label: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  inputRef?: (input: TextInput | null) => void;
} & Omit<TextInputProps, 'value' | 'onChange'>) {
  const number =
    input.keyboardType === 'decimal-pad' || input.keyboardType === 'number-pad';
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...input}
        ref={inputRef}
        accessibilityLabel={label}
        style={[
          styles.input,
          input.multiline && styles.inputMultiline,
          error ? styles.inputError : null,
        ]}
        value={value}
        // Some keyboards only offer a comma as the decimal key.
        onChangeText={text => onChange(number ? text.replace(/,/g, '.') : text)}
        placeholderTextColor={colors.placeholder}
      />
      <FieldNote error={error} hint={hint} />
    </View>
  );
}

function FieldNote({ error, hint }: { error?: string; hint?: string }) {
  return (
    <>
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {hint ? <Text style={styles.muted}>{hint}</Text> : null}
    </>
  );
}

export function SelectField({
  label,
  hint,
  error,
  value,
  options,
  onChange,
  searchable,
  compact,
}: {
  label: string;
  hint?: string;
  error?: string;
  value: string;
  options: Array<{ value: string; label: string; description?: string }>;
  onChange: (value: string) => void;
  searchable?: boolean;
  /** A small chip with no label shown, for settings inside a list card. */
  compact?: boolean;
}) {
  return (
    <View style={compact ? undefined : styles.field}>
      <Select
        label={label}
        labelStyle={styles.label}
        containerStyle={styles.noMargin}
        hideLabel={compact}
        triggerStyle={compact ? styles.chipSelect : undefined}
        triggerTextStyle={compact ? styles.chipSelectText : undefined}
        options={options}
        value={value}
        error={error}
        onChange={onChange}
        searchable={searchable}
      />
      {hint ? <Text style={styles.muted}>{hint}</Text> : null}
    </View>
  );
}

const TIMES = Array.from({ length: 48 }, (_, i) => {
  const time = `${String(Math.floor(i / 2)).padStart(2, '0')}:${
    i % 2 ? '30' : '00'
  }`;
  return { value: time, label: time };
});

/** A day and time as "2027-01-31T09:30", or empty. */
export function DateTimeField({
  label,
  hint,
  error,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useT();
  const [date = '', time = '00:00'] = value ? value.split('T') : [];
  const times = TIMES.some(o => o.value === time)
    ? TIMES
    : [{ value: time, label: time }, ...TIMES];
  return (
    <View style={styles.field}>
      <View style={styles.cardHead}>
        <Text style={[styles.label, styles.flex1]}>{label}</Text>
        {value ? (
          <TextLink label={t('lm.clear')} onPress={() => onChange('')} />
        ) : null}
      </View>
      <View style={styles.dateRow}>
        <DatePicker
          containerStyle={styles.datePart}
          placeholder={t('lm.chooseDate')}
          value={date}
          error={error ? ' ' : undefined}
          onChange={d => onChange(`${d}T${time}`)}
        />
        {value ? (
          <Select
            containerStyle={styles.timePart}
            placeholder={t('lm.time')}
            options={times}
            value={time}
            onChange={v => onChange(`${date}T${v}`)}
          />
        ) : null}
      </View>
      <FieldNote error={error} hint={hint} />
    </View>
  );
}

export function TextLink({
  label,
  onPress,
  danger,
  disabled,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      hitSlop={10}
      disabled={disabled}
      accessibilityRole="button"
    >
      <Text style={[styles.link, danger && { color: colors.error }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/** Picks a photo; `onChange` gets it as a data URL small enough to send (or '' to undo). */
export function ImageField({
  label,
  saved,
  value,
  onChange,
  onRemove,
}: {
  label: string;
  saved?: string | null;
  value?: string;
  onChange: (dataUrl: string) => void;
  onRemove?: () => void;
}) {
  const { t } = useT();
  const showToast = useToast(s => s.showToast);
  const [picking, setPicking] = useState(false);
  const uri = value || portalImage(saved);
  const pick = async () => {
    if (picking) return;
    setPicking(true);
    try {
      const res = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        includeBase64: true,
        maxWidth: 1000,
        maxHeight: 1000,
        quality: 0.8,
      });
      if (res.didCancel) return;
      const asset = res.assets?.[0];
      if (!asset?.base64) {
        showToast(res.errorMessage || t('lm.imageFailed'), 'error');
        return;
      }
      const type =
        asset.type === 'image/png' || asset.type === 'image/webp'
          ? asset.type
          : 'image/jpeg';
      onChange(`data:${type};base64,${asset.base64}`);
    } finally {
      setPicking(false);
    }
  };
  return (
    <View style={styles.imageRow}>
      <TouchableOpacity
        style={styles.imageBox}
        onPress={pick}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        {uri ? (
          <Image source={{ uri }} style={styles.image} />
        ) : (
          <ImagePlus size={22} color={colors.textMuted} />
        )}
      </TouchableOpacity>
      <View style={styles.flex1}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.muted}>{t('lm.imageHint')}</Text>
      </View>
      <View style={styles.imageLinks}>
        <TextLink label={t(uri ? 'lm.change' : 'lm.choose')} onPress={pick} />
        {uri && onRemove ? (
          <TextLink danger label={t('lm.remove')} onPress={onRemove} />
        ) : null}
      </View>
    </View>
  );
}

/** Colours to choose from, with the saved one kept when it is not in the list. */
export const CARD_COLORS = [
  '#0f766e',
  '#1d4ed8',
  '#7c3aed',
  '#be185d',
  '#b91c1c',
  '#c2410c',
  '#15803d',
  '#1f2937',
];
export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (color: string) => void;
}) {
  const list =
    !value || CARD_COLORS.includes(value)
      ? CARD_COLORS
      : [value, ...CARD_COLORS];
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        {list.map(color => (
          <TouchableOpacity
            key={color}
            onPress={() => onChange(color)}
            accessibilityRole="radio"
            accessibilityLabel={color}
            accessibilityState={{ selected: color === value }}
            style={[
              styles.swatch,
              { backgroundColor: color },
              color === value && styles.swatchOn,
            ]}
          />
        ))}
      </View>
    </View>
  );
}

export const ui = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  grow: { flexGrow: 1, flexBasis: '45%' },
  flex1: { flex: 1 },
});

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  gap12: { gap: 12 },
  center: { textAlign: 'center' },
  noMargin: { marginBottom: 0 },
  page: { flex: 1, backgroundColor: colors.surfaceMuted },
  top: { paddingHorizontal: 14, paddingTop: 14, gap: 10 },
  // The tab bar floats over the page, so the end needs room to scroll clear of it.
  body: { padding: 14, paddingBottom: 110, gap: 12 },
  formBody: { flexGrow: 1, backgroundColor: colors.surfaceMuted },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  skeleton: {
    height: 92,
    borderRadius: 16,
    backgroundColor: '#E3EAE8',
  },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 48, padding: 24 },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondaryLight,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    shadowColor: '#0B2B28',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1.5,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  chipSelect: {
    height: 34,
    borderWidth: 1,
    borderRadius: 17,
    paddingHorizontal: 12,
    borderColor: colors.border,
    backgroundColor: '#F4F7F6',
  },
  chipSelectText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  muted: { fontSize: 13, lineHeight: 18, color: '#5C6B68' },
  meta: { fontSize: 12, lineHeight: 17, color: colors.textMuted, marginTop: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
  },
  rowLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: 12,
  },
  rowTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
  },
  lineValue: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'right',
  },
  lineStrong: { fontSize: 18, fontWeight: '800' },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 11, fontWeight: '800' },
  notice: { borderRadius: 16, padding: 16, gap: 8 },
  noticeTitle: { fontSize: 15, fontWeight: '800' },
  noticeText: { fontSize: 13, lineHeight: 19, color: colors.text },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    gap: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  statLabel: { fontSize: 12, fontWeight: '600', color: '#5C6B68' },
  statValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  button: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 14, fontWeight: '800', textAlign: 'center' },
  disabled: { opacity: 0.55 },
  segments: {
    flexDirection: 'row',
    backgroundColor: '#E3EAE8',
    borderRadius: 12,
    padding: 4,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentOn: { backgroundColor: colors.surface },
  segmentText: { fontSize: 13, fontWeight: '700', color: '#5C6B68' },
  segmentTextOn: { color: colors.primary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.borderDark,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  chipTextOn: { color: '#FFFFFF' },
  field: { gap: 6 },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 0,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.borderDark,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  inputMultiline: {
    minHeight: 88,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  inputError: { borderColor: colors.error, borderWidth: 1.5 },
  error: { fontSize: 13, lineHeight: 18, color: colors.error },
  dateRow: { flexDirection: 'row', gap: 10 },
  datePart: { flex: 3, marginBottom: 0 },
  timePart: { flex: 2, marginBottom: 0 },
  link: { fontSize: 13, fontWeight: '800', color: colors.primary },
  imageRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  imageBox: {
    width: 60,
    height: 60,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  image: { width: '100%', height: '100%' },
  imageLinks: { gap: 10, alignItems: 'flex-end' },
  swatch: { width: 38, height: 38, borderRadius: 19 },
  swatchOn: { borderWidth: 3, borderColor: colors.secondary },
});
