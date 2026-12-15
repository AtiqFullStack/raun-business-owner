import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, {
  PROVIDER_DEFAULT,
  PROVIDER_GOOGLE,
  type Region,
} from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LocateFixed, MapPin, X } from 'lucide-react-native';
import { colors } from '../styles/theme';
import { getLocation } from '../hooks/useLocation';
import {
  useOwnerPlacesService,
  type OwnerPlace,
} from '../services/ownerPlacesService';
import type { MapCoordinates } from './Map';

// Bandar Seri Begawan, used when there is no saved pin and no GPS fix.
const FALLBACK: MapCoordinates = { latitude: 4.9031, longitude: 114.9398 };
const ZOOM = { latitudeDelta: 0.005, longitudeDelta: 0.005 };

type Props = {
  visible: boolean;
  initialCoordinates?: MapCoordinates | null;
  onClose: () => void;
  onConfirm: (place: OwnerPlace) => void;
};

/**
 * Full-screen Google map with a fixed centre pin. The owner moves the map under
 * the pin; when it stops we look up the address for that point.
 */
export default function MapPinPicker({
  visible,
  initialCoordinates,
  onClose,
  onConfirm,
}: Props) {
  const insets = useSafeAreaInsets();
  const { reverse } = useOwnerPlacesService();
  const mapRef = useRef<MapView>(null);
  const request = useRef(0);
  const [center, setCenter] = useState<MapCoordinates>(
    initialCoordinates || FALLBACK,
  );
  const [place, setPlace] = useState<OwnerPlace | null>(null);
  const [moving, setMoving] = useState(false);
  const [looking, setLooking] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  const lookUp = async (point: MapCoordinates) => {
    const id = ++request.current;
    setLooking(true);
    setError('');
    try {
      const result = await reverse(point);
      if (id === request.current) setPlace(result);
    } catch (err) {
      if (id === request.current) {
        setPlace(null);
        setError(
          err instanceof Error ? err.message : 'Unable to find this address.',
        );
      }
    } finally {
      if (id === request.current) setLooking(false);
    }
  };

  const goTo = (point: MapCoordinates) => {
    mapRef.current?.animateToRegion({ ...point, ...ZOOM }, 400);
  };

  const locateMe = async () => {
    setLocating(true);
    setError('');
    try {
      goTo(await getLocation());
    } catch {
      setError('Could not get your location. Move the map to your business.');
    } finally {
      setLocating(false);
    }
  };

  // Each time the picker opens: start at the saved pin, or at the owner's GPS position.
  useEffect(() => {
    if (!visible) return;
    const start = initialCoordinates || FALLBACK;
    setCenter(start);
    setPlace(null);
    setError('');
    if (initialCoordinates) lookUp(initialCoordinates);
    else locateMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const onRegionChangeComplete = (region: Region) => {
    setMoving(false);
    const point = { latitude: region.latitude, longitude: region.longitude };
    setCenter(point);
    lookUp(point);
  };

  const ready = !!place && !moving && !looking;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.screen}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
          initialRegion={{ ...(initialCoordinates || FALLBACK), ...ZOOM }}
          showsUserLocation
          showsMyLocationButton={false}
          toolbarEnabled={false}
          onRegionChange={() => {
            if (!moving) setMoving(true);
          }}
          onRegionChangeComplete={onRegionChangeComplete}
        />

        {/* Fixed pin: its tip marks the map centre. */}
        <View pointerEvents="none" style={styles.pinWrap}>
          <View style={[styles.pin, moving && styles.pinLifted]}>
            <MapPin size={44} color={colors.textLight} fill={colors.primary} />
          </View>
          <View style={styles.pinShadow} />
        </View>

        <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Close map"
            style={styles.roundButton}
            onPress={onClose}
          >
            <X size={20} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.titleCard}>
            <Text style={styles.title}>Pin your business location</Text>
            <Text style={styles.subtitle}>Move the map to place the pin</Text>
          </View>
        </View>

        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Use my current location"
            style={[styles.roundButton, styles.locateButton]}
            onPress={locateMe}
            disabled={locating}
          >
            {locating ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <LocateFixed size={22} color={colors.primary} />
            )}
          </TouchableOpacity>

          <Text style={styles.eyebrow}>SELECTED LOCATION</Text>
          <View style={styles.addressRow}>
            <View style={styles.addressIcon}>
              <MapPin size={20} color={colors.primary} />
            </View>
            <View style={styles.addressText}>
              {moving || looking ? (
                <Text style={styles.muted}>Finding address…</Text>
              ) : place ? (
                <>
                  <Text style={styles.addressTitle} numberOfLines={2}>
                    {place.address}
                  </Text>
                  <Text style={styles.muted} numberOfLines={1}>
                    {[place.area, place.city].filter(Boolean).join(', ')}
                  </Text>
                </>
              ) : (
                <Text accessibilityLiveRegion="polite" style={styles.error}>
                  {error || 'Move the map to choose a location.'}
                </Text>
              )}
            </View>
          </View>
          <Text style={styles.coords}>
            {center.latitude.toFixed(5)}, {center.longitude.toFixed(5)}
          </Text>

          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.confirm, !ready && styles.confirmDisabled]}
            disabled={!ready}
            onPress={() => place && onConfirm(place)}
          >
            <Text style={styles.confirmText}>Confirm location</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  pinWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Lift the icon by its height so the tip, not the middle, sits on the centre.
  pin: { marginBottom: 44 },
  pinLifted: { marginBottom: 60 },
  pinShadow: {
    position: 'absolute',
    width: 10,
    height: 4,
    borderRadius: 5,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  titleCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  subtitle: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
  },
  locateButton: { position: 'absolute', right: 16, top: -60 },
  eyebrow: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 10,
    minHeight: 48,
  },
  addressIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressText: { flex: 1 },
  addressTitle: { color: colors.text, fontSize: 14, fontWeight: '600' },
  muted: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  error: { color: colors.error, fontSize: 13 },
  coords: { color: colors.textMuted, fontSize: 11, marginTop: 8 },
  confirm: {
    marginTop: 16,
    height: 50,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmDisabled: { opacity: 0.45 },
  confirmText: { color: colors.textLight, fontSize: 15, fontWeight: '700' },
});
