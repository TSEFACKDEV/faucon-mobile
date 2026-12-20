import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { Fonts } from '../../theme/typography';
import BrandBar from '../../components/ui/BrandBar';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { useVehicleStore } from '../../store/vehicleStore';
import { vehicleService } from '../../services/vehicleService';
import { useVehicles } from '../../hooks/useVehicles';
import { Vehicle } from '../../types';
import { displayDeviceId, isDeviceOffline, isDeviceStopped } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/errors';
import { useToastStore } from '../../store/toastStore';
import { useI18n } from '../../i18n';

export default function DevicesScreen() {
  const { tr } = useI18n();
  const navigation = useNavigation<any>();
  const { livePositions, lastMovedAt, activeVehicleId, setActiveVehicleId } = useVehicleStore();
  const { vehicles, refetch } = useVehicles();

  const [refreshing, setRefreshing] = useState(false);
  const [renaming, setRenaming]     = useState<Vehicle | null>(null);
  const [newName, setNewName]       = useState('');
  const [saving, setSaving]         = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
    } catch (err) {
      useToastStore.getState().show(
        getErrorMessage(err, tr('Impossible de rafraîchir la liste. Vérifiez votre connexion, puis réessayez.', 'Unable to refresh the list. Check your connection and try again.')),
        'danger'
      );
    } finally {
      setRefreshing(false);
    }
  };

  const handleHistorique = (vehiculeId: string) => {
    navigation.navigate('VehicleStack', { screen: 'Playback', params: { vehiculeId } });
  };

  const handlePosition = (vehicle: Vehicle) => {
    setActiveVehicleId(vehicle.id);
    useVehicleStore.getState().setSelectedId(vehicle.id);
    navigation.navigate('Carte');
  };

  const handleConfig = (vehiculeId: string) => {
    navigation.navigate('VehicleStack', { screen: 'VehicleDetail', params: { vehiculeId } });
  };

  const openRename = (vehicle: Vehicle) => {
    setRenaming(vehicle);
    setNewName(vehicle.nom);
  };

  const confirmRename = async () => {
    if (!renaming || !newName.trim()) return;
    setSaving(true);
    try {
      await vehicleService.updateVehicle(renaming.id, { nom: newName.trim() });
      await refetch();
      setRenaming(null);
    } catch (err) {
      Alert.alert(tr('Erreur', 'Error'), getErrorMessage(err, tr('Impossible de renommer ce dispositif pour le moment.', 'Unable to rename this device right now.')));
    } finally {
      setSaving(false);
    }
  };

  const renderCard = ({ item }: { item: Vehicle }) => {
    const pos = livePositions[item.id];
    const offline = isDeviceOffline(pos, item.derniereCommunication);
    const stopped = isDeviceStopped(lastMovedAt[item.id]);
    const statusLabel = offline ? tr('Hors ligne', 'Offline') : stopped ? tr('Immobilisé', 'Idle') : tr('En mouvement', 'Moving');
    const statusColor = offline ? Colors.textMuted : stopped ? Colors.warningStrong : Colors.successStrong;
    // Icône distincte en plus de la couleur : la couleur seule n'est jamais
    // le seul signal de statut.
    const statusIcon = offline ? 'cloud-offline-outline' : stopped ? 'pause-circle' : 'navigate';
    const batteryColor =
      item.niveauBatterie < 20 ? Colors.dangerStrong :
      item.niveauBatterie < 50 ? Colors.warningStrong :
      Colors.successStrong;
    const isTracked = item.id === activeVehicleId;

    return (
      <TouchableOpacity
        style={[styles.card, isTracked && styles.cardTracked]}
        activeOpacity={0.8}
        onPress={() => handleConfig(item.id)}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={1}>{item.nom}</Text>
              <TouchableOpacity
                onPress={() => openRename(item)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityLabel={tr('Renommer', 'Rename')}
              >
                <Ionicons name="pencil-outline" size={14} color={Colors.neutral500} />
              </TouchableOpacity>
              {isTracked && (
                <View style={styles.trackedBadge}>
                  <Text style={styles.trackedBadgeText}>{tr('SUIVI', 'TRACKED')}</Text>
                </View>
              )}
            </View>
            <View style={styles.subtitleRow}>
              <Text style={styles.subtitle}>{displayDeviceId(item)}</Text>
              <Text style={styles.subtitleSep}>·</Text>
              <Ionicons name={statusIcon} size={11} color={statusColor} />
              <Text style={[styles.subtitle, { color: statusColor, fontFamily: Fonts.semibold }]}> {statusLabel}</Text>
            </View>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>{tr('BATTERIE', 'BATTERY')}</Text>
            <View style={styles.batteryLine}>
              <View style={styles.batteryTrack}>
                <View style={[styles.batteryFill, { width: `${item.niveauBatterie}%`, backgroundColor: batteryColor }]} />
              </View>
              <Text style={[styles.statValue, { color: batteryColor }]}>{item.niveauBatterie}%</Text>
            </View>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>{tr('VITESSE', 'SPEED')}</Text>
            <Text style={styles.statValue}>{pos ? `${Math.round(pos.vitesse)} km/h` : '--'}</Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <ActionButton icon="location-outline" label={tr('Carte', 'Map')} onPress={() => handlePosition(item)} />
          <ActionButton icon="time-outline" label={tr('Historique', 'History')} onPress={() => handleHistorique(item.id)} />
          <ActionButton icon="options-outline" label={tr('Configurer', 'Configure')} onPress={() => handleConfig(item.id)} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <BrandBar
        title={tr('Mes dispositifs', 'My devices')}
        right={
          <View style={styles.totalBadge}>
            <Text style={styles.total}>{vehicles.length}</Text>
          </View>
        }
      />

      <FlatList
        data={vehicles}
        keyExtractor={(v) => v.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[Colors.primary]} tintColor={Colors.primary} />
        }
        ListHeaderComponent={
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => navigation.navigate('AddDeviceFromProfile')}
          >
            <Ionicons name="add" size={18} color={Colors.primary} />
            <Text style={styles.addBtnText}>{tr('Ajouter un traceur', 'Add a tracker')}</Text>
          </TouchableOpacity>
        }
        ListEmptyComponent={
          <EmptyState
            icon="cube-outline"
            title={tr('Aucun dispositif', 'No devices')}
            subtitle={tr('Ajoutez votre premier traceur GPS pour commencer.', 'Add your first GPS tracker to get started.')}
          />
        }
        renderItem={renderCard}
      />

      <Modal visible={!!renaming} transparent animationType="fade" onRequestClose={() => setRenaming(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{tr('Renommer le dispositif', 'Rename device')}</Text>
            <TextInput
              style={styles.modalInput}
              value={newName}
              onChangeText={setNewName}
              placeholder={tr('Nom du dispositif', 'Device name')}
              placeholderTextColor={Colors.neutral500}
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setRenaming(null)}>
                <Text style={styles.modalCancelText}>{tr('Annuler', 'Cancel')}</Text>
              </TouchableOpacity>
              <Button label={tr('Enregistrer', 'Save')} onPress={confirmRename} loading={saving} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const ActionButton = ({
  icon, label, onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) => (
  <TouchableOpacity style={styles.actionBtn} onPress={onPress} activeOpacity={0.7}>
    <Ionicons name={icon} size={17} color={Colors.primary} />
    <Text style={styles.actionLabel}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.offWhite },
  totalBadge: {
    borderWidth: 1,
    borderColor: Colors.darkBorder,
    backgroundColor: Colors.darkSurfaceAlt,
    borderRadius: 3,
    minWidth: 28,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignItems: 'center',
  },
  total: { fontFamily: Fonts.monoMedium, fontSize: 12, color: Colors.white },

  list: { padding: 16, gap: 12, paddingBottom: 32 },

  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.blue200,
    borderRadius: 4,
    paddingVertical: 13,
    marginBottom: 12,
    backgroundColor: Colors.white,
  },
  addBtnText: { fontFamily: Fonts.semibold, color: Colors.primary, fontSize: 13.5 },

  card: {
    backgroundColor: Colors.white,
    borderRadius: 4,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardTracked: {
    borderColor: Colors.primary,
    borderLeftWidth: 3,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trackedBadge: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.blue200,
    borderRadius: 2,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  trackedBadgeText: {
    fontFamily: Fonts.monoMedium,
    fontSize: 8.5,
    letterSpacing: 0.5,
    color: Colors.primary,
  },
  name: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.textPrimary, flexShrink: 1 },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 4 },
  subtitle: { fontFamily: Fonts.mono, fontSize: 11, color: Colors.textMuted },
  subtitleSep: { fontFamily: Fonts.mono, fontSize: 11, color: Colors.neutral300 },

  statsRow: { flexDirection: 'row', gap: 10 },
  statBox: {
    flex: 1,
    backgroundColor: Colors.offWhite,
    borderRadius: 3,
    padding: 10,
    gap: 6,
  },
  statLabel: {
    fontFamily: Fonts.monoMedium,
    fontSize: 9,
    letterSpacing: 0.7,
    color: Colors.textMuted,
  },
  statValue: {
    fontFamily: Fonts.semibold,
    fontSize: 14,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  batteryLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  batteryTrack: { flex: 1, height: 5, borderRadius: 1, backgroundColor: Colors.neutral100, overflow: 'hidden' },
  batteryFill: { height: '100%' },

  actionsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 10,
    marginHorizontal: -4,
  },
  actionBtn: { alignItems: 'center', gap: 4, flex: 1, paddingVertical: 4, minHeight: 48, justifyContent: 'center' },
  actionLabel: { fontFamily: Fonts.medium, fontSize: 10.5, color: Colors.primary },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(4,16,31,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    backgroundColor: Colors.white,
    borderRadius: 4,
    padding: 20,
    gap: 14,
  },
  modalTitle: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.textPrimary },
  modalInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 3,
    paddingHorizontal: 12,
    height: 46,
    fontFamily: Fonts.regular,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  modalActions: { flexDirection: 'row', gap: 10 },
  modalCancel: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalCancelText: { fontFamily: Fonts.semibold, color: Colors.textSecondary },
});
