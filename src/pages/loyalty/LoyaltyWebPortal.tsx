import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  WebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from 'react-native-webview';
import { ArrowLeft, RotateCw } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import CommonHeader from '../../components/CommonHeader';
import { ensureOwnerLoyaltySession } from '../../services/loyaltyService';
import { useAuth } from '../../store/useAuth';
import { useLoyaltyAuth } from '../../store/useLoyaltyAuth';
import { colors } from '../../styles/theme';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT, type AppLanguage, type TranslationKey } from '../../i18n';

type WebViewHandle = {
  reload: () => void;
  goBack: () => void;
  injectJavaScript: (script: string) => void;
};
const WebViewBox = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyWebPortal'>;

const SESSION_SYNC_SCRIPT = `
(function () {
  try {
    if (!window.ReactNativeWebView) return;
    if (window.location.pathname.indexOf('/login') === 0) return;
    fetch('/api/v1/auth/session', { credentials: 'include', cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.authenticated && d.token) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'RAUN_SESSION_SYNC',
            token: d.token,
            phone: d.phone || '',
            merchantId: d.merchantId || null
          }));
        }
      })
      .catch(function () {});
  } catch (e) {}
  true;
})();
`;

function buildNativeShellScript(language: AppLanguage): string {
  return `
(function () {
  try {
    document.cookie = 'raun_locale=${language}; path=/; max-age=31536000; SameSite=Lax';
    var meta = document.querySelector('meta[name="viewport"]');
    var content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
    if (meta) { meta.setAttribute('content', content); }
    else {
      meta = document.createElement('meta');
      meta.name = 'viewport';
      meta.content = content;
      document.head.appendChild(meta);
    }
    var styleId = 'raun-native-shell-css';
    if (!document.getElementById(styleId)) {
      var style = document.createElement('style');
      style.id = styleId;
      style.textContent = [
        'html, body { background: #F6F8F8 !important; overscroll-behavior: none; -webkit-tap-highlight-color: transparent; }',
        '.workspace-header, .portal-sidebar { display: none !important; }',
        '.portal-shell { background: #F6F8F8 !important; }',
        '.portal-content { padding-bottom: 96px !important; }',
        'body, button, a, label, h1, h2, h3, p, span, td, th { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }',
        'input, textarea, select { -webkit-user-select: text; user-select: text; }',
        '::-webkit-scrollbar { display: none; width: 0; height: 0; }'
      ].join('\\n');
      document.head.appendChild(style);
    }
  } catch (e) {}
})();
${SESSION_SYNC_SCRIPT}
`;
}

const PATH_TITLE_KEYS: Array<[string, TranslationKey]> = [
  ['/merchant/programs/new', 'web.path.newProgram'],
  ['/merchant/programs', 'web.path.programs'],
  ['/merchant/campaigns/new', 'web.path.newCampaign'],
  ['/merchant/campaigns', 'web.path.campaigns'],
  ['/merchant/customers', 'web.path.customers'],
  ['/merchant/transactions', 'web.path.transactions'],
  ['/merchant/analytics', 'web.path.analytics'],
  ['/merchant/staff', 'web.path.staff'],
  ['/merchant/branches', 'web.path.branches'],
  ['/merchant/subscription', 'web.path.subscription'],
  ['/merchant/settlement', 'web.path.settlement'],
  ['/merchant/notifications', 'web.path.notifications'],
  ['/merchant/settings', 'web.path.settings'],
  ['/merchant/scan', 'web.path.scan'],
  ['/merchant', 'web.path.workspace'],
];

function titleFromUrl(
  url: string | undefined,
  fallback: string,
  t: (k: TranslationKey) => string,
): string {
  if (!url) return fallback;
  try {
    const pathname = new URL(url).pathname;
    const match = PATH_TITLE_KEYS.find(([prefix]) =>
      pathname.startsWith(prefix),
    );
    return match ? t(match[1]) : fallback;
  } catch {
    return fallback;
  }
}

