import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BellOff, CheckCheck } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Empty,
  HeaderButton,
  LoyaltyPage,
  PageState,
} from '../../components/loyalty/ui';
import { useLoyaltyAction, useLoyaltyData } from '../../hooks/useLoyaltyData';
import {
  fetchNotices,
  markNoticesRead,
  type OwnerNotice,
} from '../../services/loyaltyManageService';
import { colors } from '../../styles/theme';
import { dayTime, loyaltyScreenFor } from '../../utils/loyalty';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT } from '../../i18n';

type Props = NativeStackScreenProps<
  LoyaltyStackParamList,
  'LoyaltyNotifications'
>;

export default function LoyaltyNotifications({ navigation }: Props) {
  const { t, language } = useT();
  const q = useLoyaltyData(fetchNotices);
  const { run } = useLoyaltyAction();
  const markAll = async () => {
    if (await run(markNoticesRead)) q.reload();
  };
  const open = (n: OwnerNotice) => {
    const target = loyaltyScreenFor(n.link);
    if (target)
      (navigation.navigate as any)(target.name, (target as any).params);
  };

  return (
    <LoyaltyPage
      title={t('web.path.notifications')}
      onBack={navigation.goBack}
      refreshing={q.refreshing}
      onRefresh={q.refresh}
      right={
        q.data?.unread ? (
          <HeaderButton
            label={t('lm.notif.markAll')}
            icon={CheckCheck}
            onPress={markAll}
          />
        ) : undefined
      }
    >
      {!q.data ? (
        <PageState error={q.error} onRetry={q.refresh} />
      ) : q.data.items.length === 0 ? (
        <Empty
          icon={BellOff}
          title={t('lm.notif.none')}
          text={t('lm.notif.noneText')}
        />
      ) : (
        q.data.items.map(n => (
          <TouchableOpacity
            key={n.id}
            style={[styles.item, !n.read && styles.unread]}
            disabled={!loyaltyScreenFor(n.link)}
            onPress={() => open(n)}
            accessibilityRole="button"
            accessibilityLabel={n.title}
          >
            <View style={[styles.dot, n.read && styles.dotRead]} />
            <View style={styles.text}>
              <Text style={styles.title}>{n.title}</Text>
              <Text style={styles.body}>{n.body}</Text>
              <Text style={styles.time}>{dayTime(n.createdAt, language)}</Text>
            </View>
          </TouchableOpacity>
        ))
      )}
    </LoyaltyPage>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  unread: { backgroundColor: '#EEF8F6', borderColor: '#B9DCD6' },
  dot: {
    width: 8,
    height: 8,
    marginTop: 6,
    borderRadius: 4,
    backgroundColor: colors.secondary,
  },
  dotRead: { backgroundColor: 'transparent' },
  text: { flex: 1, gap: 3 },
  title: { fontSize: 14, fontWeight: '800', color: colors.text },
  body: { fontSize: 13, lineHeight: 19, color: '#5C6B68' },
  time: { fontSize: 12, color: colors.textMuted },
});
