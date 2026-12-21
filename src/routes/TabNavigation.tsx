import type { NavigatorScreenParams } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StyleSheet, Text, View } from 'react-native';
import { HomeSvg, OrderSvg, ProfileSvg, BellSvg } from '../assets/svg';
import { QrCode } from 'lucide-react-native';
import { colors } from '../styles/theme';
import { useAuth } from '../store/useAuth';
import { useT } from '../i18n';
import OwnerNotifications from '../pages/OwnerNotifications';
import BookingScreen from '../pages/BookingScreen';
import BookingDetailsScreen from '../pages/BookingDetailsScreen';
import Profile from '../pages/Profile';
import EditProfile from '../pages/EditProfile';
import HomeScreen from '../pages/HomeScreen';
import LoyaltyHub from '../pages/loyalty/LoyaltyHub';
import LoyaltyScan from '../pages/loyalty/LoyaltyScan';
import LoyaltyCustomers from '../pages/loyalty/LoyaltyCustomers';
import LoyaltyProgramForm from '../pages/loyalty/LoyaltyProgramForm';
import LoyaltyPrograms from '../pages/loyalty/LoyaltyPrograms';
import LoyaltyTransactions from '../pages/loyalty/LoyaltyTransactions';
import LoyaltyCampaigns from '../pages/loyalty/LoyaltyCampaigns';
import LoyaltyCampaignForm from '../pages/loyalty/LoyaltyCampaignForm';
import LoyaltySubscription from '../pages/loyalty/LoyaltySubscription';
import LoyaltyCheckout from '../pages/loyalty/LoyaltyCheckout';
import LoyaltyInvoice from '../pages/loyalty/LoyaltyInvoice';
import LoyaltyNotifications from '../pages/loyalty/LoyaltyNotifications';
import LoyaltyAnalytics from '../pages/loyalty/LoyaltyAnalytics';
import LoyaltyStaff from '../pages/loyalty/LoyaltyStaff';
import LoyaltyBranches from '../pages/loyalty/LoyaltyBranches';
import LoyaltySettlement from '../pages/loyalty/LoyaltySettlement';
import LoyaltyBusinessProfile from '../pages/loyalty/LoyaltyBusinessProfile';