export default function LoyaltyWebPortal({ navigation, route }: Props) {
  const { t, language } = useT();
  const appToken = useAuth(state => state.token);
  const ownerUserId = useAuth(state => state.user?.id ?? null);
  const portalUrl = useLoyaltyAuth(state => state.portalUrl);
  const loyaltyToken = useLoyaltyAuth(state => state.loyaltyToken);
  const loyaltyOwnerId = useLoyaltyAuth(state => state.ownerUserId);
  const merchantId = useLoyaltyAuth(state => state.merchantId);
  const setLoyaltySession = useLoyaltyAuth(state => state.setLoyaltySession);
  const hasMatchingLoyalty = Boolean(
    loyaltyToken && (!ownerUserId || loyaltyOwnerId === ownerUserId),
  );
  const [ssoReady, setSsoReady] = useState(Boolean(hasMatchingLoyalty || !appToken));
  const path = route.params?.path ?? '/merchant';
  const safePath = path.startsWith('/') ? path : `/${path}`;
  const initialTitle = route.params?.title ?? t('loyalty.businessLoyalty');

  useEffect(() => {
    if (hasMatchingLoyalty || !appToken) {
      setSsoReady(true);
      return;
    }
    setSsoReady(false);
    let mounted = true;
    ensureOwnerLoyaltySession(appToken, language).finally(() => {
      if (mounted) setSsoReady(true);
    });
    return () => {
      mounted = false;
    };
  }, [hasMatchingLoyalty, appToken, language]);

  // Freeze initial WebView request source per screen/locale/owner so WebView -> Native
  // session sync does not force-reload the page the user is actively viewing.
  const initialSource = useMemo(() => {
    const store = useLoyaltyAuth.getState();
    const activeToken =
      store.loyaltyToken && (!ownerUserId || store.ownerUserId === ownerUserId)
        ? store.loyaltyToken
        : null;
    const directSeparator = safePath.includes('?') ? '&' : '?';
    const uri = activeToken
      ? `${portalUrl}/api/v1/auth/webview-sso?next=${encodeURIComponent(safePath)}&lang=${language}${
          merchantId ? `&merchantId=${encodeURIComponent(merchantId)}` : ''
        }`
      : `${portalUrl}${safePath}${directSeparator}lang=${language}`;
    const headers = {
      'ngrok-skip-browser-warning': 'true',
      'X-Locale': language,
      'Accept-Language':
        language === 'ms' ? 'ms-MY,ms;q=0.9,en;q=0.8' : 'en-US,en;q=0.9',
      ...(activeToken
        ? {
            Authorization: `Bearer ${activeToken}`,
            'X-Session-Token': activeToken,
          }
        : {}),
      ...(merchantId ? { 'X-Merchant-Id': merchantId } : {}),
    };
    return { uri, headers };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portalUrl, safePath, language, ownerUserId, ssoReady]);

  const nativeShellScript = buildNativeShellScript(language);

  const handleWebMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data) as {
          type?: string;
          token?: string;
          phone?: string;
          merchantId?: string | null;
        };
        if (msg?.type === 'RAUN_SESSION_SYNC' && msg.token) {
          const current = useLoyaltyAuth.getState();
          const nextMerchantId =
            msg.merchantId !== undefined ? msg.merchantId : current.merchantId;
          if (
            current.loyaltyToken !== msg.token ||
            current.merchantId !== nextMerchantId ||
            (msg.phone && current.loyaltyPhone !== msg.phone)
          ) {
            setLoyaltySession({
              token: msg.token,
              phone: msg.phone || current.loyaltyPhone || '',
              merchantId: nextMerchantId,
              ownerUserId: ownerUserId ?? current.ownerUserId,
            });
          }
        }
      } catch {
        // Ignore non-JSON or unrelated postMessage payloads.
      }
    },
    [setLoyaltySession, ownerUserId],
  );

  const webRef = useRef<WebViewHandle | null>(null);
  const cameraAskedRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [canGoBack, setCanGoBack] = useState(false);
  const [headerTitle, setHeaderTitle] = useState(initialTitle);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const ensureCameraPermission = useCallback(async () => {
    if (Platform.OS !== 'android' || cameraAskedRef.current) return;
    cameraAskedRef.current = true;
    try {
      const hasPermission = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.CAMERA,
      );
      if (!hasPermission) {
        await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
      }
    } catch {
      // Fall through: WebView/manual code entry handles denied permissions.
    }
  }, []);

  useEffect(() => {
    if (safePath.startsWith('/merchant/scan')) {
      ensureCameraPermission().catch(() => {});
    }
  }, [ensureCameraPermission, safePath]);

  const handleBack = useCallback(() => {
    if (canGoBack && webRef.current) {
      webRef.current.goBack();
      return true;
    }
    navigation.goBack();
    return true;
  }, [canGoBack, navigation]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleBack);
    return () => sub.remove();
  }, [handleBack]);

  return (
    <View style={styles.screen}>
      <CommonHeader
        useSafeAreaTop
        title={headerTitle}
        subtitle={t('web.subtitle')}
        left={
          <TouchableOpacity
            onPress={handleBack}
            style={styles.headerBtn}
            accessibilityLabel={t('common.back')}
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
            accessibilityLabel={t('common.refresh')}
          >
            <RotateCw size={18} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />

      {errorMsg ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorTitle}>{t('web.unableLoad')}</Text>
          <Text style={styles.errorBody}>{errorMsg}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => {
              setErrorMsg(null);
              setLoading(true);
              webRef.current?.reload();
            }}
          >
            <Text style={styles.retryText}>{t('common.tryAgain')}</Text>
          </TouchableOpacity>
        </View>
      ) : !ssoReady ? (
        <View style={styles.webWrap}>
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        </View>
      ) : (
        <View style={styles.webWrap}>
          <WebViewBox
            key={`${language}:${safePath}:${ownerUserId ?? 'anon'}`}
            ref={webRef}
            source={initialSource}
            style={styles.webView}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
            injectedJavaScriptBeforeContentLoaded={nativeShellScript}
            injectedJavaScript={nativeShellScript}
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            bounces={false}
            overScrollMode="never"
            scalesPageToFit={false}
            setBuiltInZoomControls={false}
            textZoom={100}
            allowsBackForwardNavigationGestures
            onMessage={handleWebMessage}
            onNavigationStateChange={navState => {
              setCanGoBack(Boolean(navState.canGoBack));
              setHeaderTitle(titleFromUrl(navState.url, initialTitle, t));
              if (navState.url?.includes('/merchant/scan')) {
                ensureCameraPermission().catch(() => {});
              }
              if (
                !navState.loading &&
                navState.url &&
                !navState.url.includes('/login')
              ) {
                webRef.current?.injectJavaScript(SESSION_SYNC_SCRIPT);
              }
            }}
            onLoadStart={() => setLoading(true)}
            onLoadEnd={() => {
              setLoading(false);
              webRef.current?.injectJavaScript(SESSION_SYNC_SCRIPT);
            }}
            onError={(e: { nativeEvent?: { description?: string } }) => {
              setLoading(false);
              setErrorMsg(
                e.nativeEvent?.description || t('web.checkInternet'),
              );
            }}
          />
          {loading ? (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : null}
        </View>
      )}
    </View>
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
  webWrap: { flex: 1, position: 'relative', backgroundColor: colors.surfaceMuted },
  webView: { flex: 1, backgroundColor: colors.surfaceMuted },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  errorBox: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.surfaceMuted,
  },
  errorTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  errorBody: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  retryBtn: {
    marginTop: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});
