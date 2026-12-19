import { Bluetooth, Check, RefreshCw, Smartphone } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { FeuilleGlissante } from './FeuilleGlissante';
import type { PontRtk } from '../../hooks/usePontRtk';
import { detecterMarque } from '../../services/rtk';
import { couleurs } from '../../theme/couleurs';
import { libelleFixGnss, type AppareilBluetooth } from '../../types/rtk';

type Proprietes = {
  visible: boolean;
  pont: PontRtk;
  onFermer: () => void;
};

/** Appairage et connexion du récepteur GNSS, toutes marques. */
export function FeuilleRecepteur({ visible, pont, onFermer }: Proprietes) {
  const [appareils, definirAppareils] = useState<AppareilBluetooth[] | null>(null);
  const [erreur, definirErreur] = useState<string | null>(null);
  const { etat, fix, connecte, disponible } = pont;
  const enConnexion = etat.statut === 'connexion';

  const charger = useCallback(async () => {
    definirErreur(null);
    definirAppareils(null);
    try {
      definirAppareils(await pont.listerAppareils());
    } catch (e) {
      definirAppareils([]);
      definirErreur(e instanceof Error ? e.message : 'Liste des appareils indisponible.');
    }
  }, [pont]);

  useEffect(() => {
    if (visible && disponible) void charger();
  }, [visible, disponible, charger]);

  const choisir = async (appareil: AppareilBluetooth) => {
    await pont.connecter(appareil);
    onFermer();
  };

  return (
    <FeuilleGlissante
      onFermer={onFermer}
      sousTitre="Le récepteur doit être appairé dans les réglages Bluetooth du téléphone. Sans récepteur, le levé utilise le GPS du téléphone (précision métrique)."
      titre="Récepteur GNSS"
      visible={visible}
    >
      {!disponible ? (
        <Text style={styles.alerte}>
          Pont GNSS absent de cette version de l’application. Installez le development build Android (expo run:android) pour connecter un récepteur.
        </Text>
      ) : (
        <>
          {connecte ? (
            <View style={styles.carteConnecte}>
              <View style={styles.pastilleVerte}><Check color="#FFFFFF" size={18} /></View>
              <View style={styles.details}>
                <Text style={styles.nom}>{etat.nomAppareil ?? 'Récepteur connecté'}</Text>
                <Text style={styles.texte}>{fix ? libelleFixGnss(fix.fixQuality) : 'En attente de position'}</Text>
              </View>
              <Pressable onPress={() => void pont.deconnecter()} style={styles.boutonSecondaire}>
                <Text style={styles.texteSecondaire}>Déconnecter</Text>
              </Pressable>
            </View>
          ) : null}

          {pont.erreur || etat.messageErreur ? <Text style={styles.alerte}>{pont.erreur ?? etat.messageErreur}</Text> : null}
          {erreur ? <Text style={styles.alerte}>{erreur}</Text> : null}

          <View style={styles.enteteListe}>
            <Text style={styles.sousSection}>Appareils appairés</Text>
            <Pressable hitSlop={8} onPress={() => void charger()}>
              <RefreshCw color={couleurs.primaireFonce} size={17} />
            </Pressable>
          </View>

          {appareils === null ? <ActivityIndicator color={couleurs.primaire} style={styles.chargement} /> : null}
          {appareils?.length === 0 ? <Text style={styles.texte}>Aucun appareil appairé pour l’instant.</Text> : null}

          {appareils?.map((a) => {
            const actif = connecte && a.adresse === etat.adresseAppareil;
            return (
              <Pressable
                disabled={enConnexion || actif}
                key={a.adresse}
                onPress={() => void choisir(a)}
                style={[styles.appareil, actif && styles.appareilActif]}
              >
                <Bluetooth color={actif ? couleurs.succesFonce : couleurs.texteFort} size={19} />
                <View style={styles.details}>
                  <Text style={styles.nom}>{a.nom ?? a.adresse}</Text>
                  <Text style={styles.texte}>{detecterMarque(a.nom) ?? 'Appareil Bluetooth'} · {a.adresse}</Text>
                </View>
                {actif ? <Check color={couleurs.succesFonce} size={18} /> : enConnexion ? <ActivityIndicator size="small" /> : null}
              </Pressable>
            );
          })}

          <View style={styles.note}>
            <Smartphone color={couleurs.info} size={18} />
            <Text style={styles.texte}>
              Un vrai fix RTK exige des corrections : base radio ou service NTRIP configuré dans le récepteur. L’application lit le flux, elle n’envoie pas de corrections.
            </Text>
          </View>
        </>
      )}
    </FeuilleGlissante>
  );
}

const styles = StyleSheet.create({
  carteConnecte: { alignItems: 'center', backgroundColor: couleurs.succesClair, borderRadius: 12, flexDirection: 'row', gap: 12, marginTop: 8, padding: 14 },
  pastilleVerte: { alignItems: 'center', backgroundColor: couleurs.succesFonce, borderRadius: 999, height: 34, justifyContent: 'center', width: 34 },
  details: { flex: 1 },
  nom: { color: couleurs.texteFort, fontSize: 14, fontWeight: '700' },
  texte: { color: couleurs.texteSecondaire, flex: 1, fontSize: 12, lineHeight: 18, marginTop: 2 },
  boutonSecondaire: { backgroundColor: couleurs.surface, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  texteSecondaire: { color: couleurs.succesFonce, fontSize: 12, fontWeight: '700' },
  alerte: { backgroundColor: couleurs.primaireClair, borderRadius: 12, color: couleurs.primaireFonce, fontSize: 13, fontWeight: '700', lineHeight: 19, marginTop: 10, padding: 12 },
  enteteListe: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 },
  sousSection: { color: couleurs.texteFort, fontSize: 13, fontWeight: '700' },
  chargement: { marginTop: 18 },
  appareil: { alignItems: 'center', backgroundColor: couleurs.fond, borderColor: couleurs.bordureDouce, borderRadius: 10, borderWidth: 1, flexDirection: 'row', gap: 12, marginTop: 8, padding: 13 },
  appareilActif: { backgroundColor: couleurs.succesClair, borderColor: '#BFE3CB' },
  note: { alignItems: 'flex-start', backgroundColor: couleurs.surfaceDouce, borderRadius: 10, flexDirection: 'row', gap: 10, marginTop: 20, padding: 13 },
});
