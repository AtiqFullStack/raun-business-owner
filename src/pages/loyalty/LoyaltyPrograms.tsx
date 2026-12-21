import React, { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ChevronRight, Gift, Plus } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Empty,
  HeaderButton,
  LoyaltyPage,
  PageState,
  Segments,
  StatusPill,
} from '../../components/loyalty/ui';
import { useLoyaltyData } from '../../hooks/useLoyaltyData';
import { fetchPrograms } from '../../services/loyaltyManageService';
import { colors } from '../../styles/theme';
import { day, portalImage } from '../../utils/loyalty';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT, type TranslationKey } from '../../i18n';

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyPrograms'>;

export default function LoyaltyPrograms({ navigation }: Props) {
  const { t, language } = useT();
  const [tab, setTab] = useState<'current' | 'archived'>('current');
  const archived = tab === 'archived';
  const q = useLoyaltyData(() => fetchPrograms(archived), tab);
  const create = () => navigation.navigate('LoyaltyProgramForm');

  return (
    <LoyaltyPage
      title={t('web.path.programs')}
      onBack={navigation.goBack}
      refreshing={q.refreshing}
      onRefresh={q.refresh}
      right={
        <HeaderButton label={t('pf.newTitle')} icon={Plus} onPress={create} />
      }
      top={
        <Segments
          value={tab}
          onChange={setTab}
          options={[
            { value: 'current', label: t('lm.current') },
            { value: 'archived', label: t('lm.archived') },
          ]}
        />
      }
    >
      {!q.data ? (
        <PageState error={q.error} onRetry={q.refresh} />
      ) : q.data.items.length === 0 ? (
        <Empty
          icon={Gift}
          title={t(archived ? 'lm.prog.noArchived' : 'lm.prog.none')}
          text={archived ? undefined : t('lm.prog.noneText')}
          action={
            archived ? undefined : (
              <Button label={t('loyalty.createProgram')} onPress={create} />
            )
          }
        />
      ) : (
        q.data.items.map(p => {
          const upcoming =
            p.status === 'ACTIVE' &&
            p.startsAt &&
            new Date(p.startsAt).getTime() > Date.now();
          const color = p.color || colors.primary;
          const logo = portalImage(p.logoUrl);
          return (
            <TouchableOpacity
              key={p.id}
              style={styles.card}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={p.name}
              onPress={() =>
                navigation.navigate('LoyaltyProgramForm', { programId: p.id })
              }
            >
              <View style={[styles.stripe, { backgroundColor: color }]} />
              <View style={[styles.logo, { backgroundColor: color }]}>
                {logo ? (
                  <Image source={{ uri: logo }} style={styles.logoImage} />
                ) : (
                  <Text style={styles.initial}>
                    {p.name.charAt(0).toUpperCase()}
                  </Text>
                )}
              </View>
              <View style={styles.info}>
                <Text style={styles.name} numberOfLines={1}>
                  {p.name}
                </Text>
                <Text style={styles.meta}>
                  {t('loyalty.programMeta', {
                    type: t(`scan.type.${p.type}` as TranslationKey),
                    members: p.members,
                    rewards: p.rewards,
                  })}
                </Text>
                <View style={styles.status}>
                  <StatusPill status={upcoming ? 'SCHEDULED' : p.status} />
                  {upcoming || p.endsAt ? (
                    <Text style={styles.meta}>
                      {upcoming
                        ? t('lm.startsOn', { date: day(p.startsAt, language) })
                        : t('lm.endsOn', { date: day(p.endsAt, language) })}
                    </Text>
                  ) : null}
                </View>
              </View>
              <ChevronRight size={18} color={colors.placeholder} />
            </TouchableOpacity>
          );
        })
      )}
    </LoyaltyPage>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    paddingLeft: 18,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 6 },
  logo: {
    width: 46,
    height: 46,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: { width: '100%', height: '100%' },
  initial: { color: '#FFFFFF', fontSize: 19, fontWeight: '800' },
  info: { flex: 1, gap: 3 },
  name: { fontSize: 15, fontWeight: '800', color: colors.text },
  meta: { fontSize: 12, lineHeight: 17, color: '#5C6B68' },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 3,
  },
});
