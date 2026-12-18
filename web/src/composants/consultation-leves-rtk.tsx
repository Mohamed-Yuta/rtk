"use client";

import { Crosshair, Satellite } from "lucide-react";
import {
  useEffect as utiliserEffet,
  useState as utiliserEtat,
} from "react";

import { MessageEtat } from "@/composants/message-etat";
import { consulterLevesRtk } from "@/services/leves-rtk";
import type { ErreurInterface } from "@/types/erreur";
import type { DonneesRtkParcelle } from "@/types/leve-rtk";

function formaterMesure(
  valeur: string | number | null,
  unite: string,
): string {
  if (valeur === null || valeur === "") return "Non renseignée";
  return `${new Intl.NumberFormat("fr-MA", { maximumFractionDigits: 3 }).format(Number(valeur))} ${unite}`;
}

export function ConsultationLevesRtk({
  identifiantParcelle,
}: {
  identifiantParcelle: number;
}) {
  const [donnees, definirDonnees] = utiliserEtat<DonneesRtkParcelle | null>(null);
  const [erreur, definirErreur] = utiliserEtat<ErreurInterface | null>(null);
  const [revision, definirRevision] = utiliserEtat(0);

  utiliserEffet(() => {
    let requeteActive = true;
    consulterLevesRtk(identifiantParcelle)
      .then((resultat) => {
        if (requeteActive) definirDonnees(resultat);
      })
      .catch((cause: ErreurInterface) => {
        if (requeteActive) definirErreur(cause);
      });
    return () => {
      requeteActive = false;
    };
  }, [identifiantParcelle, revision]);

  if (erreur) {
    return (
      <div className="zone-section-dossier">
        <MessageEtat
          type="erreur"
          titre="Informations RTK indisponibles"
          description={erreur.message}
          action={() => {
            definirErreur(null);
            definirRevision((valeur) => valeur + 1);
          }}
        />
      </div>
    );
  }
  if (!donnees) {
    return (
      <div className="zone-section-dossier">
        <MessageEtat type="chargement" titre="Chargement des levés RTK" />
      </div>
    );
  }
  if (donnees.liste.nombre_sommets === 0) {
    return (
      <div className="zone-section-dossier">
        <MessageEtat
          type="vide"
          titre="Aucun sommet levé"
          description="Aucune mesure RTK n’est enregistrée pour ce bâtiment."
        />
      </div>
    );
  }

  return (
    <div className="section-leves-rtk">
      <div className="resume-leves-rtk">
        <article>
          <Crosshair size={18} />
          <div><span>Précision globale</span><strong>{formaterMesure(donnees.precision.precision_m, "m")}</strong></div>
        </article>
        <article>
          <Satellite size={18} />
          <div><span>Sommets disponibles</span><strong>{donnees.liste.nombre_sommets}</strong></div>
        </article>
      </div>
      <div className="tableau-defilant">
        <table className="tableau-affectations tableau-leves-rtk">
          <thead>
            <tr>
              <th>Ordre</th>
              <th>Longitude</th>
              <th>Latitude</th>
              <th>Source</th>
              <th>Satellites</th>
              <th>Précision</th>
              <th>Altitude</th>
              <th>Date du levé</th>
            </tr>
          </thead>
          <tbody>
            {donnees.liste.sommets.map((sommet) => (
              <tr key={sommet.id}>
                <td><strong>{sommet.ordre}</strong></td>
                <td>{sommet.geometrie.coordinates[0].toFixed(6)}</td>
                <td>{sommet.geometrie.coordinates[1].toFixed(6)}</td>
                <td>{sommet.source}</td>
                <td>{sommet.satellites ?? "—"}</td>
                <td>{formaterMesure(sommet.precision_m, "m")}</td>
                <td>{formaterMesure(sommet.altitude_m, "m")}</td>
                <td>
                  {sommet.leve_le
                    ? new Intl.DateTimeFormat("fr-MA", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(sommet.leve_le))
                    : "Non renseignée"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note-donnee-sensible">
        La saisie et la modification des sommets restent réservées à la collecte
        mobile conformément aux rôles du projet.
      </p>
    </div>
  );
}
