import { StyleSheet } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator }   from '@react-navigation/bottom-tabs';
import { NavigatorScreenParams } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/colors';
import { Fonts } from '../theme/typography';
import { useVehicleStore } from '../store/vehicleStore';
import { useI18n } from '../i18n';
import AddDeviceFromProfileScreen from '../screens/profile/AddDeviceFromProfileScreen'
import ApiKeysScreen from '../screens/profile/ApiKeysScreen'
import DashboardScreen      from '../screens/dashboard/DashboardScreen';
import DevicesScreen        from '../screens/devices/DevicesScreen';
import AlertsScreen         from '../screens/alerts/AlertsScreen';
import ProfileScreen        from '../screens/profile/ProfileScreen';
import VehicleDetailScreen  from '../screens/vehicle/VehicleDetailScreen';
import PlaybackScreen       from '../screens/vehicle/PlaybackScreen';

// ── Stack pour les écrans liés aux véhicules ────────────────────
export type VehicleStackParamList = {
  VehicleDetail: { vehiculeId: string };
  // date optionnelle : ouvre directement un jour précis ; sinon la lecture
  // démarre sur aujourd'hui.
  Playback:      { vehiculeId: string; date?: string };
};

const VehicleStack = createNativeStackNavigator<VehicleStackParamList>();

const VehicleNavigator = () => (
  <VehicleStack.Navigator screenOptions={{ headerShown: false }}>
    <VehicleStack.Screen name="VehicleDetail" component={VehicleDetailScreen} />
    <VehicleStack.Screen name="Playback"      component={PlaybackScreen}      />
  </VehicleStack.Navigator>
);

// ── Stack racine avec tabs + vehicules ─────────────────────────
export type RootStackParamList = {
  Tabs:          undefined;
  // Navigateur imbriqué : tous les appelants y naviguent via la forme
  // { screen, params } (voir Dashboard/Dispositifs), jamais avec des params
  // à plat — le type doit refléter ça, pas les params d'un écran précis de
  // la pile.
  VehicleStack:  NavigatorScreenParams<VehicleStackParamList>;
  AddDeviceFromProfile: undefined;
  ApiKeys:       undefined;
};

const RootStack = createNativeStackNavigator<RootStackParamList>();

// ── Bottom tabs ────────────────────────────────────────────────
const Tab = createBottomTabNavigator();

const TAB_KEYS: Record<string, string> = {
  Carte: 'tabs.map',
  Dispositifs: 'tabs.devices',
  Alertes: 'tabs.alerts',
  Profil: 'tabs.profile',
};

const TabNavigator = () => {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const activeAlarms = useVehicleStore((s) => s.activeAlarms);
  const unreadCount = activeAlarms.filter(a => !a.estAcquittee).length;
  // Budget réel pour l'icône + le label (hors paddingTop), volontairement
  // généreux : un tab bar natif a besoin d'environ 50-56px de contenu pur.
  // + la zone de sécurité réelle de l'appareil (encoche/barre d'accueil) en
  // plus de ce budget, jamais devinée en dur ni prélevée dessus.
  // L'ancienne config (height:60, paddingBottom:80) était incohérente : un
  // padding supérieur à la hauteur totale poussait icônes et labels hors du
  // cadre visible. Le premier correctif (contentHeight:54, paddingTop:8)
  // laissait en réalité 46px de contenu utile — encore trop juste, d'où le
  // texte coupé.
  const paddingTop = 6;
  const contentBudget = 60; // icône + label, espacement interne inclus
  const bottomPadding = Math.max(insets.bottom, 10);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown:          false,
        tabBarActiveTintColor:   Colors.primary,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarStyle: {
          backgroundColor:   Colors.white,
          borderTopWidth:    StyleSheet.hairlineWidth,
          borderTopColor:    Colors.border,
          height:            paddingTop + contentBudget + bottomPadding,
          paddingTop,
          paddingBottom:     bottomPadding,
        },
        tabBarLabel: t(TAB_KEYS[route.name] ?? route.name),
        tabBarLabelStyle: {
          fontFamily: Fonts.monoMedium,
          fontSize:   9.5,
          letterSpacing: 0.3,
        },
        tabBarItemStyle: {
          paddingHorizontal: 2, // évite toute coupure sur "Dispositifs"
        },
        tabBarIcon: ({ focused, color, size }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            Carte:       focused ? 'map'           : 'map-outline',
            Dispositifs: focused ? 'cube'          : 'cube-outline',
            Alertes:     focused ? 'notifications' : 'notifications-outline',
            Profil:      focused ? 'person'        : 'person-outline',
          };
          return <Ionicons name={icons[route.name]} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Carte"       component={DashboardScreen} />
      <Tab.Screen name="Dispositifs" component={DevicesScreen}   />
      <Tab.Screen name="Alertes"     component={AlertsScreen}    options={unreadCount > 0 ? { tabBarBadge: unreadCount } : undefined} />
      <Tab.Screen name="Profil"      component={ProfileScreen}   />
    </Tab.Navigator>
  );
};

// ── Export principal ───────────────────────────────────────────
export default function MainNavigator() {
  return (
    <RootStack.Navigator screenOptions={{ headerShown: false }}>
      <RootStack.Screen name="Tabs"         component={TabNavigator}     />
      <RootStack.Screen name="VehicleStack" component={VehicleNavigator} />
      <RootStack.Screen name="AddDeviceFromProfile" component={AddDeviceFromProfileScreen} />
      <RootStack.Screen name="ApiKeys" component={ApiKeysScreen} />
    </RootStack.Navigator>
  );
}