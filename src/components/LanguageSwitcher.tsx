import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Globe } from 'lucide-react-native';
import { useT, type AppLanguage } from '../i18n';
import { colors } from '../styles/theme';

const LANG_OPTIONS: Array<{ code: AppLanguage; short: string; label: string }> = [
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'ms', short: 'BM', label: 'Bahasa Melayu' },
];

export function LanguagePill({
  light = false,
  style,
}: {
  light?: boolean;
  style?: ViewStyle;
}) {
  const { language, setLanguage } = useT();

  return (
    <View
      style={[
        styles.pillWrap,
        light ? styles.pillWrapLight : styles.pillWrapSolid,
        style,
      ]}
      accessibilityRole="radiogroup"
      accessibilityLabel="Language"
    >
      {LANG_OPTIONS.map(opt => {
        const active = language === opt.code;
        return (
          <Pressable
            key={opt.code}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            accessibilityLabel={opt.label}
            onPress={() => setLanguage(opt.code)}
            style={[
              styles.pillBtn,
              active &&
                (light ? styles.pillBtnActiveLight : styles.pillBtnActiveSolid),
            ]}
          >
            <Text
              style={[
                styles.pillText,
                light && styles.pillTextLight,
                active &&
                  (light
                    ? styles.pillTextActiveLight
                    : styles.pillTextActiveSolid),
              ]}
            >
              {opt.short}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function LanguageRow({
  showBorder = false,
}: {
  showBorder?: boolean;
}) {
  const { t, language, setLanguage } = useT();

  return (
    <View style={[styles.rowWrap, showBorder && styles.rowBorder]}>
      <View style={styles.rowLeft}>
        <View style={styles.rowIcon}>
          <Globe size={16} color={colors.primary} />
        </View>
        <View style={styles.rowTextWrap}>
          <Text style={styles.rowTitle}>{t('common.language')}</Text>
          <Text style={styles.rowSub}>
            {language === 'ms' ? t('common.malay') : t('common.english')}
          </Text>
        </View>
      </View>
      <View style={styles.segGroup}>
        {LANG_OPTIONS.map(opt => {
          const active = language === opt.code;
          return (
            <Pressable
              key={opt.code}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setLanguage(opt.code)}
              style={[styles.segBtn, active && styles.segBtnActive]}
            >
              <Text style={[styles.segText, active && styles.segTextActive]}>
                {opt.short}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pillWrap: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 2,
    borderWidth: 1,
  },
  pillWrapSolid: {
    backgroundColor: '#FFFFFF',
    borderColor: colors.border,
  },
  pillWrapLight: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderColor: 'rgba(255,255,255,0.28)',
  },
  pillBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillBtnActiveSolid: {
    backgroundColor: colors.primary,
  },
  pillBtnActiveLight: {
    backgroundColor: '#FFFFFF',
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
  },
  pillTextLight: {
    color: 'rgba(255,255,255,0.85)',
  },
  pillTextActiveSolid: {
    color: '#FFFFFF',
  },
  pillTextActiveLight: {
    color: colors.primary,
  },
  rowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.surface,
  },
  rowBorder: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  rowIcon: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextWrap: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  rowSub: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1,
  },
  segGroup: {
    flexDirection: 'row',
    borderRadius: 999,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 2,
    gap: 2,
  },
  segBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  segBtnActive: {
    backgroundColor: colors.primary,
  },
  segText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
  },
  segTextActive: {
    color: '#FFFFFF',
  },
});
