"use client";

import { Crosshair } from "lucide-react";
import { useState as utiliserEtat } from "react";

import { ConsultationLevesRtk } from "@/composants/consultation-leves-rtk";
import { MessageEtat } from "@/composants/message-etat";

export default function PageLevesRtk() {
  const [identifiantSaisi, definirIdentifiantSaisi] = utiliserEtat("");
  const [identifiantParcelle, definirIdentifiantParcelle] = utiliserEtat<number | null>(null);

  return (
    <div className="page-liste">
      <div className="entete-section-simple">
        <div>
          <h1>Levés RTK</h1>
          <p>Consultez les sommets relevés au récepteur RTK pour une parcelle.</p>
        </div>
      </div>

      <form
        className="filtres-liste"
        onSubmit={(evenement) => {
          evenement.preventDefault();
          const valeur = Number(identifiantSaisi);
          definirIdentifiantParcelle(Number.isFinite(valeur) && valeur > 0 ? valeur : null);
        }}
      >
        <label>
          <span>Identifiant de la parcelle</span>
          <input
            type="number"
            min={1}
            value={identifiantSaisi}
            onChange={(evenement) => definirIdentifiantSaisi(evenement.target.value)}
            placeholder="Ex. : 12"
          />
        </label>
        <button type="submit">
          <Crosshair size={15} /> Consulter
        </button>
      </form>

      {identifiantParcelle === null ? (
        <MessageEtat
          type="vide"
          titre="Aucune parcelle sélectionnée"
          description="Saisissez l’identifiant d’une parcelle pour afficher ses sommets RTK."
        />
      ) : (
        <ConsultationLevesRtk identifiantParcelle={identifiantParcelle} />
      )}
    </div>
  );
}
