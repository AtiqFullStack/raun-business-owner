import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import KeyboardWrapper from '../components/KeyboardWrapper';
import CommonHeader from '../components/CommonHeader';
import { useOwnerNotifications } from '../store/useOwnerNotifications';
import { openDemandNotification } from '../services/demandNotificationNavigation';
import { useT } from '../i18n';
export default function OwnerNotifications() {
  const { t, language } = useT();
  const items = useOwnerNotifications(state => state.items);
  return (
    <KeyboardWrapper>
      <CommonHeader title={t('notif.title')} />
      <FlatList
        data={items}
        keyExtractor={item => item.key}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => openDemandNotification(item)}
            style={styles.card}
          >
            <Text style={styles.title}>
              {item.title || t('notif.bookingUpdate')}
            </Text>
            <Text style={styles.body}>{item.body}</Text>
            <Text style={styles.time}>
              {new Date(item.receivedAt).toLocaleString(
                language === 'ms' ? 'ms-MY' : 'en-US',
              )}
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.body}>{t('notif.empty')}</Text>
          </View>
        }
      />
    </KeyboardWrapper>
  );
}
const styles = StyleSheet.create({
  list: { padding: 18, paddingBottom: 110, gap: 12 },
  card: {
    borderWidth: 1,
    borderColor: '#DFEEE7',
    borderRadius: 8,
    padding: 16,
    gap: 8,
  },
  title: { color: '#164C48', fontSize: 14, fontWeight: '700' },
  body: { color: '#7B8C81', fontSize: 12, lineHeight: 19 },
  time: { color: '#99A59D', fontSize: 10 },
  empty: { alignItems: 'center', paddingVertical: 80 },
});
