import {
  View,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Text,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { Spacing } from '../../constants/spacing';
import { Fonts } from '../../theme/typography';
import Logo from '../../components/ui/Logo';
import AppText from '../../components/ui/Typography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AddDeviceForm from '../../components/forms/AddDeviceForm';
import { useVehicles } from '../../hooks/useVehicles';
import { useI18n } from '../../i18n';

// Écran racine monté tant que le compte authentifié n'a aucun traceur.
export default function AddDeviceScreen() {
  const { tr } = useI18n();
  const insets = useSafeAreaInsets();
  const { refetch } = useVehicles();

  const handleAddDeviceSuccess = async () => {
    await refetch();
    Alert.alert(tr('Appareil connecté', 'Device connected'), tr('Votre dispositif est prêt à être suivi.', 'Your device is ready to be tracked.'));
  };

  return (
    <View style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={[styles.header, { paddingTop: insets.top + Spacing.lg }]}>
            <Logo tone="white" size={30} />
            <AppText variant="label" color={Colors.cyan300} style={{ marginTop: 24 }}>
              {tr('Première connexion', 'First connection')}
            </AppText>
            <Text style={styles.title}>{tr('Connectez votre traceur', 'Connect your tracker')}</Text>
            <Text style={styles.subtitle}>
              {tr(
                'Saisissez l’identifiant unique inscrit sur le boîtier de votre traceur GPS FAUCON pour accéder au suivi.',
                'Enter the unique identifier printed on your FAUCON GPS tracker to start tracking.'
              )}
            </Text>
          </View>

          <View style={styles.body}>
            <View style={styles.stepRow}>
              <Ionicons name="hardware-chip-outline" size={18} color={Colors.primary} />
              <Text style={styles.stepText}>
                {tr('Le suivi démarre dès que l’appareil est enregistré.', 'Tracking starts as soon as the device is registered.')}
              </Text>
            </View>
            <AddDeviceForm onSuccess={handleAddDeviceSuccess} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.darkSurface },
  scroll: { flexGrow: 1, backgroundColor: Colors.offWhite },
  header: {
    backgroundColor: Colors.darkSurface,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl + 8,
    gap: 6,
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: 23,
    letterSpacing: -0.3,
    color: Colors.white,
    marginTop: 6,
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.darkTextSecondary,
    marginTop: 2,
  },
  body: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xxl,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    borderRadius: 3,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  stepText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
  },
});
