"use client";

import { LogOut, PanelLeftClose, PanelLeftOpen, UserRound } from "lucide-react";
import { usePathname as utiliserChemin, useRouter as utiliserRouteur } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

import { entreesNavigation, libellesRoles } from "@/donnees/navigation";
import { utiliserSession } from "@/composants/contexte-session";

interface ProprietesBarreLaterale {
  ouverte: boolean;
  fermer: () => void;
}

export function BarreLaterale({
  ouverte,
  fermer,
}: ProprietesBarreLaterale) {
  const chemin = utiliserChemin();
  const routeur = utiliserRouteur();
  const { utilisateur, deconnecter } = utiliserSession();

  if (!utilisateur) {
    return null;
  }

  const entrees = entreesNavigation.filter((entree) =>
    entree.roles.includes(utilisateur.role),
  );

  async function terminerSession() {
    await deconnecter();
    routeur.replace("/connexion");
    routeur.refresh();
  }

  return (
    <>
      {ouverte ? (
        <button
          className="voile-navigation"
          type="button"
          onClick={fermer}
          aria-label="Fermer la navigation"
        />
      ) : null}
      <aside className={`barre-laterale ${ouverte ? "ouverte" : ""}`}>
        <div className="marque-foncier">
          <Image
            className="image-logo-foncier"
            src="/logo-interface-foncier.png"
            alt="Logo de la plateforme fonciere"
            width={44}
            height={44}
            priority
          />
          <div>
            <strong>Plateforme Foncier RTK</strong>
            <small>{libellesRoles[utilisateur.role]}</small>
          </div>
          <button
            className="fermer-navigation"
            type="button"
            onClick={fermer}
            aria-label="Réduire la navigation"
          >
            {ouverte ? <PanelLeftClose /> : <PanelLeftOpen />}
          </button>
        </div>

        <nav aria-label="Navigation principale">
          {entrees.map((entree) => {
            const active = chemin.startsWith(entree.adresse);
            const Icone = entree.icone;
            return (
              <Link
                key={entree.adresse}
                className={active ? "lien-navigation actif" : "lien-navigation"}
                href={entree.adresse}
                onClick={fermer}
              >
                <Icone size={20} aria-hidden="true" />
                <span>{entree.libelle}</span>
              </Link>
            );
          })}
        </nav>

        <div className="pied-navigation">
          <Link className="lien-navigation" href="/profil">
            <UserRound size={20} aria-hidden="true" />
            <span>Mon profil</span>
          </Link>
          <button
            className="lien-navigation bouton-deconnexion"
            type="button"
            onClick={terminerSession}
          >
            <LogOut size={20} aria-hidden="true" />
            <span>Se déconnecter</span>
          </button>
        </div>
      </aside>
    </>
  );
}
