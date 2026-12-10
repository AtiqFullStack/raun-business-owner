import { StyleSheet, Text, View } from 'react-native';
import React from 'react';
import { colors } from '../styles/theme';
import Logo from '../assets/svg/Code/Logo';
import { RstSvg } from '../assets/svg';
import { vw } from '../utils/responsive';
import Button from '../components/Button';
import PartnerSvg from '../assets/svg/Code/PartnerSvg';
import { storage } from '../utils/storage';
import { navigate } from '../navigation/navigationRef';
import { useT } from '../i18n';
import { LanguagePill } from '../components/LanguageSwitcher';

export default function GetStarted() {
  const { t } = useT();
  return (
    <View style={styles.container}>
      <View style={styles.langBar}>
        <LanguagePill />
      </View>
      <View>
        <Logo />
      </View>

      <View style={{ marginVertical: 25 }}>
        <PartnerSvg />
      </View>
      <View
        style={{
          width: 328,
          alignSelf: 'center',
        }}
      >
        <Text style={[styles.text, { color: colors.text }]}>
          {t('getStarted.title')}
        </Text>
        <Text
          style={[
            styles.text,
            {
              color: colors.textMuted,
              fontSize: 14,
              fontWeight: '400',
              lineHeight: 16,
              marginTop: 8,
            },
          ]}
        >
          {t('getStarted.line1')}
        </Text>
        <Text
          style={[
            styles.text,
            {
              color: colors.textMuted,
              fontSize: 14,
              fontWeight: '400',
              lineHeight: 16,
            },
          ]}
        >
          {t('getStarted.line2')}
        </Text>
      </View>

      <View
        style={{
          marginTop: 40,
        }}
      >
        <RstSvg />
      </View>
      <Button
        title={t('getStarted.cta')}
        onPress={async () => {
          await storage.setItem('showGetStarted', 'false');
          navigate('login');
        }}
        style={{
          width: vw(85),
          backgroundColor: colors.primary,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.screen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBar: {
    position: 'absolute',
    top: 20,
    right: 20,
  },
  text: {
    fontSize: 25,
    fontWeight: '700',
    lineHeight: 36,
    letterSpacing: 0.38,
    textAlign: 'center',
  },
});