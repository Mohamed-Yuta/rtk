"use client";

import { Menu, Search } from "lucide-react";

import { utiliserSession } from "@/composants/contexte-session";

export function EnteteApplication({
  ouvrirNavigation,
}: {
  ouvrirNavigation: () => void;
}) {
  const { utilisateur } = utiliserSession();

  return (
    <header className="entete-application">
      <button
        className="ouvrir-navigation"
        type="button"
        onClick={ouvrirNavigation}
        aria-label="Ouvrir la navigation"
      >
        <Menu />
      </button>
      <div className="recherche-globale">
        <Search size={19} aria-hidden="true" />
        <input
          type="search"
          placeholder="Rechercher une parcelle, une commune…"
          aria-label="Recherche globale"
        />
      </div>
      {utilisateur ? (
        <div className="resume-utilisateur">
          <span className="avatar">
            {utilisateur.prenom.charAt(0)}
            {utilisateur.nom.charAt(0)}
          </span>
          <div>
            <strong>
              {utilisateur.prenom} {utilisateur.nom}
            </strong>
            <small>{utilisateur.organisme ?? "Plateforme foncière"}</small>
          </div>
        </div>
      ) : null}
    </header>
  );
}
