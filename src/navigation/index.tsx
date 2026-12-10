import BookingChat from '../pages/BookingChat';
import type { NavigatorScreenParams } from '@react-navigation/native';
import type { MainTabParamList } from '../routes/TabNavigation';
import * as React from 'react';

import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Splash from '../pages/Splash';
import Login from '../pages/Login';
import ForgotPassword from '../pages/ForgotPassword';
import OtpScreen from '../pages/OtpScreen';
import MainStack from '../routes/TabNavigation';
import Map from '../components/Map';
import GetStarted from '../pages/GetStarted';
import BusinessInfoSP from '../pages/BusinessInfo';
import BusinessInfoOwner from '../pages/BusinessInfoOwner';
import LocationDetails from '../pages/LocationDetails';
import BusinessHours from '../pages/BusinessHours';
import Documents from '../pages/Documents';
import ProfileUnderReview from '../pages/ProfileUnderReview';
import BusinessSelector from '../pages/BusinessSelector';

export type RootStackParamList = {
  BookingChat: { orderId: string; title?: string; bookingNumber?: string };
  splash: undefined;
  login: undefined;
  forgotPassword: { email?: string } | undefined;
  app: NavigatorScreenParams<MainTabParamList> | undefined;
  tellBusiness:
    | {
        authDraft?: {
          email: string;
          password: string;
          phoneNumber?: string;
        };
      }
    | undefined;
  GetStarted: undefined;
  otpScreen: {
    countryCode: string;
    phoneNumber: string;
  };
  Map: undefined;
  // ── Business Owner Onboarding ──────────────────────
  BusinessInfoSP:
    | {
        initialStep?: 1 | 2 | 3;
        authDraft?: {
          email: string;
          password: string;
          phoneNumber?: string;
          type: string;
        };
      }
    | undefined;
  BusinessInfoOwner:
    | {
        initialStep?: 1 | 2 | 3 | 4;
        authDraft?: {
          email: string;
          password: string;
          phoneNumber?: string;
          type: string;
        };
      }
    | undefined;
  LocationDetails: undefined;
  BusinessHours: undefined;
  Documents: undefined;
  ProfileUnderReview: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootStack() {
  return (
    <Stack.Navigator
      initialRouteName="splash"
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="splash" component={Splash} />
      <Stack.Screen name="BookingChat" component={BookingChat} />
      <Stack.Screen name="GetStarted" component={GetStarted} />
      <Stack.Screen name="login" component={Login} />
      <Stack.Screen name="forgotPassword" component={ForgotPassword} />
      <Stack.Screen name="tellBusiness" component={BusinessSelector} />

      <Stack.Screen name="otpScreen" component={OtpScreen} />
      <Stack.Screen name="app" component={MainStack} />
      <Stack.Screen name="Map" component={Map} />

      {/* Business Owner Onboarding Flow */}
      <Stack.Screen name="BusinessInfoOwner" component={BusinessInfoOwner} />

      {/* Service provider Onboarding Flow */}
      <Stack.Screen name="BusinessInfoSP" component={BusinessInfoSP} />
      <Stack.Screen name="LocationDetails" component={LocationDetails} />
      <Stack.Screen name="BusinessHours" component={BusinessHours} />
      <Stack.Screen name="Documents" component={Documents} />
      <Stack.Screen name="ProfileUnderReview" component={ProfileUnderReview} />
    </Stack.Navigator>
  );
}
