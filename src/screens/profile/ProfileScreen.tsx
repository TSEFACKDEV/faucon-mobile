import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';
import { Fonts } from '../../theme/typography';
import { useAuthStore } from '../../store/authStore';
import { disconnectSocket } from '../../services/socketClient';
import { useToastStore } from '../../store/toastStore';
import { useI18n } from '../../i18n';
import { RootStackParamList } from '../../navigation/MainNavigator';
import LanguageSwitch from '../../components/ui/LanguageSwitch';

interface SettingRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress?: () => void;
  rightElement?: React.ReactNode;
  danger?: boolean;
}

const SettingRow = ({ icon, label, onPress, rightElement, danger }: SettingRowProps) => (
  <TouchableOpacity
    style={styles.settingRow}
    onPress={onPress}
    disabled={!onPress && !rightElement}
    activeOpacity={0.7}
  >
    <View style={styles.settingIcon}>
      <Ionicons name={icon} size={17} color={danger ? Colors.dangerStrong : Colors.primary} />
    </View>
    <Text style={[styles.settingLabel, danger && styles.settingLabelDanger]}>{label}</Text>
    {rightElement ?? (
      onPress && <Ionicons name="chevron-forward" size={16} color={Colors.neutral500} />
    )}
  </TouchableOpacity>
);

// Profil recentré sur l'utile : identité, intégrations API, langue, support
// et déconnexion. Les dispositifs sont dans l'onglet dédié (pas de doublon).
export default function ProfileScreen() {
  const { t, tr, language } = useI18n();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const handleLogout = () => {
    Alert.alert(
      t('profile.logoutTitle'),
      t('profile.logoutMessage'),
      [
        { text: t('profile.cancel'), style: 'cancel' },
        {
          text: t('profile.disconnect'),
          style: 'destructive',
          onPress: async () => {
            disconnectSocket();
            try {
              await logout();
            } catch {
              useToastStore.getState().show(t('profile.logoutError'), 'danger');
            }
          },
        },
      ]
    );
  };

  const showStaticInfo = (title: string, message: string) => Alert.alert(title, message);

  const initials = (() => {
    const name = user?.userName?.trim();
    if (!name) return '??';
    const words = name.split(/\s+/).filter(Boolean);
    const letters = words.length > 1 ? words.slice(0, 2).map((w) => w[0]) : [...words[0]].slice(0, 2);
    return letters.join('').toUpperCase();
  })();

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.eyebrow}>{t('profile.title').toUpperCase()}</Text>
        <View style={styles.identity}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName} numberOfLines={1}>{user?.userName ?? tr('Utilisateur', 'User')}</Text>
            <Text style={styles.userEmail} numberOfLines={1}>{user?.email ?? ''}</Text>
            {user?.telephone ? <Text style={styles.userPhone}>{user.telephone}</Text> : null}
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{tr('Intégrations', 'Integrations')}</Text>
        <View style={styles.group}>
          <SettingRow
            icon="key-outline"
            label={t('profile.apiKeys')}
            onPress={() => navigation.navigate('ApiKeys')}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('profile.language')}</Text>
        <View style={styles.group}>
          <SettingRow
            icon="language-outline"
            label={language === 'fr' ? t('profile.french') : t('profile.english')}
            rightElement={<LanguageSwitch tone="light" />}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('profile.support')}</Text>
        <View style={styles.group}>
          <SettingRow
            icon="shield-checkmark-outline"
            label={t('profile.privacy')}
            onPress={() => showStaticInfo(t('profile.privacy'), t('profile.privacyText'))}
          />
          <View style={styles.divider} />
          <SettingRow
            icon="help-buoy-outline"
            label={t('profile.help')}
            onPress={() => showStaticInfo(t('profile.help'), t('profile.helpText'))}
          />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.group}>
          <SettingRow icon="log-out-outline" label={t('profile.logout')} onPress={handleLogout} danger />
        </View>
      </View>

      <Text style={styles.version}>{t('profile.version')}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.offWhite },

  header: {
    backgroundColor: Colors.darkSurface,
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 14,
  },
  eyebrow: {
    fontFamily: Fonts.monoMedium,
    fontSize: 10,
    letterSpacing: 1.4,
    color: Colors.cyan300,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 4,
    backgroundColor: Colors.darkSurfaceAlt,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: Fonts.bold, fontSize: 18, color: Colors.white },
  userName: { fontFamily: Fonts.bold, fontSize: 18, color: Colors.white },
  userEmail: { fontFamily: Fonts.regular, fontSize: 12.5, color: Colors.darkTextSecondary, marginTop: 2 },
  userPhone: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.darkTextSecondary, marginTop: 2 },

  section: { marginTop: 20, paddingHorizontal: 16 },
  sectionTitle: {
    fontFamily: Fonts.monoMedium,
    fontSize: 10,
    color: Colors.textMuted,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    marginBottom: 8,
    marginLeft: 2,
  },
  group: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 4,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 14,
    gap: 12,
    minHeight: 50,
  },
  settingIcon: {
    width: 30,
    height: 30,
    borderRadius: 3,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingLabel: { flex: 1, fontFamily: Fonts.medium, fontSize: 14, color: Colors.textPrimary },
  settingLabelDanger: { color: Colors.dangerStrong },
  divider: { height: 1, backgroundColor: Colors.border, marginLeft: 56 },

  version: {
    fontFamily: Fonts.mono,
    textAlign: 'center',
    fontSize: 9.5,
    color: Colors.textMuted,
    marginTop: 24,
    marginBottom: 32,
    letterSpacing: 0.4,
  },
});
