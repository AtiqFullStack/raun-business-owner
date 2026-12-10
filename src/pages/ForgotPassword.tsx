import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';
import KeyboardWrapper from '../components/KeyboardWrapper';
import CommonHeader from '../components/CommonHeader';
import InputText from '../components/InputText';
import Button from '../components/Button';
import {
  isApiSuccess,
  useBusinessOwnerService,
} from '../services/businessOwnerService';
import { colors } from '../styles/theme';
import { useT } from '../i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'forgotPassword'>;
export default function ForgotPassword({ route, navigation }: Props) {
  const { t } = useT();
  const [email, setEmail] = useState(route.params?.email || '');
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [resendAt, setResendAt] = useState(0);
  const { forgotPassword, resetPassword, loading } = useBusinessOwnerService();
  const send = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrors({ email: t('login.emailInvalid') });
      return;
    }
    if (Date.now() < resendAt) {
      setError(t('forgot.waitMinute'));
      return;
    }
    setErrors({});
    setError('');
    setMessage('');
    try {
      const response = await forgotPassword(email.trim());
      if (!isApiSuccess(response.success))
        throw new Error(response.message || t('forgot.unableSend'));
      setSent(true);
      setOtp('');
      setResendAt(Date.now() + 60000);
      setMessage(response.message || t('forgot.checkEmail'));
    } catch (err: any) {
      setError(err?.message || t('forgot.unableSend'));
    }
  };
  const reset = async () => {
    const next: Record<string, string> = {};
    if (!/^\d{6}$/.test(otp)) next.otp = t('forgot.invalidOtp');
    if (password.length < 6) next.password = t('forgot.shortPwd');
    if (password !== confirm) next.confirm = t('forgot.mismatchPwd');
    setErrors(next);
    setError('');
    if (Object.keys(next).length) return;
    try {
      const response = await resetPassword({
        email: email.trim(),
        otp,
        password,
      });
      if (!isApiSuccess(response.success))
        throw new Error(response.message || t('forgot.unableReset'));
      setPassword('');
      setConfirm('');
      setOtp('');
      setDone(true);
      setMessage(t('forgot.resetSuccess'));
    } catch (err: any) {
      setError(err?.message || t('forgot.unableReset'));
    }
  };
  return (
    <KeyboardWrapper scroll>
      <CommonHeader
        title={t('forgot.title')}
        useSafeAreaTop
        left={
          <Text
            accessibilityRole="button"
            onPress={() => navigation.goBack()}
            style={{ color: colors.textLight, padding: 8 }}
          >
            {t('common.back')}
          </Text>
        }
      />
      <View style={styles.content}>
        <Text style={styles.copy}>
          {done ? t('forgot.doneCopy') : t('forgot.enterEmailCopy')}
        </Text>
        {!!message && (
          <Text accessibilityLiveRegion="polite" style={styles.copy}>
            {message}
          </Text>
        )}
        {!done && (
          <>
            <InputText
              label={t('login.emailLabel')}
              value={email}
              onChangeText={value => {
                setEmail(value);
                setErrors({});
                setError('');
              }}
              editable={!sent && !loading}
              autoCapitalize="none"
              keyboardType="email-address"
              error={errors.email}
            />
            {sent && (
              <>
                <InputText
                  label={t('forgot.resetCode')}
                  value={otp}
                  onChangeText={value => {
                    setOtp(value.replace(/\D/g, '').slice(0, 6));
                    setErrors(prev => ({ ...prev, otp: '' }));
                  }}
                  keyboardType="number-pad"
                  maxLength={6}
                  error={errors.otp}
                />
                <InputText
                  label={t('forgot.newPassword')}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  error={errors.password}
                />
                <InputText
                  label={t('forgot.confirmPassword')}
                  value={confirm}
                  onChangeText={setConfirm}
                  secureTextEntry
                  autoCapitalize="none"
                  error={errors.confirm}
                />
              </>
            )}
          </>
        )}
        {!!error && (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </Text>
        )}
        <Button
          title={
            done
              ? t('forgot.backToLogin')
              : sent
              ? t('forgot.resetPassword')
              : t('forgot.sendCode')
          }
          loading={loading}
          onPress={done ? () => navigation.goBack() : sent ? reset : send}
        />
        {sent && !done && (
          <>
            <Text
              accessibilityRole="button"
              disabled={loading}
              onPress={loading ? undefined : send}
              style={styles.link}
            >
              {t('forgot.resendCode')}
            </Text>
            <Text
              accessibilityRole="button"
              disabled={loading}
              onPress={
                loading
                  ? undefined
                  : () => {
                      setSent(false);
                      setError('');
                      setMessage('');
                      setErrors({});
                      setPassword('');
                      setConfirm('');
                    }
              }
              style={styles.link}
            >
              {t('forgot.diffEmail')}
            </Text>
          </>
        )}
      </View>
    </KeyboardWrapper>
  );
}
const styles = StyleSheet.create({
  content: { padding: 24, paddingBottom: 80, gap: 12 },
  copy: { color: colors.text, fontSize: 14, lineHeight: 22 },
  error: { color: colors.error, fontSize: 13, lineHeight: 20 },
  link: { color: colors.primary, paddingVertical: 12, textAlign: 'center' },
});
