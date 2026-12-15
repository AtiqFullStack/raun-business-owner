import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Linking,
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
import KeyboardWrapper from '../../components/KeyboardWrapper';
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
    var css = [
        'html, body { background: #F6F8F8 !important; overscroll-behavior: none; -webkit-tap-highlight-color: transparent; }',
        '.workspace-header, .portal-sidebar { display: none !important; }',
        '.portal-shell { background: #F6F8F8 !important; }',
        '.portal-content { padding-bottom: 96px !important; }',
        'body, button, a, label, h1, h2, h3, p, span, td, th { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }',
        'input, textarea, select { -webkit-user-select: text; user-select: text; }',
        '::-webkit-scrollbar { display: none; width: 0; height: 0; }',
        'html { -webkit-text-size-adjust: 100%; }'
      ].join('\\n');
    // At document start <head> may not exist yet: add the style as soon as it does,
    // so the web header and sidebar never flash before being hidden.
    var addStyle = function () {
      if (document.getElementById(styleId)) return true;
      var root = document.head || document.documentElement;
      if (!root) return false;
      var style = document.createElement('style');
      style.id = styleId;
      style.textContent = css;
      root.appendChild(style);
      return true;
    };
    if (!addStyle() && window.MutationObserver) {
      new MutationObserver(function (_, observer) {
        if (addStyle()) observer.disconnect();
      }).observe(document, { childList: true, subtree: true });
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
  const [ssoReady, setSsoReady] = useState(
    Boolean(hasMatchingLoyalty || !appToken),
  );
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
      ? `${portalUrl}/api/v1/auth/webview-sso?next=${encodeURIComponent(
          safePath,
        )}&lang=${language}${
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
  const lastSyncedUrl = useRef<string | null>(null);
  const progress = useRef(new Animated.Value(0)).current;
  // Full-screen loader only for the first paint; later page loads show a thin top bar.
  const [firstLoadDone, setFirstLoadDone] = useState(false);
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

  // Ask the page for its session once per URL (not on every navigation event).
  const syncSession = useCallback((url?: string) => {
    if (!url || url.includes('/login') || lastSyncedUrl.current === url) return;
    lastSyncedUrl.current = url;
    webRef.current?.injectJavaScript(SESSION_SYNC_SCRIPT);
  }, []);

  const reload = useCallback(() => {
    setErrorMsg(null);
    setLoading(true);
    lastSyncedUrl.current = null;
    webRef.current?.reload();
  }, []);

  // tel:, mailto:, WhatsApp and other app links open outside the WebView.
  const handleShouldStart = useCallback((request: { url: string }) => {
    if (/^(https?|about|data|blob):/i.test(request.url)) return true;
    Linking.openURL(request.url).catch(() => {});
    return false;
  }, []);

  useEffect(() => {
    Animated.timing(progress, {
      toValue: loading ? 0.15 : 1,
      duration: loading ? 120 : 220,
      useNativeDriver: false,
    }).start();
  }, [loading, progress]);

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
            onPress={reload}
            style={styles.headerBtn}
            accessibilityLabel={t('common.refresh')}
          >
            <RotateCw size={18} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />

      {!ssoReady ? (
        <View style={styles.webWrap}>
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        </View>
      ) : (
        <KeyboardWrapper androidOnly dismissOnTap={false}>
          <View style={styles.webWrap}>
            <WebViewBox
              key={`${language}:${safePath}:${ownerUserId ?? 'anon'}`}
              ref={webRef}
              source={initialSource}
              style={styles.webView}
              containerStyle={styles.webView}
              javaScriptEnabled
              domStorageEnabled
              sharedCookiesEnabled
              thirdPartyCookiesEnabled
              cacheEnabled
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
              pullToRefreshEnabled
              allowsBackForwardNavigationGestures
              setSupportMultipleWindows={false}
              androidLayerType="hardware"
              onShouldStartLoadWithRequest={handleShouldStart}
              onMessage={handleWebMessage}
              onNavigationStateChange={navState => {
                setCanGoBack(Boolean(navState.canGoBack));
                setHeaderTitle(titleFromUrl(navState.url, initialTitle, t));
                if (navState.url?.includes('/merchant/scan')) {
                  ensureCameraPermission().catch(() => {});
                }
                if (!navState.loading) syncSession(navState.url);
              }}
              onLoadStart={() => setLoading(true)}
              onLoadProgress={({ nativeEvent }) => {
                if (nativeEvent.progress < 1) {
                  progress.setValue(Math.max(0.15, nativeEvent.progress));
                }
              }}
              onLoadEnd={({ nativeEvent }) => {
                setLoading(false);
                setFirstLoadDone(true);
                syncSession(nativeEvent.url);
              }}
              onError={(e: { nativeEvent?: { description?: string } }) => {
                setLoading(false);
                setErrorMsg(
                  e.nativeEvent?.description || t('web.checkInternet'),
                );
              }}
              onHttpError={({ nativeEvent }) => {
                // Only a failed page (not an image or API call) replaces the screen.
                if (
                  nativeEvent.statusCode >= 500 &&
                  nativeEvent.url?.startsWith(portalUrl)
                ) {
                  setErrorMsg(t('web.checkInternet'));
                }
              }}
              // The OS killed the web process (low memory): reload instead of a blank screen.
              onRenderProcessGone={reload}
              onContentProcessDidTerminate={reload}
            />

            {loading && firstLoadDone ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.progressBar,
                  {
                    width: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0%', '100%'],
                    }),
                  },
                ]}
              />
            ) : null}

            {!firstLoadDone && !errorMsg ? (
              <View style={styles.loadingOverlay} pointerEvents="none">
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : null}

            {/* Kept over the WebView (not instead of it) so Try again can reload it. */}
            {errorMsg ? (
              <View style={[styles.loadingOverlay, styles.errorBox]}>
                <Text style={styles.errorTitle}>{t('web.unableLoad')}</Text>
                <Text style={styles.errorBody}>{errorMsg}</Text>
                <TouchableOpacity style={styles.retryBtn} onPress={reload}>
                  <Text style={styles.retryText}>{t('common.tryAgain')}</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        </KeyboardWrapper>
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
  webWrap: {
    flex: 1,
    position: 'relative',
    backgroundColor: colors.surfaceMuted,
  },
  webView: { flex: 1, backgroundColor: colors.surfaceMuted },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  progressBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.secondary,
  },
  errorBox: {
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
