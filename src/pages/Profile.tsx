import ProviderProfile from './ProviderProfile';
import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { CommonActions, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Path } from 'react-native-svg';
import {
  Building2,
  Coins,
  CreditCard,
  Gift,
  Globe,
  LogOut,
  Megaphone,
  QrCode,
  Users,
} from 'lucide-react-native';
import CommonHeader from '../components/CommonHeader';
import type {
  AccountStackParamList,
  MainTabParamList,
} from '../routes/TabNavigation';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useAuth } from '../store/useAuth';
import { colors } from '../styles/theme';

import RightArrow from '../assets/svg/Code/RightArrow';
import getImageUrl from '../utils/urlConvertor';
import { useT } from '../i18n';
import { LanguageRow } from '../components/LanguageSwitcher';

type MenuItem = {
  label: string;
  icon: React.ReactNode;
  danger?: boolean;
  onPress?: () => void;
};

type IconProps = {
  color?: string;
  size?: number;
};

function BusinessProfile() {
  const { t } = useT();
  const navigation =
    useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const user = useAuth(state => state.user);
  const logout = useAuth(state => state.logout);
  const profileDetails = user?.profileDetails;
  const displayName =
    user?.name ||
    `${profileDetails?.firstName ?? 'Business'} ${
      profileDetails?.lastName ?? 'Owner'
    }`.trim();
  const phoneNumber =
    profileDetails?.phoneNumber || user?.email || 'Business Account';
  const profileImage = getImageUrl(profileDetails?.profileImage);

  const handleLogout = () => {
    logout();
    navigation
      .getParent()
      ?.getParent()
      ?.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: 'login' }],
        }),
      );
  };

  return (
    <View style={styles.screen}>
      <CommonHeader
        useSafeAreaTop
        title={t('profile.title')}
        bottomPadding={18}
        horizontalPadding={14}
        topPadding={12}
        containerStyle={styles.header}
        titleStyle={styles.headerTitle}
        right={
          <TouchableOpacity
            onPress={handleLogout}
            style={styles.headerLogoutBtn}
            accessibilityRole="button"
            accessibilityLabel={t('common.logout')}
          >
            <LogOut size={18} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />

      <ScrollView
        bounces={false}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            {profileImage ? (
              <Image
                source={{ uri: profileImage }}
                style={styles.avatarImage}
              />
            ) : (
              <Text style={styles.avatarText}>{getInitials(displayName)}</Text>
            )}
          </View>

          <View style={styles.profileInfo}>
            <Text style={styles.profileName} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.profilePhone} numberOfLines={1}>
              {phoneNumber}
            </Text>
            <TouchableOpacity
              hitSlop={8}
              onPress={() => navigation.navigate('EditProfile')}
              style={styles.editButton}
            >
              <Text style={styles.editText}>{t('profile.editProfile')}</Text>
              <RightArrow />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.sectionLabel}>{t('profile.loyaltySection')}</Text>

        <View style={[styles.menuCard, { marginBottom: 14 }]}>
          {[
            {
              label: t('profile.loyaltyHub'),
              icon: <QrCode size={16} color={colors.primary} />,
              onPress: () =>
                navigation
                  .getParent<BottomTabNavigationProp<MainTabParamList>>()
                  ?.navigate('Loyalty', { screen: 'LoyaltyHub' }),
            },
            {
              label: t('profile.scanVerifyCust'),
              icon: <QrCode size={16} color={colors.secondary} />,
              onPress: () =>
                navigation
                  .getParent<BottomTabNavigationProp<MainTabParamList>>()
                  ?.navigate('Loyalty', { screen: 'LoyaltyScan' }),
            },
            {
              label: t('profile.loyaltyPrograms'),
              icon: <Gift size={16} color={colors.primary} />,
              onPress: () =>
                navigation
                  .getParent<BottomTabNavigationProp<MainTabParamList>>()
                  ?.navigate('Loyalty', {
                    screen: 'LoyaltyWebPortal',
                    params: {
                      path: '/merchant/programs',
                      title: t('web.path.programs'),
                    },
                  }),
            },
            {
              label: t('profile.campaignsOffers'),
              icon: <Megaphone size={16} color={colors.primary} />,
              onPress: () =>
                navigation
                  .getParent<BottomTabNavigationProp<MainTabParamList>>()
                  ?.navigate('Loyalty', {
                    screen: 'LoyaltyWebPortal',
                    params: { path: '/merchant/campaigns', title: t('web.path.campaigns') },
                  }),
            },
            {
              label: t('profile.loyaltyCustomers'),
              icon: <Users size={16} color={colors.primary} />,
              onPress: () =>
                navigation
                  .getParent<BottomTabNavigationProp<MainTabParamList>>()
                  ?.navigate('Loyalty', { screen: 'LoyaltyCustomers' }),
            },
            {
              label: t('profile.staffBranches'),
              icon: <Building2 size={16} color={colors.primary} />,
              onPress: () =>
                navigation
                  .getParent<BottomTabNavigationProp<MainTabParamList>>()
                  ?.navigate('Loyalty', {
                    screen: 'LoyaltyWebPortal',
                    params: { path: '/merchant/staff', title: t('web.path.staff') },
                  }),
            },
            {
              label: t('profile.subscriptionBilling'),
              icon: <CreditCard size={16} color={colors.primary} />,
              onPress: () =>
                navigation
                  .getParent<BottomTabNavigationProp<MainTabParamList>>()
                  ?.navigate('Loyalty', {
                    screen: 'LoyaltyWebPortal',
                    params: {
                      path: '/merchant/subscription',
                      title: t('web.path.subscription'),
                    },
                  }),
            },
            {
              label: t('profile.settlement'),
              icon: <Coins size={16} color={colors.primary} />,
              onPress: () =>
                navigation
                  .getParent<BottomTabNavigationProp<MainTabParamList>>()
                  ?.navigate('Loyalty', {
                    screen: 'LoyaltyWebPortal',
                    params: {
                      path: '/merchant/settlement',
                      title: t('web.path.settlement'),
                    },
                  }),
            },
            {
              label: t('profile.openWebPortal'),
              icon: <Globe size={16} color={colors.primary} />,
              onPress: () =>
                navigation
                  .getParent<BottomTabNavigationProp<MainTabParamList>>()
                  ?.navigate('Loyalty', {
                    screen: 'LoyaltyWebPortal',
                    params: {
                      path: '/merchant',
                      title: t('home.merchantWebPortal'),
                    },
                  }),
            },
          ].map((item, index, arr) => (
            <MenuRow
              key={item.label}
              item={item}
              isLast={index === arr.length - 1}
            />
          ))}
        </View>

        <Text style={styles.sectionLabel}>{t('profile.preferences')}</Text>

        <View style={[styles.menuCard, { marginBottom: 14 }]}>
          <LanguageRow />
        </View>

        <Text style={styles.sectionLabel}>{t('profile.account')}</Text>

        <View style={styles.menuCard}>
          <MenuRow
            item={{
              label: t('common.logout'),
              danger: true,
              icon: <LogoutIcon color={colors.primary} />,
              onPress: handleLogout,
            }}
            isLast
          />
        </View>
      </ScrollView>
    </View>
  );
}

