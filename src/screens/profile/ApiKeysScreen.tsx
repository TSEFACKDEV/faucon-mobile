import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import BrandBar from '../../components/ui/BrandBar';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import { apiKeyService } from '../../services/apiKeyService';
import { ApiKey } from '../../types';
import { getErrorMessage } from '../../utils/errors';
import { useToastStore } from '../../store/toastStore';
import { useI18n } from '../../i18n';
import { Fonts } from '../../theme/typography';
import { localeTag } from '../../utils/formatters';

// Gestion des clés API du propriétaire :
// création, affichage du secret une seule fois, révocation.
const formatDate = (iso?: string | null): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(localeTag(), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Douala',
  });
};

export default function ApiKeysScreen() {
  const { tr } = useI18n();
  const navigation = useNavigation();
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [nameModal, setNameModal] = useState(false);
  const [keyName, setKeyName] = useState('');
  const [secret, setSecret] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setKeys(await apiKeyService.list());
    } catch (err) {
      setError(getErrorMessage(err, tr('Impossible de charger vos clés API.', 'Unable to load your API keys.')));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    if (!keyName.trim()) {
      useToastStore.getState().show(tr('Donnez un nom à la clé.', 'Give the key a name.'), 'info');
      return;
    }
    setCreating(true);
    try {
      const created = await apiKeyService.create(keyName);
      setNameModal(false);
      setKeyName('');
      await load();
      if (created.key) setSecret(created.key);
    } catch (err) {
      useToastStore
        .getState()
        .show(getErrorMessage(err, tr('Impossible de créer la clé API.', 'Unable to create the API key.')), 'danger');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = (key: ApiKey) => {
    Alert.alert(
      tr('Révoquer cette clé', 'Revoke this key'),
      tr(`La clé « ${key.nom} » cessera immédiatement de fonctionner. Cette action est définitive.`, `The key “${key.nom}” will stop working immediately. This action is permanent.`),
      [
        { text: tr('Annuler', 'Cancel'), style: 'cancel' },
        {
          text: tr('Révoquer', 'Revoke'),
          style: 'destructive',
          onPress: async () => {
            setRevokingId(key.id);
            try {
              await apiKeyService.revoke(key.id);
              setKeys((prev) => prev.filter((item) => item.id !== key.id));
              useToastStore.getState().show(tr('Clé révoquée.', 'Key revoked.'), 'success');
            } catch (err) {
              useToastStore
                .getState()
                .show(getErrorMessage(err, tr('Impossible de révoquer cette clé.', 'Unable to revoke this key.')), 'danger');
            } finally {
              setRevokingId(null);
            }
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <BrandBar
        title={tr('Clés API', 'API keys')}
        right={
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={12}>
            <Ionicons name="close" size={22} color={Colors.white} />
          </TouchableOpacity>
        }
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Colors.primary} size="large" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Card style={styles.intro}>
            <View style={styles.introRow}>
              <View style={styles.introIcon}>
                <Ionicons name="key-outline" size={20} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.introTitle}>{tr('Intégrations en lecture seule', 'Read-only integrations')}</Text>
                <Text style={styles.introText}>
                  {tr('Une clé donne accès aux positions et alarmes de vos traceurs, jamais au mot de passe ni aux réglages du compte.', 'A key grants access to your trackers’ positions and alerts, never to the password or account settings.')}
                </Text>
              </View>
            </View>
          </Card>

          <Button
            label={tr('Créer une clé API', 'Create an API key')}
            onPress={() => setNameModal(true)}
            style={{ marginTop: 16 }}
          />

          {error ? (
            <Card style={styles.errorCard}>
              <Text style={styles.errorText}>{error}</Text>
              <Button label={tr('Réessayer', 'Retry')} variant="secondary" size="sm" onPress={load} />
            </Card>
          ) : null}

          <Text style={styles.sectionTitle}>{tr('VOS CLÉS', 'YOUR KEYS')}</Text>

          {!loading && keys.length === 0 && !error ? (
            <EmptyState
              icon="key-outline"
              title={tr('Aucune clé API', 'No API keys')}
              subtitle={tr('Créez une clé pour connecter Faucon à vos outils, un tableau de bord ou une application métier.', 'Create a key to connect Faucon to your tools, a dashboard or a business application.')}
            />
          ) : null}

          {keys.map((key) => (
            <Card key={key.id} style={styles.keyCard}>
              <View style={styles.keyHeader}>
                <View style={styles.keyIcon}>
                  <Ionicons name="key" size={18} color={Colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.keyName} numberOfLines={1}>
                    {key.nom}
                  </Text>
                  <Text style={styles.keyPrefix}>{key.prefix}…</Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    !key.estActive && styles.statusBadgeInactive,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      !key.estActive && styles.statusTextInactive,
                    ]}
                  >
                    {key.estActive ? tr('Active', 'Active') : tr('Révoquée', 'Revoked')}
                  </Text>
                </View>
              </View>

              <View style={styles.keyMeta}>
                <Text style={styles.keyMetaText}>
                  {tr('Créée le', 'Created on')} {formatDate(key.dateCreation)}
                </Text>
                {key.derniereUtilisation ? (
                  <Text style={styles.keyMetaText}>
                    {tr('Dernier usage', 'Last used')} : {formatDate(key.derniereUtilisation)}
                  </Text>
                ) : (
                  <Text style={styles.keyMetaText}>{tr('Jamais utilisée', 'Never used')}</Text>
                )}
                <Text style={styles.keyMetaText}>
                  {tr('Portée', 'Scope')} : {(key.scopes ?? ['owner:read']).join(', ')}
                </Text>
              </View>

              {key.estActive ? (
                <TouchableOpacity
                  style={styles.revokeBtn}
                  onPress={() => handleRevoke(key)}
                  disabled={revokingId === key.id}
                >
                  {revokingId === key.id ? (
                    <ActivityIndicator color={Colors.danger} size="small" />
                  ) : (
                    <>
                      <Ionicons name="trash-outline" size={16} color={Colors.danger} />
                      <Text style={styles.revokeText}>{tr('Révoquer', 'Revoke')}</Text>
                    </>
                  )}
                </TouchableOpacity>
              ) : null}
            </Card>
          ))}

          <Text style={styles.footnote}>
            {tr('Conservez la clé dans un coffre-fort de secrets. Ne la mettez jamais dans Git, un site public ou une application distribuée.', 'Keep the key in a secrets vault. Never put it in Git, a public website or a distributed app.')}
          </Text>
        </ScrollView>
      )}

      {/* Création */}
      <Modal
        visible={nameModal}
        transparent
        animationType="fade"
        onRequestClose={() => setNameModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{tr('Nouvelle clé API', 'New API key')}</Text>
            <Text style={styles.modalText}>
              {tr('Donnez un nom qui vous permettra de la reconnaître (ex. « Tableau de bord logistique »).', 'Give it a name you will recognise (e.g. “Logistics dashboard”).')}
            </Text>
            <TextInput
              style={styles.modalInput}
              value={keyName}
              onChangeText={setKeyName}
              placeholder={tr('Nom de la clé', 'Key name')}
              placeholderTextColor={Colors.textMuted}
              autoFocus
              maxLength={60}
            />
            <View style={styles.modalActions}>
              <Button
                label={tr('Annuler', 'Cancel')}
                variant="secondary"
                onPress={() => setNameModal(false)}
                style={{ flex: 1 }}
              />
              <Button
                label={tr('Créer', 'Create')}
                onPress={handleCreate}
                loading={creating}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Secret affiché une seule fois */}
      <Modal
        visible={!!secret}
        transparent
        animationType="fade"
        onRequestClose={() => setSecret(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{tr('Votre clé API', 'Your API key')}</Text>
            <Text style={styles.modalText}>
              {tr('Copiez-la maintenant. Elle ne sera plus jamais affichée.', 'Copy it now. It will never be shown again.')}
            </Text>
            <View style={styles.secretBox}>
              <Text selectable style={styles.secretText}>
                {secret}
              </Text>
            </View>
            <Text style={styles.secretWarning}>
              {tr('Ne la partagez pas et ne la publiez jamais dans un dépôt public.', 'Do not share it and never publish it in a public repository.')}
            </Text>
            <Button label={tr('J’ai copié la clé', 'I copied the key')} onPress={() => setSecret(null)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.offWhite },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 40 },

  intro: { padding: 16 },
  introRow: { flexDirection: 'row', gap: 12 },
  introIcon: {
    width: 38,
    height: 38,
    borderRadius: 4,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introTitle: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textPrimary },
  introText: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.textMuted,
    marginTop: 4,
  },

  errorCard: { padding: 14, gap: 12, marginTop: 16 },
  errorText: { fontSize: 13, color: Colors.dangerStrong },

  sectionTitle: {
    fontFamily: Fonts.monoMedium,
    fontSize: 10,
    color: Colors.textMuted,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 26,
    marginBottom: 8,
    marginLeft: 4,
  },

  keyCard: { padding: 16, marginBottom: 10 },
  keyHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  keyIcon: {
    width: 38,
    height: 38,
    borderRadius: 4,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyName: { fontFamily: Fonts.semibold, fontSize: 14.5, color: Colors.textPrimary },
  keyPrefix: {
    fontSize: 12,
    color: Colors.textMuted,
    fontFamily: Fonts.mono,
    marginTop: 2,
  },
  keyMeta: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 3,
  },
  keyMetaText: { fontSize: 11.5, color: Colors.textMuted },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 2,
    backgroundColor: Colors.primaryLight,
  },
  statusBadgeInactive: { backgroundColor: Colors.neutral100 },
  statusText: { fontSize: 10.5, fontFamily: Fonts.bold, color: Colors.primary },
  statusTextInactive: { color: Colors.textMuted },
  revokeBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 6,
  },
  revokeText: { fontSize: 12.5, fontFamily: Fonts.semibold, color: Colors.danger },

  footnote: {
    fontSize: 11,
    lineHeight: 16,
    color: Colors.textMuted,
    marginTop: 18,
    textAlign: 'center',
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,20,60,0.55)',
    justifyContent: 'center',
    padding: 22,
  },
  modalCard: {
    backgroundColor: Colors.white,
    borderRadius: 4,
    padding: 20,
    gap: 12,
  },
  modalTitle: { fontFamily: Fonts.bold, fontSize: 17, color: Colors.textPrimary },
  modalText: { fontSize: 13, lineHeight: 19, color: Colors.textMuted },
  modalInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 4,
    paddingHorizontal: 12,
    height: 48,
    fontSize: 14,
    color: Colors.textPrimary,
    backgroundColor: Colors.offWhite,
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  secretBox: {
    backgroundColor: Colors.offWhite,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 4,
    padding: 12,
  },
  secretText: {
    fontSize: 12,
    lineHeight: 18,
    color: Colors.textPrimary,
    fontFamily: Fonts.mono,
  },
  secretWarning: { fontSize: 11, lineHeight: 16, color: Colors.warningStrong },
});
