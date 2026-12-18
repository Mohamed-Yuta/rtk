"use client";

import { Check, Copy, KeyRound, X } from "lucide-react";
import { useState as utiliserEtat } from "react";

import type { Utilisateur } from "@/types/session";

export function ModaleMotDePasseTemporaire({
  utilisateur,
  motDePasse,
  fermer,
}: {
  utilisateur: Utilisateur;
  motDePasse: string;
  fermer: () => void;
}) {
  const [copie, definirCopie] = utiliserEtat(false);

  async function copier() {
    try {
      await navigator.clipboard.writeText(
        [
          `Adresse électronique : ${utilisateur.email}`,
          `Mot de passe temporaire : ${motDePasse}`,
        ].join("\n"),
      );
      definirCopie(true);
    } catch {
      definirCopie(false);
    }
  }

  return (
    <div className="voile-modale-securite" role="presentation">
      <section
        className="modale-mot-de-passe-temporaire"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-mot-de-passe-temporaire"
      >
        <button
          className="fermer-modale-securite"
          type="button"
          onClick={fermer}
          aria-label="Fermer"
        >
          <X size={18} />
        </button>
        <span className="icone-securite-temporaire"><KeyRound size={24} /></span>
        <p className="surtitre">Accès temporaire</p>
        <h2 id="titre-mot-de-passe-temporaire">
          Accès prêt à transmettre
        </h2>
        <div className="acces-temporaires">
          <div>
            <span>Adresse électronique</span>
            <code>{utilisateur.email}</code>
          </div>
          <div>
            <span>Mot de passe temporaire</span>
            <code>{motDePasse}</code>
          </div>
          <button type="button" onClick={() => void copier()}>
            {copie ? <Check size={17} /> : <Copy size={17} />}
            {copie ? "Accès copiés" : "Copier les accès"}
          </button>
        </div>
        <p className="avertissement-mot-de-passe">
          À transmettre une seule fois. Le mot de passe devra être changé à la
          première connexion.
        </p>
        <button className="bouton-principal" type="button" onClick={fermer}>
          Terminer
        </button>
      </section>
    </div>
  );
}
