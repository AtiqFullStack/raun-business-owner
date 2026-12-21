import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MapPin } from 'lucide-react-native';
import { Field } from './ui';
import {
  useOwnerPlacesService,
  type PlaceSuggestion,
} from '../../services/ownerPlacesService';
import type { FormFields } from '../../services/loyaltyService';
import { colors } from '../../styles/theme';
import { useT } from '../../i18n';

/**
 * Address and district. Typing an address suggests places from Google; choosing one fills both
 * and sets the map position. Both can also be typed by hand, so saving works when Google does not.
 */
export default function AddressField({
  fields,
  errors,
  onChange,
}: {
  fields: FormFields;
  errors: FormFields;
  onChange: (patch: FormFields) => void;
}) {
  const { t } = useT();
  const { search, details } = useOwnerPlacesService();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<PlaceSuggestion[] | null>(null);
  // Why the search failed, or null when it works.
  const [failed, setFailed] = useState<string | null>(null);
  const session = useRef('');
  const request = useRef(0);

  useEffect(() => {
    const input = query.trim();
    if (input.length < 3) return undefined;
    const id = ++request.current;
    const timer = setTimeout(async () => {
      if (!session.current)
        session.current =
          Math.random().toString(36).slice(2) + Date.now().toString(36);
      try {
        const rows = await search(input, session.current, 'address');
        if (id !== request.current) return;
        setFound(rows);
        setFailed(null);
      } catch (err) {
        if (id !== request.current) return;
        setFound(null);
        setFailed((err as { message?: string })?.message ?? '');
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [query, search]);
  useEffect(
    () => () => {
      request.current += 1;
    },
    [],
  );

  const close = () => {
    request.current += 1; // a late answer must not open the list again
    setFound(null);
  };
  const pick = async (row: PlaceSuggestion) => {
    close();
    const id = request.current;
    try {
      const place = await details(row.placeId, session.current);
      if (id !== request.current) return;
      onChange({
        address: place.address.slice(0, 200),
        district: place.district || place.city || place.area,
        lat: String(place.coordinates.latitude),
        lng: String(place.coordinates.longitude),
      });
      setFailed(null);
    } catch (err) {
      if (id === request.current)
        setFailed((err as { message?: string })?.message ?? '');
    }
    session.current = ''; // Google bills one search session per chosen place
  };

  return (
    <>
      <View style={styles.search}>
        <Field
          label={t('lm.address')}
          hint={failed === null ? t('lm.place.hint') : t('lm.place.off')}
          value={fields.address}
          error={errors.address || failed || undefined}
          maxLength={200}
          autoCorrect={false}
          onChange={address => {
            close();
            onChange({ address });
            setQuery(address);
          }}
        />
        {found ? (
          <View style={styles.list}>
            {found.map(row => (
              <TouchableOpacity
                key={row.placeId}
                style={styles.row}
                onPress={() => pick(row)}
                accessibilityRole="button"
                accessibilityLabel={row.label}
              >
                <MapPin size={16} color={colors.primary} />
                <Text style={styles.text}>{row.label}</Text>
              </TouchableOpacity>
            ))}
            {found.length ? null : (
              <Text style={[styles.row, styles.text]}>
                {t('lm.place.none')}
              </Text>
            )}
            <Text style={styles.google}>Powered by Google</Text>
          </View>
        ) : null}
      </View>
      <Field
        label={t('lm.district')}
        value={fields.district}
        error={errors.district}
        maxLength={100}
        onChange={district => onChange({ district })}
      />
    </>
  );
}

const styles = StyleSheet.create({
  search: { gap: 6 },
  list: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  text: { flex: 1, fontSize: 14, lineHeight: 19, color: colors.text },
  google: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 11,
    textAlign: 'right',
    color: '#5C6B68',
  },
});
