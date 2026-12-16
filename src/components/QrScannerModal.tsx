import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Camera, CameraType } from 'react-native-camera-kit';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../styles/theme';
import { useT } from '../i18n';

type PermissionState = 'checking' | 'granted' | 'denied';

async function ensureCameraPermission(): Promise<boolean> {
  // iOS: the camera view asks for access itself the first time it opens.
  if (Platform.OS !== 'android') return true;
  const perm = PermissionsAndroid.PERMISSIONS.CAMERA;
  if (await PermissionsAndroid.check(perm)) return true;
  const res = await PermissionsAndroid.request(perm);
  return res === PermissionsAndroid.RESULTS.GRANTED;
}

/**
 * Full-screen native QR scanner. Calls `onScanned` once with the first code it reads,
 * so a customer QR is never processed twice.
 */
export default function QrScannerModal({
  visible,
  onClose,
  onScanned,
}: {
  visible: boolean;
  onClose: () => void;
  onScanned: (code: string) => void;
}) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [permission, setPermission] = useState<PermissionState>('checking');
  const handledRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    handledRef.current = false;
    setPermission('checking');
    let cancelled = false;
    ensureCameraPermission()
      .then(ok => !cancelled && setPermission(ok ? 'granted' : 'denied'))
      .catch(() => !cancelled && setPermission('denied'));
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const handleRead = (value: string) => {
    const code = value.trim();
    if (!code || handledRef.current) return;
    handledRef.current = true;
    onScanned(code);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.screen}>
        {visible && permission === 'granted' ? (
          <Camera
            style={StyleSheet.absoluteFill}
            cameraType={CameraType.Back}
            scanBarcode
            showFrame
            laserColor={colors.secondary}
            frameColor="#FFFFFF"
            allowedBarcodeTypes={['qr']}
            scanThrottleDelay={1500}
            onReadCode={e => handleRead(e.nativeEvent.codeStringValue)}
            onError={() => setPermission('denied')}
          />
        ) : null}

        {permission === 'checking' ? (
          <View style={styles.center}>
            <ActivityIndicator color="#FFFFFF" />
          </View>
        ) : null}

        {permission === 'denied' ? (
          <View style={styles.center}>
            <Text style={styles.deniedTitle}>{t('scan.cameraDenied')}</Text>
            <Text style={styles.deniedText}>{t('scan.cameraDeniedHint')}</Text>
            <TouchableOpacity
              style={styles.settingsBtn}
              onPress={() => Linking.openSettings().catch(() => {})}
            >
              <Text style={styles.settingsText}>{t('scan.openSettings')}</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
          <Text style={styles.title}>{t('scan.pointCamera')}</Text>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityLabel={t('common.close')}
          >
            <X size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  topBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  title: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', flex: 1 },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  deniedTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  deniedText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  settingsBtn: {
    marginTop: 8,
    backgroundColor: colors.secondary,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  settingsText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
});
