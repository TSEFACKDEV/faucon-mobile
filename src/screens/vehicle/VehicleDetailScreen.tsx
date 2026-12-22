import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, ActivityIndicator, Alert, Share,
} from 'react-native';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRoute, useNavigation, RouteProp, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import OsmMapView, { OsmMarker } from '../../components/map/OsmMapView';
import { Colors } from '../../constants/colors';
import { Fonts } from '../../theme/typography';
import Badge from '../../components/ui/Badge';
import { useVehicleStore } from '../../store/vehicleStore';
import { vehicleService } from '../../services/vehicleService';
import { Vehicle, DiagnosticTraceur } from '../../types';
import { formatSpeed, formatBattery, formatCoords, formatTime, formatRelativeTime, isDeviceOffline, isDeviceStopped, displayDeviceId } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/errors';
import { useToastStore } from '../../store/toastStore';
import ModeSelector from '../../components/vehicle/ModeSelector';
import SpeedLimitConfig from '../../components/vehicle/SpeedLimitConfig';
import GeofenceConfig from '../../components/vehicle/GeofenceConfig';
import DailyReportPanel from '../../components/vehicle/DailyReportPanel';
import RemoteActions from '../../components/vehicle/RemoteActions';
import PhoneAlerteConfig from '../../components/vehicle/PhoneAlerteConfig';
import { MAPTILER_TILE_URL } from '../../constants/mapTiles';
import { useI18n } from '../../i18n';
import { useVehicles } from '../../hooks/useVehicles';

type RouteParams = { vehiculeId: string };

