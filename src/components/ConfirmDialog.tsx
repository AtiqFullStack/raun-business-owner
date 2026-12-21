import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CircleAlert, Info, TriangleAlert } from 'lucide-react-native';
import { colors } from '../styles/theme';
import { useConfirm } from '../store/useConfirm';
import { useT } from '../i18n';

const TONES = {
  danger: { icon: TriangleAlert, ink: colors.error, soft: colors.errorSoft },
  primary: {
    icon: CircleAlert,
    ink: colors.primary,
    soft: colors.primaryLight,
  },
  info: { icon: Info, ink: colors.primary, soft: colors.primaryLight },
} as const;

/** Mounted once near the app root; shows what `confirm()` / `notice()` ask. */
export default function ConfirmDialog() {
  const { t } = useT();
  const request = useConfirm(s => s.request);
  const answer = useConfirm(s => s.answer);
  // Keep the last question on screen while the dialog fades out.
  const [shown, setShown] = useState(request);
  useEffect(() => {
    if (request) setShown(request);
  }, [request]);

  if (!shown) return null;
  const tone = TONES[shown.tone ?? 'primary'];
  const Icon = tone.icon;
  const single = shown.cancelLabel === null;
  const cancel = () => answer(false);

  return (
    <Modal
      visible={Boolean(request)}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={cancel}
      onDismiss={() => setShown(null)}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={cancel}
          accessibilityLabel={t('common.cancel')}
        />
        <View style={styles.card} accessibilityRole="alert">
          <View style={[styles.icon, { backgroundColor: tone.soft }]}>
            <Icon size={24} color={tone.ink} />
          </View>
          <Text style={styles.title}>{shown.title}</Text>
          {shown.message ? (
            <Text style={styles.message}>{shown.message}</Text>
          ) : null}
          <View style={styles.buttons}>
            {single ? null : (
              <TouchableOpacity
                style={[styles.button, styles.cancel]}
                onPress={cancel}
                accessibilityRole="button"
              >
                <Text style={styles.cancelText}>
                  {shown.cancelLabel ?? t('common.cancel')}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.button, { backgroundColor: tone.ink }]}
              onPress={() => answer(true)}
              accessibilityRole="button"
            >
              <Text style={styles.confirmText}>
                {shown.confirmLabel ??
                  t(single ? 'common.ok' : 'common.continue')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(8, 24, 22, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingTop: 24,
    paddingHorizontal: 20,
    paddingBottom: 18,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  icon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5C6B68',
    textAlign: 'center',
    marginTop: 8,
  },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 22, width: '100%' },
  button: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  cancel: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FFFFFF',
  },
  cancelText: { fontSize: 15, fontWeight: '700', color: colors.text },
  confirmText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
});
