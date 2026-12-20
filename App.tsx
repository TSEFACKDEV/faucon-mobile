import { useEffect } from 'react';
import { View } from 'react-native';

import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import Constants, { AppOwnership } from 'expo-constants';
import { useFonts } from 'expo-font';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import RootNavigator from './src/navigation/RootNavigator';
import Toast from './src/components/ui/Toast';
import AlarmAlertOverlay from './src/components/alarm/AlarmAlertOverlay';
import { initAlarmNotifications } from './src/services/alarmAlert';
import { I18nProvider } from './src/i18n';
import { useAuthStore } from './src/store/authStore';
import { useOnboardingStore } from './src/store/onboardingStore';
import { Colors } from './src/constants/colors';

SplashScreen.preventAutoHideAsync();

// setOptions (fondu personnalisé) n'est pas supporté dans Expo Go.
if (Constants.appOwnership !== AppOwnership.Expo) {
  SplashScreen.setOptions({ duration: 300, fade: true });
}

export default function App() {
  const authLoading = useAuthStore((s) => s.isLoading);
  const onboardingLoading = useOnboardingStore((s) => s.isLoading);

  // Archivo (titres + texte) et IBM Plex Mono (surétiquettes + données) :
  // même identité typographique que le web, embarquées dans l'app.
  const [fontsLoaded] = useFonts({
    Archivo_400Regular: require('./assets/fonts/Archivo_Regular.ttf'),
    Archivo_500Medium: require('./assets/fonts/Archivo_Medium.ttf'),
    Archivo_600SemiBold: require('./assets/fonts/Archivo_SemiBold.ttf'),
    Archivo_700Bold: require('./assets/fonts/Archivo_Bold.ttf'),
    Archivo_800ExtraBold: require('./assets/fonts/Archivo_ExtraBold.ttf'),
    IBMPlexMono_400Regular: require('./assets/fonts/IBMPlexMono_Regular.ttf'),
    IBMPlexMono_500Medium: require('./assets/fonts/IBMPlexMono_Medium.ttf'),
  });

  useEffect(() => {
    initAlarmNotifications();
  }, []);

  // On attend l'auth, l'onboarding ET les polices avant de révéler l'app.
  useEffect(() => {
    if (!authLoading && !onboardingLoading && fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [authLoading, onboardingLoading, fontsLoaded]);

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: Colors.darkSurface }} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <I18nProvider>
          <NavigationContainer>
            <StatusBar style="light" />
            <RootNavigator />
            <AlarmAlertOverlay />
            <Toast />
          </NavigationContainer>
        </I18nProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