export default function VehicleDetailScreen() {
  const { tr } = useI18n();
  const route     = useRoute<RouteProp<Record<string, RouteParams>, string>>();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { vehiculeId } = route.params;

  const { vehicles, livePositions, lastMovedAt } = useVehicleStore();
  const lastCommandeUpdate = useVehicleStore((s) => s.lastCommandeUpdate);

  const [vehicle,   setVehicle]   = useState<Vehicle | null>(null);
  const [loading,   setLoading]   = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'infos' | 'reglages' | 'rapport' | 'actions'>('infos');
  const { refetch: refetchVehicles } = useVehicles();
  // Réponse à la commande INFO (modèle / version du firmware renvoyés par
  // le traceur) — affichée le temps de l'écran.
  const [infosTraceur, setInfosTraceur] = useState<string | null>(null);
  const [chargementInfos, setChargementInfos] = useState(false);

  const livePos = livePositions[vehiculeId] ?? null;

  // Dernier diagnostic reçu du traceur (canal /diag). On privilégie celui
  // du store (mis à jour en temps réel par le WebSocket) et on retombe
  // sur celui renvoyé par l'API lors du chargement.
  const diagnostic: DiagnosticTraceur | null =
    vehicles.find((v) => v.id === vehiculeId)?.dernierDiagnostic
    ?? vehicle?.dernierDiagnostic
    ?? null;

  // Réponse à la commande INFO : le firmware renvoie dans le détail de
  // l'ACK un résumé du type "FAUCON-C3-72x40 v12.1 WORK".
  useEffect(() => {
    if (!lastCommandeUpdate) return;
    if (lastCommandeUpdate.codeCommande !== 'INFO') return;
    setChargementInfos(false);
    if (lastCommandeUpdate.statutExecution === 'SUCCESS') {
      setInfosTraceur(lastCommandeUpdate.parametres?.detail ?? null);
    } else if (lastCommandeUpdate.statutExecution === 'FAILED') {
      setInfosTraceur(null);
      useToastStore.getState().show(
        lastCommandeUpdate.parametres?.detail === 'commande inconnue'
          ? tr('Ce traceur ne connaît pas la commande INFO — son firmware est antérieur à la v12.1.', 'This tracker does not support the INFO command — its firmware is older than v12.1.')
          : tr('Le traceur a refusé la lecture de ses informations.', 'The tracker refused to read its information.'),
        'danger'
      );
    }
  }, [lastCommandeUpdate]);

  const handleReadInfos = async () => {
    if (chargementInfos) return;
    setChargementInfos(true);
    try {
      await vehicleService.readInfos(vehiculeId);
    } catch (err) {
      setChargementInfos(false);
      useToastStore.getState().show(
        getErrorMessage(err, tr('Impossible de demander les informations au traceur. Vérifiez votre connexion.', 'Unable to request information from the tracker. Check your connection.')),
        'danger'
      );
    }
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await vehicleService.getVehicleById(vehiculeId);
        setVehicle(data);
      } catch (err) {
        console.error('[VehicleDetail]', err);
        const message = getErrorMessage(err, tr('Impossible de charger ce dispositif. Vérifiez votre connexion, puis réessayez.', 'Unable to load this device. Check your connection and try again.'));
        setLoadError(message);
        useToastStore.getState().show(message, 'danger');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [vehiculeId]);

  // Refresh silencieux quand l'écran reprend le focus (retour depuis un
  // autre écran) ou périodiquement toutes les 30s pour que modeActuel,
  // limiteVitesse, etc. ne soient jamais trop éloignés de la réalité.
  const refreshSilently = useCallback(async () => {
    try {
      const data = await vehicleService.getVehicleById(vehiculeId);
      setVehicle(data);
    } catch { /* silencieux — le chargement initial a déjà affiché l'état */ }
  }, [vehiculeId]);

  useFocusEffect(
    useCallback(() => {
      refreshSilently();
    }, [refreshSilently])
  );

  const refreshTimerRef = useRef<ReturnType<typeof setInterval>>(null);
  useEffect(() => {
    refreshTimerRef.current = setInterval(refreshSilently, 30_000);
    return () => clearInterval(refreshTimerRef.current);
  }, [refreshSilently]);

  // Sync avec les données live du store — resynchronise les champs que
  // vehicleStore.updateLivePosition met à jour à chaque trame (contact,
  // batterie) ainsi que modeActuel qui peut changer via le firmware.
  useEffect(() => {
    const storeVehicle = vehicles.find(v => v.id === vehiculeId);
    if (storeVehicle && vehicle) {
      setVehicle(prev => prev ? {
        ...prev,
        derniereCommunication: storeVehicle.derniereCommunication,
        niveauBatterie: storeVehicle.niveauBatterie,
        modeActuel: storeVehicle.modeActuel,
      } : prev);
    }
  }, [vehicles]);

  const handlePlayback = () => {
    navigation.navigate('Playback', { vehiculeId });
  };

  const handleShare = async () => {
    const pos = livePos;
    const posText = pos
      ? `${tr('Dernière position', 'Last position')} : ${pos.latitude.toFixed(5)}, ${pos.longitude.toFixed(5)} (${formatTime(pos.horodatage)})`
      : tr('Aucune position récente disponible.', 'No recent position available.');
    const idLine = vehicle?.imei ? `IMEI ${vehicle.imei}` : `${tr('Traceur', 'Tracker')} ${vehicle?.trackerId ?? tr('inconnu', 'unknown')}`;
    try {
      await Share.share({
        message: `${vehicle?.nom ?? ''} — ${vehicle ? displayDeviceId(vehicle) : ''} (${idLine})\n${posText}`,
      });
    } catch { /* partage annulé */ }
  };

  const handleDelete = () => {
    if (!vehicle) return;
    Alert.alert(
      tr('Supprimer le traceur', 'Delete tracker'),
      tr(`Retirer « ${vehicle.nom} » de votre compte ?`, `Remove "${vehicle.nom}" from your account?`),
      [
        { text: tr('Annuler', 'Cancel'), style: 'cancel' },
        {
          text: tr('Supprimer', 'Delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              await vehicleService.deleteVehicle(vehicle.id);
              await refetchVehicles();
              navigation.goBack();
            } catch (err) {
              Alert.alert(tr('Erreur', 'Error'), getErrorMessage(err, tr('Impossible de supprimer ce traceur pour le moment.', 'Unable to delete this tracker right now.')));
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  if (!vehicle) {
    return (
      <View style={styles.centered}>
        <Ionicons
          name={loadError ? 'cloud-offline-outline' : 'cube-outline'}
          size={40}
          color={loadError ? Colors.dangerStrong : Colors.textMuted}
        />
        <Text style={[styles.introuvableText, loadError && { color: Colors.dangerStrong }]}>
          {loadError ?? tr('Dispositif introuvable. Il a peut-être été supprimé de votre compte.', 'Device not found. It may have been removed from your account.')}
        </Text>
        <TouchableOpacity
          style={styles.retryBtn}
          onPress={() => {
            setLoading(true);
            setLoadError(null);
            vehicleService.getVehicleById(vehiculeId)
              .then(setVehicle)
              .catch(err => {
                const message = getErrorMessage(err, tr('Impossible de charger ce dispositif. Vérifiez votre connexion, puis réessayez.', 'Unable to load this device. Check your connection and try again.'));
                setLoadError(message);
                useToastStore.getState().show(message, 'danger');
              })
              .finally(() => setLoading(false));
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="refresh" size={14} color={Colors.white} />
          <Text style={styles.retryText}>{tr('Réessayer', 'Retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const offline = isDeviceOffline(livePos ?? undefined, vehicle.derniereCommunication);
  const stopped = isDeviceStopped(lastMovedAt[vehiculeId]);
  const lowBattery = vehicle.niveauBatterie < 20;

  // Tone et label doivent parler de la MÊME chose : `niveauBatterie < 20`
  // forçait auparavant un badge rouge alors que le libellé restait
  // "EN MOUVEMENT" — lu comme une alarme de mouvement/connexion alors que
  // c'était juste la batterie. La batterie faible s'affiche maintenant
  // explicitement dans le libellé plutôt que via une couleur muette.
  const statusTone: 'danger' | 'success' | 'warning' | 'neutral' =
    offline ? 'neutral' :
    lowBattery ? 'danger' :
    stopped ? 'warning' :
    'success';

  const statusLabel =
    offline ? tr('HORS LIGNE', 'OFFLINE') :
    lowBattery ? tr('BATTERIE FAIBLE', 'LOW BATTERY') :
    stopped ? tr('ARRÊTÉ', 'IDLE') : tr('EN MOUVEMENT', 'MOVING');

  return (
    <View style={styles.container}>

      {/* ── HEADER ── */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="arrow-back" size={22} color={Colors.white} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>{vehicle.nom}</Text>
          <Badge label={statusLabel} tone={statusTone} style={styles.statusBadge} />
        </View>
        <TouchableOpacity style={styles.playbackBtn} onPress={handlePlayback} accessibilityLabel={tr('Rejouer le trajet', 'Replay trip')}>
          <Ionicons name="play-circle-outline" size={26} color={Colors.white} />
        </TouchableOpacity>
      </View>

      {/* ── CARTE MINI ── */}
      {livePos ? (
        <View style={styles.mapContainer}>
          <OsmMapView
            style={StyleSheet.absoluteFill}
            initialRegion={{
              latitude:       livePos.latitude,
              longitude:      livePos.longitude,
              latitudeDelta:  0.02,
              longitudeDelta: 0.02,
            }}
            tileUrlTemplate={MAPTILER_TILE_URL}
            zoomControlsBottom={44}
            markers={[{
              id: vehicle.id,
              latitude: livePos.latitude,
              longitude: livePos.longitude,
              color: Colors.primary,
              label: vehicle.nom,
            } as OsmMarker]}
          />

          {/* Overlay infos sur la carte */}
          <View style={styles.mapOverlay}>
            <View style={styles.coordBadge}>
              <Ionicons name="location" size={11} color={Colors.primary} />
              <Text style={styles.coordText}>
                {formatCoords(livePos.latitude, livePos.longitude)}
              </Text>
            </View>
            <Text style={styles.updateText}>
              {tr('Mis à jour à', 'Updated at')} {formatTime(livePos.horodatage)}
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.noGps}>
          <Ionicons name="location-outline" size={32} color={Colors.textMuted} />
          <Text style={styles.noGpsText}>{tr('Aucune position reçue', 'No position received')}</Text>
        </View>
      )}

      {/* ── STATS RAPIDES ── */}
      <View style={styles.statsRow}>
        <QuickStat
          icon="speedometer-outline"
          label={tr('Vitesse', 'Speed')}
          value={livePos ? formatSpeed(livePos.vitesse) : '--'}
        />
        <View style={styles.statDivider} />
        <QuickStat
          icon="battery-half-outline"
          label={tr('Batterie', 'Battery')}
          value={formatBattery(vehicle.niveauBatterie)}
          valueColor={vehicle.niveauBatterie < 20 ? Colors.dangerStrong
                    : vehicle.niveauBatterie < 50 ? Colors.warningStrong
                    : Colors.successStrong}
        />
        <View style={styles.statDivider} />
        <QuickStat
          icon="radio-outline"
          label={tr('Mode', 'Mode')}
          value={vehicle.modeActuel}
        />
        <View style={styles.statDivider} />
        <QuickStat
          icon="navigate-outline"
          label={tr('Cap', 'Heading')}
          value={livePos?.cap != null ? `${Math.round(livePos.cap)}°` : '--'}
        />
      </View>

      {/* ── ONGLETS ── */}
      <View style={styles.tabs}>
        {[
          { key: 'infos',    label: tr('Infos', 'Info'),       icon: 'information-circle-outline' },
          { key: 'reglages', label: tr('Réglages', 'Settings'), icon: 'options-outline'            },
          { key: 'rapport',  label: tr('Rapport', 'Report'),    icon: 'bar-chart-outline'          },
          { key: 'actions',  label: tr('Actions', 'Actions'),   icon: 'flash-outline'              },
        ].map(tab => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
            onPress={() => setActiveTab(tab.key as typeof activeTab)}
          >
            <Ionicons
              name={tab.icon as keyof typeof Ionicons.glyphMap}
              size={16}
              color={activeTab === tab.key ? Colors.primary : Colors.textMuted}
            />
            <Text style={[
              styles.tabText,
              activeTab === tab.key && styles.tabTextActive,
            ]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── CONTENU ONGLET ── */}
      {/* key=activeTab : un fondu doux (200ms) accompagne chaque changement
          d'onglet au lieu d'un rendu instantané. */}
      <ScrollView
        key={activeTab}
        style={styles.tabContent}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      >

        {/* INFOS */}
        {activeTab === 'infos' && (
          <View style={{ gap: 12 }}>
            {vehicle.trackerId && <InfoRow label={tr('ID Traceur', 'Tracker ID')} value={vehicle.trackerId} mono />}
            {vehicle.imei      && <InfoRow label="IMEI"       value={vehicle.imei}      mono />}
            <InfoRow label={tr('Nom', 'Name')}          value={vehicle.nom} />
            <InfoRow label={tr('Mode actuel', 'Current mode')}  value={vehicle.modeActuel} />
            <InfoRow label={tr('Batterie', 'Battery')}     value={formatBattery(vehicle.niveauBatterie)} />
            <InfoRow label={tr('Dernière communication', 'Last communication')} value={vehicle.derniereCommunication ? formatTime(vehicle.derniereCommunication) : tr('Aucune', 'None')} />
            <InfoRow
              label={tr('Support', 'Mount')}
              value={vehicle.estColle == null ? tr('État inconnu', 'Unknown state') : (vehicle.estColle ? tr('Collé au support', 'Attached to mount') : tr('Décollé', 'Detached'))}
              valueColor={vehicle.estColle == null ? Colors.textMuted : (vehicle.estColle ? Colors.successStrong : Colors.dangerStrong)}
            />
            {livePos && (
              <>
                <InfoRow label={tr('Latitude', 'Latitude')}  value={String(livePos.latitude.toFixed(6))}  mono />
                <InfoRow label={tr('Longitude', 'Longitude')} value={String(livePos.longitude.toFixed(6))} mono />
                <InfoRow label={tr('Vitesse', 'Speed')}   value={formatSpeed(livePos.vitesse)} />
                {livePos.cap != null && (
                  <InfoRow label={tr('Cap', 'Heading')} value={`${Math.round(livePos.cap)}°`} />
                )}
                <InfoRow label={tr('Source', 'Source')} value={livePos.source ?? 'tcp'} />
                {livePos.satellites != null && (
                  <InfoRow label={tr('Satellites GPS', 'GPS satellites')} value={String(livePos.satellites)} />
                )}
                {livePos.signal != null && (
                  <InfoRow label={tr('Signal réseau', 'Network signal')} value={`${livePos.signal}%`} />
                )}
              </>
            )}
            {vehicle.limiteVitesse && (
              <InfoRow
                label={tr('Limite configurée', 'Configured limit')}
                value={`${vehicle.limiteVitesse.seuilKmh} km/h (${vehicle.limiteVitesse.estActive ? tr('active', 'active') : tr('inactive', 'inactive')})`}
              />
            )}
            {vehicle.perimetreGeofence && (
              <InfoRow
                label={tr('Zone de sécurité', 'Safety zone')}
                value={`${vehicle.perimetreGeofence.nom} — ${tr('rayon', 'radius')} ${vehicle.perimetreGeofence.rayonMetres}m`}
              />
            )}

            {/* ── ÉTAT RÉEL DU TRACEUR ──
                Source : diagnostic périodique publié par le firmware sur
                faucon/<trackerId>/diag (toutes les 5 min) + lecture directe
                via la commande INFO. C'est la seule façon de connaître
                l'état du boîtier : rien de tout cela n'existe dans les
                trames de position. */}
            <View style={{ gap: 8, marginTop: 8 }}>
              <Text style={styles.sectionTitle}>{tr('État du traceur', 'Tracker status')}</Text>

              {diagnostic ? (
                <>
                  <InfoRow label={tr('Modèle', 'Model')} value={diagnostic.modele ?? '—'} />
                  <InfoRow label="Firmware" value={diagnostic.version ?? '—'} />
                  <InfoRow label={tr('Mode appliqué', 'Applied mode')} value={diagnostic.mode ?? '—'} />
                  <InfoRow
                    label={tr('Dernier diagnostic', 'Last diagnostic')}
                    value={formatRelativeTime(diagnostic.horodatage)}
                  />
                  <InfoRow
                    label={tr('Redémarrages', 'Restarts')}
                    value={`${diagnostic.nbWatchdog} watchdog · ${diagnostic.nbBrownout} brownout · ${diagnostic.nbPanique} ${tr('panique', 'panic')}`}
                  />
                  <InfoRow label={tr('Dernière cause', 'Last cause')} value={diagnostic.causeReset ?? '—'} />
                  {diagnostic.dernierArret && diagnostic.dernierArret !== '?' && (
                    <InfoRow label={tr('Dernier arrêt', 'Last stop')} value={diagnostic.dernierArret} />
                  )}
                  <InfoRow
                    label={tr('Mémoire libre', 'Free memory')}
                    value={diagnostic.heapLibre ? `${Math.round(diagnostic.heapLibre / 1024)} ${tr('Ko', 'KB')}` : '—'}
                  />
                  <InfoRow
                    label={tr('Journal flash', 'Flash log')}
                    value={
                      diagnostic.fileNombre
                        ? `${diagnostic.fileNombre} ${tr('position(s) en attente', 'position(s) pending')}`
                        : tr('vide', 'empty')
                    }
                  />
                  {diagnostic.positionsPerdues > 0 && (
                    <InfoRow
                      label={tr('Positions perdues', 'Lost positions')}
                      value={String(diagnostic.positionsPerdues)}
                    />
                  )}
                  {diagnostic.i2cRecuperations > 0 && (
                    <InfoRow
                      label={tr('Récupérations I2C', 'I2C recoveries')}
                      value={String(diagnostic.i2cRecuperations)}
                    />
                  )}
                </>
              ) : (
                <Text style={styles.diagVide}>
                  {tr('Aucun diagnostic reçu — le traceur n’a pas encore publié son état de santé (firmware v12.1 requis).', 'No diagnostic received — the tracker has not published its health status yet (firmware v12.1 required).')}
                </Text>
              )}

              <TouchableOpacity
                style={[styles.readInfosBtn, chargementInfos && styles.readInfosBtnBusy]}
                onPress={handleReadInfos}
                disabled={chargementInfos}
                activeOpacity={0.7}
              >
                {chargementInfos ? (
                  <ActivityIndicator size="small" color={Colors.primary} />
                ) : (
                  <Ionicons name="information-circle-outline" size={16} color={Colors.primary} />
                )}
                <Text style={styles.readInfosBtnText}>
                  {chargementInfos ? tr('Interrogation...', 'Querying...') : 'Interroger le traceur'}
                </Text>
              </TouchableOpacity>

              {infosTraceur && (
                <View style={styles.infosBox}>
                  <Text style={styles.infosBoxText}>{infosTraceur}</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* RÉGLAGES : mode, vitesse, zone, numéro d'alerte */}
        {activeTab === 'reglages' && (
          <View style={{ gap: 24 }}>
            <View style={{ gap: 10 }}>
              <Text style={styles.sectionTitle}>{tr('Mode de fonctionnement', 'Operating mode')}</Text>
              <ModeSelector
                vehiculeId={vehiculeId}
                currentMode={vehicle.modeActuel}
                onUpdated={(mode) => setVehicle(prev => prev ? { ...prev, modeActuel: mode } : prev)}
              />
            </View>
            <View style={{ gap: 10 }}>
              <Text style={styles.sectionTitle}>{tr('Limite de vitesse', 'Speed limit')}</Text>
              <SpeedLimitConfig
                vehiculeId={vehiculeId}
                current={vehicle.limiteVitesse ?? null}
                onUpdated={(limit) => setVehicle(prev =>
                  prev ? { ...prev, limiteVitesse: limit } : prev
                )}
              />
            </View>
            <View style={{ gap: 10 }}>
              <Text style={styles.sectionTitle}>{tr('Zone de sécurité', 'Safety zone')}</Text>
              <GeofenceConfig
                vehiculeId={vehiculeId}
                current={vehicle.perimetreGeofence ?? null}
                vehiclePosition={livePos ? { latitude: livePos.latitude, longitude: livePos.longitude } : null}
                onUpdated={(geofence) => setVehicle(prev =>
                  prev ? { ...prev, perimetreGeofence: geofence } : prev
                )}
              />
            </View>
            <View style={{ gap: 10 }}>
              <Text style={styles.sectionTitle}>{tr('Alerte par téléphone', 'Phone alert')}</Text>
              <PhoneAlerteConfig
                vehiculeId={vehiculeId}
                current={vehicle.telephoneAlerte}
                onUpdated={(telephone) => setVehicle(prev => prev ? { ...prev, telephoneAlerte: telephone } : prev)}
              />
            </View>
          </View>
        )}

        {/* RAPPORT */}
        {activeTab === 'rapport' && (
          <DailyReportPanel vehiculeId={vehiculeId} />
        )}

        {/* ACTIONS */}
        {activeTab === 'actions' && (
          <RemoteActions vehiculeId={vehiculeId} />
        )}

        {/* PARTAGE / SUPPRESSION (déplacés depuis la liste des dispositifs) */}
        {activeTab === 'infos' && (
          <View style={styles.secondaryActions}>
            <TouchableOpacity style={styles.secondaryBtn} onPress={handleShare} activeOpacity={0.7}>
              <Ionicons name="share-social-outline" size={16} color={Colors.primary} />
              <Text style={styles.secondaryBtnText}>{tr('Partager la position', 'Share position')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.secondaryBtn, styles.secondaryBtnDanger]} onPress={handleDelete} activeOpacity={0.7}>
              <Ionicons name="trash-outline" size={16} color={Colors.dangerStrong} />
              <Text style={[styles.secondaryBtnText, { color: Colors.dangerStrong }]}>{tr('Supprimer le traceur', 'Delete tracker')}</Text>
            </TouchableOpacity>
          </View>
        )}

      </ScrollView>
    </View>
  );
}

// ── Composants internes ────────────────────────────────────────────

const QuickStat = ({
  icon, label, value, valueColor,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  valueColor?: string;
}) => (
  <View style={styles.quickStat}>
    <Ionicons name={icon} size={16} color={Colors.primary} />
    <Text style={[styles.quickStatValue, valueColor ? { color: valueColor } : {}]}>
      {value}
    </Text>
    <Text style={styles.quickStatLabel}>{label}</Text>
  </View>
);

const InfoRow = ({
  label, value, mono, valueColor,
}: {
  label: string;
  value: string;
  mono?: boolean;
  valueColor?: string;
}) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={[styles.infoValue, mono && styles.infoValueMono, valueColor ? { color: valueColor } : null]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.offWhite },
  centered:  { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10, padding: 24 },
  introuvableText: {
    fontSize: 13,
    color:    Colors.textSecondary,
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical:   9,
    borderRadius:      4,
    marginTop:         4,
  },
  retryText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.white },

  // HEADER
  header: {
    paddingBottom:     14,
    paddingHorizontal: 16,
    flexDirection:     'row',
    alignItems:        'center',
    gap:               12,
    backgroundColor:   Colors.darkSurface,
  },
  backBtn:       { padding: 4 },
  headerCenter:  { flex: 1, gap: 4 },
  headerTitle:   { fontFamily: Fonts.bold, fontSize: 18, color: Colors.white },
  statusBadge:   { alignSelf: 'flex-start' },
  playbackBtn: { padding: 4 },

  // CARTE
  mapContainer: {
    height: 180,
    position: 'relative',
    backgroundColor: Colors.border,
  },
  mapMarker: {
    width:          36,
    height:         36,
    borderRadius:   18,
    backgroundColor: Colors.primary,
    borderWidth:    2.5,
    borderColor:    Colors.white,
    alignItems:     'center',
    justifyContent: 'center',
  },
  mapOverlay: {
    position:          'absolute',
    bottom:            8,
    left:              8,
    right:             8,
    flexDirection:     'row',
    justifyContent:    'space-between',
    alignItems:        'center',
  },
  coordBadge: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             4,
    backgroundColor: Colors.white,
    borderRadius:    3,
    borderWidth:     1,
    borderColor:     Colors.border,
    paddingHorizontal: 8,
    paddingVertical:   4,
  },
  coordText:  { fontSize: 10, color: Colors.primary, fontFamily: Fonts.medium },
  updateText: {
    fontFamily:      Fonts.mono,
    fontSize:        9.5,
    color:           Colors.white,
    backgroundColor: 'rgba(6,26,40,0.85)',
    borderRadius:    3,
    paddingHorizontal: 7,
    paddingVertical:   3,
  },

  noGps: {
    height:         180,
    backgroundColor: Colors.border,
    alignItems:     'center',
    justifyContent: 'center',
    gap:            8,
  },
  noGpsText: { fontSize: 13, color: Colors.textMuted },

  // STATS
  statsRow: {
    flexDirection:   'row',
    backgroundColor: Colors.white,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  quickStat: {
    flex:           1,
    alignItems:     'center',
    gap:            3,
  },
  quickStatValue: {
    fontFamily: Fonts.semibold,
    fontSize:   14,
    color:      Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  quickStatLabel: {
    fontFamily: Fonts.mono,
    fontSize: 8.5,
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statDivider:    { width: 1, backgroundColor: Colors.border },

  // ONGLETS
  tabs: {
    flexDirection:   'row',
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  tab: {
    flex:           1,
    alignItems:     'center',
    paddingVertical: 10,
    gap:            3,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive:     { borderBottomColor: Colors.primary },
  tabText:       { fontFamily: Fonts.medium, fontSize: 10.5, color: Colors.textMuted },
  tabTextActive: { color: Colors.primary, fontFamily: Fonts.semibold },
  tabContent:    { flex: 1 },

  // INFO ROW
  infoRow: {
    backgroundColor:  Colors.white,
    borderRadius:     3,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection:    'row',
    justifyContent:   'space-between',
    alignItems:       'center',
    gap:              12,
    borderWidth:      1,
    borderColor:      Colors.border,
  },
  infoLabel:     { fontFamily: Fonts.regular, fontSize: 12.5, color: Colors.textSecondary },
  infoValue:     { fontFamily: Fonts.semibold, fontSize: 12.5, color: Colors.textPrimary, maxWidth: '60%', textAlign: 'right' },
  infoValueMono: { fontFamily: Fonts.mono, fontVariant: ['tabular-nums'], fontSize: 11.5 },

  // ÉTAT DU TRACEUR
  sectionTitle:  { fontFamily: Fonts.monoMedium, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: Colors.textMuted },
  diagVide: {
    fontFamily: Fonts.regular,
    fontSize:    12,
    color:       Colors.textMuted,
    lineHeight: 18,
    backgroundColor: Colors.offWhite,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: Colors.border,
    padding:     12,
  },
  readInfosBtn: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:   'center',
    gap:               8,
    backgroundColor:   Colors.white,
    borderRadius:      4,
    paddingVertical:   11,
    borderWidth:       1,
    borderColor:       Colors.primary,
  },
  readInfosBtnBusy: { opacity: 0.6 },
  readInfosBtnText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.primary },
  infosBox: {
    backgroundColor: Colors.accentLight,
    borderRadius:    3,
    padding:         12,
    borderWidth:     1,
    borderColor:     Colors.cyan100,
  },
  infosBoxText: { fontFamily: Fonts.monoMedium, fontSize: 11.5, color: Colors.accentDark },

  secondaryActions: { gap: 10, marginTop: 16 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  secondaryBtnDanger: { borderColor: Colors.dangerTint, backgroundColor: Colors.dangerTint },
  secondaryBtnText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.primary },
});
