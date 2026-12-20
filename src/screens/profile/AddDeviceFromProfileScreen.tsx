import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, KeyboardAvoidingView,
  Platform, Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';
import { Fonts } from '../../theme/typography';
import { vehicleService } from '../../services/vehicleService';
import AddDeviceForm, { AddDeviceFormValues } from '../../components/forms/AddDeviceForm';
import { useI18n } from '../../i18n';

// Écran d'ajout accessible depuis l'onglet Dispositifs. La liste des
// traceurs existants reste dans l'onglet Dispositifs : pas de doublon ici.
export default function AddDeviceFromProfileScreen() {
  const { tr } = useI18n();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const handleAddSuccess = async (values: AddDeviceFormValues) => {
    try {
      await vehicleService.getVehicles();
    } catch {
      // La liste sera rafraîchie au prochain chargement.
    }
    Alert.alert(
      tr('Appareil ajouté', 'Device added'),
      tr(`${values.nom} a été connecté avec succès.`, `${values.nom} was connected successfully.`),
      [{ text: 'OK', onPress: () => navigation.goBack() }]
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel={tr('Retour', 'Back')}
          >
            <Ionicons name="arrow-back" size={22} color={Colors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{tr('Ajouter un traceur', 'Add a tracker')}</Text>
        </View>

        <View style={styles.body}>
          <Text style={styles.help}>
            {tr(
              'L’IMEI est inscrit sous le boîtier du traceur. Le code d’activation figure sur l’emballage.',
              'The IMEI is printed under the tracker casing. The activation code is on the packaging.'
            )}
          </Text>
          <AddDeviceForm onSuccess={handleAddSuccess} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.offWhite },
  scroll: { flexGrow: 1, backgroundColor: Colors.offWhite },
  header: {
    paddingBottom: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.darkSurface,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontFamily: Fonts.bold, fontSize: 18, color: Colors.white },
  body: { padding: 20, gap: 16 },
  help: { fontFamily: Fonts.regular, fontSize: 13, lineHeight: 19, color: Colors.textSecondary },
});
