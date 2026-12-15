import {
  Keyboard,
  KeyboardAvoidingView,
  KeyboardEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import React, { useEffect, useRef, useState } from 'react';
import theme from '../styles/theme';

// Space kept between the focused input and the top of the keyboard.
const INPUT_GAP = 24;

/**
 * Keeps inputs above the keyboard.
 *
 * iOS: KeyboardAvoidingView with padding.
 * Android: the app targets SDK 36, so on Android 15+ the window is edge-to-edge
 * and `adjustResize` no longer shrinks it. We measure how much of this view
 * the keyboard covers and pad the bottom by that amount (0 on older Android,
 * where the window still resizes), then scroll the focused input into view.
 */
export default function KeyboardWrapper({
  children,
  scroll = false,
  keyboardVerticalOffset = 0,
  dismissOnTap = true,
  scrollResetKey,
  androidOnly = false,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  keyboardVerticalOffset?: number;
  dismissOnTap?: boolean;
  scrollResetKey?: string | number;
  /** Skip the iOS padding, e.g. for a WebView, which moves its own inputs on iOS. */
  androidOnly?: boolean;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const containerRef = useRef<View>(null);
  const scrollY = useRef(0);
  const [androidInset, setAndroidInset] = useState(0);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    scrollY.current = 0;
  }, [scrollResetKey]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const scrollFocusedInputIntoView = (keyboardTop: number) => {
      const input = TextInput.State.currentlyFocusedInput?.();
      if (!input || !scrollRef.current) return;
      input.measureInWindow((_x, y, _w, height) => {
        const overlap = y + height + INPUT_GAP - keyboardTop;
        if (overlap > 0) {
          scrollRef.current?.scrollTo({
            y: scrollY.current + overlap,
            animated: true,
          });
        }
      });
    };

    const onShow = (event: KeyboardEvent) => {
      const keyboardTop = event.endCoordinates.screenY;
      const keyboardHeight = event.endCoordinates.height;
      containerRef.current?.measureInWindow((_x, y, _w, height) => {
        const covered = Math.max(0, Math.min(keyboardHeight, y + height - keyboardTop));
        setAndroidInset(covered);
        // Wait for the padding to lay out before scrolling.
        requestAnimationFrame(() =>
          requestAnimationFrame(() => scrollFocusedInputIntoView(keyboardTop)),
        );
      });
    };
    const onHide = () => setAndroidInset(0);

    const showSub = Keyboard.addListener('keyboardDidShow', onShow);
    const hideSub = Keyboard.addListener('keyboardDidHide', onHide);
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = event.nativeEvent.contentOffset.y;
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={keyboardVerticalOffset}
      enabled={Platform.OS === 'ios' && !androidOnly}
      style={styles.container}
    >
      <View
        ref={containerRef}
        collapsable={false}
        style={[styles.container, { paddingBottom: androidInset }]}
      >
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            style={styles.inner}
            contentContainerStyle={styles.scrollContent}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={16}
          >
            {children}
          </ScrollView>
        ) : (
          <View
            style={styles.inner}
            onTouchEnd={
              dismissOnTap
                ? event => {
                    if (event.target === event.currentTarget) Keyboard.dismiss();
                  }
                : undefined
            }
          >
            {children}
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  inner: { flex: 1, backgroundColor: theme.colors.surface },
  scrollContent: { flexGrow: 1, backgroundColor: theme.colors.surface },
});
