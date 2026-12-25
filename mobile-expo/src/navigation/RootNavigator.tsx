import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MainTabs } from './MainTabs';
import LoginScreen from '../screens/auth/LoginScreen';
import SignupScreen from '../screens/auth/SignupScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import VerifyEmailScreen from '../screens/auth/VerifyEmailScreen';
import GpaConverterScreen from '../screens/profile/GpaConverterScreen';
import UpgradeScreen from '../screens/profile/UpgradeScreen';
import ScholarshipListScreen from '../screens/home/ScholarshipListScreen';
import ApplicationServiceScreen from '../screens/appservice/ApplicationServiceScreen';
import ApplicationServiceFormScreen from '../screens/appservice/ApplicationServiceFormScreen';
import ScholarshipInfoScreen from '../screens/scholarship/ScholarshipInfoScreen';
import EligibilityScreen from '../screens/scholarship/EligibilityScreen';
import ConsultationScreen from '../screens/consult/ConsultationScreen';
import ConsultationFormScreen from '../screens/consult/ConsultationFormScreen';
import PremiumGateBridge from '../components/PremiumGateBridge';
import CvIntroScreen from '../screens/cv/CvIntroScreen';
import CvBuilderScreen from '../screens/cv/CvBuilderScreen';
import UpdatePrompt from '../components/UpdatePrompt';
import DevicePush from '../components/DevicePush';
import PremiumReminder from '../components/PremiumReminder';
import PurchaseSync from '../components/PurchaseSync';
import AnimatedSplash from '../components/AnimatedSplash';
import AnalyticsBridge from '../analytics/AnalyticsBridge';
import ScholarshipDetailScreen from '../screens/scholarship/ScholarshipDetailScreen';
import AdvisorChatScreen from '../screens/advisor/AdvisorChatScreen';
import { AdminScreen, ScholarshipFormScreen } from '../screens/admin/AdminScreen';
import AppSettingsScreen from '../screens/admin/AppSettingsScreen';
import { colors } from '../theme/colors';
import NotificationBridge from '../notifications/NotificationBridge';

const Stack = createNativeStackNavigator();

export function RootNavigator() {
  return (
    <>
    <NotificationBridge />
    <PremiumGateBridge />
    <AnimatedSplash />
    <PurchaseSync />
    <UpdatePrompt />
    <DevicePush />
    <PremiumReminder />
    <AnalyticsBridge />
    <Stack.Navigator id={undefined} screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Main" component={MainTabs} />
      <Stack.Screen
        name="Login" component={LoginScreen}
        options={{ headerShown: true, title: '', headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false }}
      />
      <Stack.Screen
        name="Signup" component={SignupScreen}
        options={{ headerShown: true, title: '', headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false }}
      />
      <Stack.Screen
        name="VerifyEmail" component={VerifyEmailScreen}
        options={{ headerShown: true, title: '', headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false }}
      />
      <Stack.Screen
        name="ForgotPassword" component={ForgotPasswordScreen}
        options={{ headerShown: true, title: '', headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false }}
      />
      <Stack.Screen
        name="ScholarshipDetail" component={ScholarshipDetailScreen}
        options={{ headerShown: true, title: 'Scholarship', headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false }}
      />
      <Stack.Screen
        name="AdvisorChat" component={AdvisorChatScreen}
        options={{ headerShown: true, title: 'Advisor chat', headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false }}
      />
      <Stack.Screen name="GpaConverter" component={GpaConverterScreen} />
      <Stack.Screen name="Upgrade" component={UpgradeScreen} options={{ headerShown: true, title: "Premium" }} />
      <Stack.Screen name="Consultation" component={ConsultationScreen} options={{ headerShown: true, title: 'Book a consultation' }} />
      <Stack.Screen name="ConsultationForm" component={ConsultationFormScreen} options={{ headerShown: true, title: 'Your details', gestureEnabled: false }} />
      <Stack.Screen name="ScholarshipInfo" component={ScholarshipInfoScreen} options={{ headerShown: true, title: 'Scholarship details' }} />
      <Stack.Screen name="Eligibility" component={EligibilityScreen} options={{ headerShown: true, title: 'AI Advisor' }} />
      <Stack.Screen name="ApplicationService" component={ApplicationServiceScreen} options={{ headerShown: true, title: 'Application service' }} />
      <Stack.Screen name="ApplicationServiceForm" component={ApplicationServiceFormScreen} options={{ headerShown: true, title: 'Your details', gestureEnabled: false }} />
      <Stack.Screen name="ScholarshipList" component={ScholarshipListScreen} options={{ headerShown: true, title: 'Scholarships' }} />
      <Stack.Screen name="CvIntro" component={CvIntroScreen} options={{ headerShown: true, title: 'Europass CV Builder' }} />
      <Stack.Screen name="CvBuilder" component={CvBuilderScreen} options={{ headerShown: true, title: 'Create your CV', gestureEnabled: false }} />
      <Stack.Screen name="Admin" component={AdminScreen} />
      <Stack.Screen name="AppSettings" component={AppSettingsScreen} />
      <Stack.Screen name="ScholarshipForm" component={ScholarshipFormScreen} />
    </Stack.Navigator>
    </>
  );
}