function MenuRow({ item, isLast }: { item: MenuItem; isLast: boolean }) {
  const tintColor = item.danger ? colors.primary : colors.secondary;

  return (
    <Pressable
      onPress={item.onPress}
      style={({ pressed }) => [
        styles.menuRow,
        !isLast && styles.menuDivider,
        pressed && styles.menuRowPressed,
      ]}
    >
      <View style={styles.menuIcon}>{item.icon}</View>
      <Text
        style={[styles.menuLabel, item.danger && styles.menuLabelDanger]}
        numberOfLines={1}
      >
        {item.label}
      </Text>
      <ChevronIcon color={tintColor} />
    </Pressable>
  );
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join('');
}

function IconFrame({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.iconFrame, style]}>{children}</View>;
}

function LogoutIcon({ color = colors.primary, size = 18 }: IconProps) {
  return (
    <IconFrame style={styles.logoutIconFrame}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M10 17H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h4"
          stroke={color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.7}
        />
        <Path
          d="m15 8 4 4-4 4M19 12H9"
          stroke={color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.7}
        />
      </Svg>
    </IconFrame>
  );
}

function ChevronIcon({ color = colors.secondary, size = 15 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="m9 18 6-6-6-6"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.screen,
    flex: 1,
  },
  header: {
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 20,
  },
  headerLogoutBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  scrollContent: {
    paddingBottom: 120,
    paddingHorizontal: 14,
  },
  profileCard: {
    alignItems: 'center',
    backgroundColor: colors.secondary,
    borderRadius: 4,
    flexDirection: 'row',
    marginTop: 10,
    minHeight: 86,
    paddingHorizontal: 18,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 24,
    height: 48,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 48,
  },
  avatarImage: {
    height: 48,
    width: 48,
  },
  avatarText: {
    color: colors.textLight,
    fontSize: 13,
    fontWeight: '800',
  },
  profileInfo: {
    flex: 1,
    marginLeft: 14,
    minWidth: 0,
  },
  profileName: {
    color: colors.textLight,
    fontSize: 13,
    fontWeight: '800',
  },
  profilePhone: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 9,
    fontWeight: '500',
    marginTop: 2,
  },
  editButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    marginTop: 5,
    marginBottom: 10,
  },
  editText: {
    color: colors.primary,
    fontSize: 9,
    fontWeight: '800',
    marginRight: 10,
  },
  editArrow: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '900',
    marginLeft: 3,
  },
  sectionLabel: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 10,
    marginBottom: 10,
  },
  menuCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 2,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuRow: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 39,
    paddingHorizontal: 12,
  },
  menuRowPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  menuDivider: {
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
  },
  menuIcon: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
  },
  iconFrame: {
    alignItems: 'center',
    height: 20,
    justifyContent: 'center',
    width: 20,
  },
  logoutIconFrame: {
    marginLeft: -1,
  },
  menuLabel: {
    color: colors.text,
    flex: 1,
    fontSize: 10,
    fontWeight: '600',
    marginLeft: 10,
  },
  menuLabelDanger: {
    color: colors.primary,
  },
});

export default function Profile() {
  const type = useAuth(state => state.ownerType);
  return type === "SERVICE_PROVIDER" ? <ProviderProfile /> : <BusinessProfile />;
}
