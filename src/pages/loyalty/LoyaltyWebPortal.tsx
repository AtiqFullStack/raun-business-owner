import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { WebView, type WebViewProps } from 'react-native-webview';
import { ArrowLeft, RotateCw } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import CommonHeader from '../../components/CommonHeader';
import { useLoyaltyAuth } from '../../store/useLoyaltyAuth';
import { colors } from '../../styles/theme';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';

type WebViewHandle = { reload: () => void };
const WebViewBox = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyWebPortal'>;

export default function LoyaltyWebPortal({ navigation, route }: Props) {
  const portalUrl = useLoyaltyAuth(state => state.portalUrl);
  const loyaltyToken = useLoyaltyAuth(state => state.loyaltyToken);
  const merchantId = useLoyaltyAuth(state => state.merchantId);
  const path = route.params?.path ?? '/merchant';
  const safePath = path.startsWith('/') ? path : `/${path}`;
  const title = route.params?.title ?? 'Loyalty Web Portal';
  const targetUrl = loyaltyToken
    ? `${portalUrl}/api/v1/auth/webview-sso?next=${encodeURIComponent(safePath)}${
        merchantId ? `&merchantId=${encodeURIComponent(merchantId)}` : ''
      }`
    : `${portalUrl}${safePath}`;
  const requestHeaders = {
    'ngrok-skip-browser-warning': 'true',
    ...(loyaltyToken
      ? {
          Authorization: `Bearer ${loyaltyToken}`,
          'X-Session-Token': loyaltyToken,
        }
      : {}),
    ...(merchantId ? { 'X-Merchant-Id': merchantId } : {}),
  };
  const webRef = useRef<WebViewHandle | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  return (
    <View style={styles.screen}>
      <CommonHeader
        useSafeAreaTop
        title={title}
        subtitle={portalUrl.replace(/^https?:\/\//, '')}
        left={
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.headerBtn}
            accessibilityLabel="Back"
          >
            <ArrowLeft size={20} color="#FFFFFF" />
          </TouchableOpacity>
        }
        right={
          <TouchableOpacity
            onPress={() => {
              setErrorMsg(null);
              webRef.current?.reload();
            }}
            style={styles.headerBtn}
            accessibilityLabel="Reload"
          >
            <RotateCw size={18} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />

      {errorMsg ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorTitle}>Unable to load portal</Text>
          <Text style={styles.errorBody}>{errorMsg}</Text>
          <Text style={styles.errorHint}>URL: {targetUrl}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => {
              setErrorMsg(null);
              setLoading(true);
              webRef.current?.reload();
            }}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.webWrap}>
          <WebViewBox
            ref={webRef}
            source={{
              uri: targetUrl,
              headers: requestHeaders,
            }}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            onLoadStart={() => setLoading(true)}
            onLoadEnd={() => setLoading(false)}
            onError={(e: { nativeEvent?: { description?: string } }) => {
              setLoading(false);
              setErrorMsg(
                e.nativeEvent?.description ||
                'Check that the Loyalty web portal is running.',
              );
            }}
          />
          {loading ? (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.screen },
  headerBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  webWrap: { flex: 1, position: 'relative' },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  errorBox: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  errorTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  errorBody: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  errorHint: { fontSize: 11, color: colors.placeholder },
  retryBtn: {
    marginTop: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});