export type MainTabParamList = {
  Home: undefined;
  MyBookings: NavigatorScreenParams<BookingStackParamList> | undefined;
  Loyalty: NavigatorScreenParams<LoyaltyStackParamList> | undefined;
  Notification: undefined;
  Account: undefined;
};
export type LoyaltyStackParamList = {
  LoyaltyHub: undefined;
  LoyaltyScan: { initialCode?: string } | undefined;
  LoyaltyCustomers: undefined;
  /** Create a program (no id) or edit one. */
  LoyaltyProgramForm: { programId?: string } | undefined;
  LoyaltyPrograms: undefined;
  LoyaltyTransactions: { branchId?: string } | undefined;
  LoyaltyCampaigns: undefined;
  /** Create a campaign (no id) or edit one. */
  LoyaltyCampaignForm: { campaignId?: string } | undefined;
  LoyaltySubscription: undefined;
  LoyaltyCheckout: { paymentId: string };
  LoyaltyInvoice: { invoiceId: string };
  LoyaltyNotifications: undefined;
  LoyaltyAnalytics: undefined;
  LoyaltyStaff: undefined;
  LoyaltyBranches: undefined;
  LoyaltySettlement: undefined;
  LoyaltyBusinessProfile: undefined;
};
export type BookingStackParamList = {
  Booking:
    | {
        status?:
          | import('../services/demandBookingService').BookingStatus
          | 'all';
        period?: 'today';
      }
    | undefined;
  BookingDetails: { bookingId: string };
};
export type AccountStackParamList = {
  Profile: undefined;
  EditProfile: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();
const BookingStack = createNativeStackNavigator<BookingStackParamList>();
const LoyaltyStack = createNativeStackNavigator<LoyaltyStackParamList>();
const AccountStack = createNativeStackNavigator<AccountStackParamList>();

function TabLabel({
  label,
  focused,
  color,
}: {
  label: string;
  focused: boolean;
  color: string;
}) {
  return (
    <View style={styles.labelContainer}>
      <Text style={[styles.tabLabel, { color }]}>{label}</Text>
      {focused && <View style={styles.activeIndicator} />}
    </View>
  );
}

function BookingTab() {
  return (
    <BookingStack.Navigator screenOptions={{ headerShown: false }}>
      <BookingStack.Screen name="Booking" component={BookingScreen} />
      <BookingStack.Screen
        name="BookingDetails"
        component={BookingDetailsScreen}
      />
    </BookingStack.Navigator>
  );
}
function LoyaltyTab() {
  return (
    <LoyaltyStack.Navigator screenOptions={{ headerShown: false }}>
      <LoyaltyStack.Screen name="LoyaltyHub" component={LoyaltyHub} />
      <LoyaltyStack.Screen name="LoyaltyScan" component={LoyaltyScan} />
      <LoyaltyStack.Screen
        name="LoyaltyCustomers"
        component={LoyaltyCustomers}
      />
      <LoyaltyStack.Screen
        name="LoyaltyProgramForm"
        component={LoyaltyProgramForm}
      />
      <LoyaltyStack.Screen name="LoyaltyPrograms" component={LoyaltyPrograms} />
      <LoyaltyStack.Screen
        name="LoyaltyTransactions"
        component={LoyaltyTransactions}
      />
      <LoyaltyStack.Screen
        name="LoyaltyCampaigns"
        component={LoyaltyCampaigns}
      />
      <LoyaltyStack.Screen
        name="LoyaltyCampaignForm"
        component={LoyaltyCampaignForm}
      />
      <LoyaltyStack.Screen
        name="LoyaltySubscription"
        component={LoyaltySubscription}
      />
      <LoyaltyStack.Screen name="LoyaltyCheckout" component={LoyaltyCheckout} />
      <LoyaltyStack.Screen name="LoyaltyInvoice" component={LoyaltyInvoice} />
      <LoyaltyStack.Screen
        name="LoyaltyNotifications"
        component={LoyaltyNotifications}
      />
      <LoyaltyStack.Screen
        name="LoyaltyAnalytics"
        component={LoyaltyAnalytics}
      />
      <LoyaltyStack.Screen name="LoyaltyStaff" component={LoyaltyStaff} />
      <LoyaltyStack.Screen name="LoyaltyBranches" component={LoyaltyBranches} />
      <LoyaltyStack.Screen
        name="LoyaltySettlement"
        component={LoyaltySettlement}
      />
      <LoyaltyStack.Screen
        name="LoyaltyBusinessProfile"
        component={LoyaltyBusinessProfile}
      />
    </LoyaltyStack.Navigator>
  );
}
function AccountTab() {
  return (
    <AccountStack.Navigator screenOptions={{ headerShown: false }}>
      <AccountStack.Screen name="Profile" component={Profile} />
      <AccountStack.Screen name="EditProfile" component={EditProfile} />
    </AccountStack.Navigator>
  );
}

export default function MainStack() {
  const { t } = useT();
  const ownerType = useAuth(state => state.ownerType);
  const isServiceProvider = ownerType === 'SERVICE_PROVIDER';

  return (
    <Tab.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.secondaryDark,
        tabBarInactiveTintColor: colors.text,
        tabBarHideOnKeyboard: true,
        tabBarStyle: styles.tabBar,
        tabBarItemStyle: styles.tabItem,
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: ({ focused, color }) => (
            <TabLabel label={t('tabs.home')} focused={focused} color={color} />
          ),
          tabBarIcon: ({ color }) => <HomeSvg color={color} />,
        }}
      />
      {isServiceProvider ? (
        <Tab.Screen
          name="MyBookings"
          component={BookingTab}
          options={{
            title: t('tabs.bookings'),
            tabBarLabel: ({ focused, color }) => (
              <TabLabel
                label={t('tabs.bookings')}
                focused={focused}
                color={color}
              />
            ),
            tabBarIcon: ({ color }) => <OrderSvg color={color} />,
          }}
        />
      ) : (
        <Tab.Screen
          name="Loyalty"
          component={LoyaltyTab}
          options={{
            title: t('tabs.loyalty'),
            // Leaving the tab closes any opened page or scan screen, so coming
            // back always shows the Loyalty hub with its widgets.
            popToTopOnBlur: true,
            tabBarLabel: ({ focused, color }) => (
              <TabLabel
                label={t('tabs.loyalty')}
                focused={focused}
                color={color}
              />
            ),
            tabBarIcon: ({ color }) => <QrCode size={22} color={color} />,
          }}
        />
      )}
      <Tab.Screen
        name="Notification"
        component={OwnerNotifications}
        options={{
          tabBarLabel: ({ focused, color }) => (
            <TabLabel
              label={t('tabs.notifications')}
              focused={focused}
              color={color}
            />
          ),
          tabBarIcon: ({ color }) => <BellSvg color={color} />,
        }}
      />
      <Tab.Screen
        name="Account"
        component={AccountTab}
        options={{
          tabBarLabel: ({ focused, color }) => (
            <TabLabel
              label={t('tabs.account')}
              focused={focused}
              color={color}
            />
          ),
          tabBarIcon: ({ color }) => <ProfileSvg color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}
const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    height: 78,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.13,
    shadowRadius: 6,
    elevation: 8,
  },
  tabItem: { height: 58 },
  labelContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  tabLabel: { fontSize: 11, fontWeight: '500' },
  activeIndicator: {
    position: 'absolute',
    top: 20,
    width: 62,
    height: 8,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    backgroundColor: colors.secondaryDark,
  },
  emptyScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  emptyText: { color: colors.text, fontSize: 18 },
});
