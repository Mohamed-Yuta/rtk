"use client";

import { LandPlot, RefreshCw } from "lucide-react";
import {
  useEffect as utiliserEffet,
  useState as utiliserEtat,
} from "react";

import { BadgeStatut } from "@/composants/badge-statut";
import { MessageEtat } from "@/composants/message-etat";
import { FiltresParcellesComposant } from "@/composants/filtres-parcelles";
import { listerParcelles } from "@/services/parcelles";
import type { ErreurInterface } from "@/types/erreur";
import type { FiltresParcelles, PageParcelles } from "@/types/parcelle";

const filtresInitiaux: FiltresParcelles = { page: 1, taille: 25 };

export default function PageListeParcelles() {
  const [page, definirPage] = utiliserEtat<PageParcelles | null>(null);
  const [erreur, definirErreur] = utiliserEtat<ErreurInterface | null>(null);
  const [filtres, definirFiltres] = utiliserEtat<FiltresParcelles>(filtresInitiaux);
  const [revision, definirRevision] = utiliserEtat(0);

  utiliserEffet(() => {
    let requeteActive = true;
    listerParcelles(filtres)
      .then((resultat) => {
        if (requeteActive) definirPage(resultat);
      })
      .catch((cause: ErreurInterface) => {
        if (requeteActive) definirErreur(cause);
      });
    return () => {
      requeteActive = false;
    };
  }, [filtres, revision]);

  if (erreur) {
    return (
      <MessageEtat
        type="erreur"
        titre="Parcelles indisponibles"
        description={erreur.message}
        action={() => {
          definirErreur(null);
          definirRevision((valeur) => valeur + 1);
        }}
      />
    );
  }

  if (!page) {
    return <MessageEtat type="chargement" titre="Chargement des parcelles" />;
  }

  return (
    <div className="page-liste">
      <div className="entete-section-simple">
        <div>
          <h1>Parcelles</h1>
          <p>{page.count} parcelle(s) relevée(s) sur le terrain.</p>
        </div>
        <button type="button" onClick={() => definirRevision((valeur) => valeur + 1)}>
          <RefreshCw size={15} /> Actualiser
        </button>
      </div>

      <FiltresParcellesComposant
        filtres={filtres}
        changer={definirFiltres}
        reinitialiser={() => definirFiltres(filtresInitiaux)}
      />

      {page.count === 0 ? (
        <MessageEtat
          type="vide"
          titre="Aucune parcelle"
          description="Aucun relevé n’a encore été synchronisé depuis l’application mobile."
        />
      ) : (
        <div className="tableau-defilant">
          <table className="tableau-affectations">
            <thead>
              <tr>
                <th>Référence foncière</th>
                <th>Adresse</th>
                <th>Superficie mesurée</th>
                <th>Méthode</th>
                <th>Précision</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {page.results.map((parcelle) => (
                <tr key={parcelle.id}>
                  <td>
                    <strong>
                      <LandPlot size={14} /> {parcelle.reference_fonciere}
                    </strong>
                  </td>
                  <td>{parcelle.adresse || "—"}</td>
                  <td>{parcelle.superficie_mesuree ? `${parcelle.superficie_mesuree} m²` : "—"}</td>
                  <td>{parcelle.methode_position ?? "—"}</td>
                  <td>{parcelle.precision_position ? `${parcelle.precision_position} m` : "—"}</td>
                  <td><BadgeStatut statut={parcelle.statut_releve} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
