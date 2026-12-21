import React, { useEffect, useRef, useState } from 'react';
import { Share, StyleSheet, TextInput, View } from 'react-native';
import AddressField from '../../components/loyalty/AddressField';
import Svg, { Path, Rect } from 'react-native-svg';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Card,
  Chips,
  Field,
  Group,
  ImageField,
  LoyaltyPage,
  PageState,
  SelectField,
  ui,
} from '../../components/loyalty/ui';
import { useLoyaltyAction, useLoyaltyData } from '../../hooks/useLoyaltyData';
import {
  fetchBusinessProfile,
  sendBusinessProfile,
  type BusinessProfile,
} from '../../services/loyaltyManageService';
import type { FormFields } from '../../services/loyaltyService';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT, type TranslationKey } from '../../i18n';
import { confirmThen } from '../../store/useConfirm';

type Props = NativeStackScreenProps<
  LoyaltyStackParamList,
  'LoyaltyBusinessProfile'
>;

const ORDER = ['name', 'description', 'phone', 'email'];

/** The shop QR customers join with, and the details they see. */
export default function LoyaltyBusinessProfile({ navigation }: Props) {
  const { t } = useT();
  const q = useLoyaltyData(fetchBusinessProfile);
  const { busy, run } = useLoyaltyAction();
  const [fields, setFields] = useState<FormFields | null>(null);
  const [subTypes, setSubTypes] = useState<string[]>([]);
  const [logo, setLogo] = useState('');
  const [errors, setErrors] = useState<FormFields>({});
  const inputs = useRef<Record<string, TextInput | null>>({});
  const p = q.data;

  const fill = (saved: BusinessProfile) => {
    setFields(saved.fields);
    setSubTypes(saved.subTypes);
    setLogo('');
  };
  // Coming back to this page reads it again; what was typed must not be replaced by that.
  const filled = useRef(false);
  useEffect(() => {
    if (!p || filled.current) return;
    filled.current = true;
    fill(p);
  }, [p]);

  const set = (patch: FormFields) => {
    setFields(old => old && { ...old, ...patch });
    setErrors(old => ({
      ...old,
      ...Object.fromEntries(Object.keys(patch).map(k => [k, ''])),
    }));
  };
  const save = async () => {
    if (!fields) return;
    setErrors({});
    const r = await run(
      () =>
        sendBusinessProfile({
          action: 'save',
          fields,
          subTypes,
          ...(logo ? { images: { logo } } : {}),
        }),
      errs => {
        setErrors(errs);
        inputs.current[ORDER.find(k => errs[k]) ?? '']?.focus();
      },
    );
    if (!r) return;
    q.setData(r);
    fill(r);
  };
  const newQr = () =>
    confirmThen(
      {
        title: t('lm.biz.newQr'),
        message: t('lm.biz.newQrAsk'),
        confirmLabel: t('lm.biz.newQr'),
        tone: 'danger',
      },
      async () => {
        const r = await run(() => sendBusinessProfile({ action: 'newQr' }));
        if (r) q.setData(r);
      },
    );

  const category = p?.categories.find(c => c.id === fields?.categoryId);
  const text = (key: string, label: TranslationKey, extra: object = {}) => (
    <Field
      key={key}
      label={t(label)}
      value={fields?.[key] ?? ''}
      error={errors[key]}
      onChange={v => set({ [key]: v })}
      inputRef={el => {
        inputs.current[key] = el;
      }}
      {...extra}
    />
  );

  return (
    <LoyaltyPage
      form={Boolean(fields)}
      title={t('loyalty.profileQr')}
      onBack={navigation.goBack}
    >
      {!p || !fields ? (
        <PageState error={q.error} onRetry={q.refresh} />
      ) : (
        <>
          <Card title={t('lm.biz.qrTitle')} note={t('lm.biz.qrText')}>
            <View
              style={styles.qr}
              accessible
              accessibilityRole="image"
              accessibilityLabel={t('lm.biz.qrTitle')}
            >
              {/* A quiet margin of 2 modules, or scanners cannot find the code. */}
              <Svg
                width={220}
                height={220}
                viewBox={`-2 -2 ${p.join.size + 4} ${p.join.size + 4}`}
              >
                <Rect
                  x={-2}
                  y={-2}
                  width={p.join.size + 4}
                  height={p.join.size + 4}
                  fill="#FFFFFF"
                />
                <Path d={p.join.path} fill="#0F172A" />
              </Svg>
            </View>
            <View style={ui.buttons}>
              <Button
                style={ui.grow}
                label={t('lm.biz.shareLink')}
                onPress={() => {
                  Share.share({
                    message: `${t('lm.biz.shareText', {
                      name: p.fields.name,
                    })}\n${p.join.url}`,
                  }).catch(() => undefined);
                }}
              />
              <Button
                style={ui.grow}
                kind="outline"
                disabled={busy}
                label={t('lm.biz.newQr')}
                onPress={newQr}
              />
            </View>
          </Card>

          <Card title={t('lm.biz.details')}>
            <ImageField
              label={t('lm.biz.logo')}
              saved={p.logoUrl}
              value={logo}
              onChange={setLogo}
            />
            {text('name', 'lm.biz.name', { maxLength: 80 })}
            <SelectField
              searchable
              label={t('lm.biz.category')}
              value={fields.categoryId}
              error={errors.categoryId}
              options={p.categories.map(c => ({ value: c.id, label: c.name }))}
              onChange={categoryId => {
                // Sub types belong to one category, so a new one starts with none chosen.
                if (categoryId !== fields.categoryId) setSubTypes([]);
                set({ categoryId, subTypes: '' });
              }}
            />
            {category?.subTypes.length ? (
              <Group
                title={category.subTypeLabel || t('lm.biz.subTypes')}
                error={errors.subTypes}
              >
                <Chips
                  selected={subTypes}
                  options={category.subTypes.map(s => ({ value: s, label: s }))}
                  onToggle={s => {
                    setSubTypes(old =>
                      old.includes(s) ? old.filter(x => x !== s) : [...old, s],
                    );
                    setErrors(old => ({ ...old, subTypes: '' }));
                  }}
                />
              </Group>
            ) : null}
            {text('description', 'pf.description', {
              maxLength: 600,
              multiline: true,
            })}
            {text('phone', 'lm.phone', {
              maxLength: 30,
              keyboardType: 'phone-pad',
            })}
            {text('email', 'lm.email', {
              maxLength: 120,
              keyboardType: 'email-address',
              autoCapitalize: 'none',
            })}
            <AddressField fields={fields} errors={errors} onChange={set} />
          </Card>
          <Button busy={busy} label={t('pf.save')} onPress={save} />
        </>
      )}
    </LoyaltyPage>
  );
}

const styles = StyleSheet.create({ qr: { alignItems: 'center' } });
