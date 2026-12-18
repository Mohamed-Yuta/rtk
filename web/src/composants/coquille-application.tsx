"use client";

import { useRouter as utiliserRouteur } from "next/navigation";
import { usePathname as utiliserChemin } from "next/navigation";
import {
  useEffect as utiliserEffet,
  useState as utiliserEtat,
  type ReactNode as NoeudReact,
} from "react";

import { BarreLaterale } from "@/composants/barre-laterale";
import { EnteteApplication } from "@/composants/entete-application";
import { MessageEtat } from "@/composants/message-etat";
import { utiliserSession } from "@/composants/contexte-session";
import { entreesNavigation } from "@/donnees/navigation";

export function CoquilleApplication({ enfants }: { enfants: NoeudReact }) {
  const routeur = utiliserRouteur();
  const chemin = utiliserChemin();
  const { utilisateur, chargement } = utiliserSession();
  const [navigationOuverte, definirNavigationOuverte] = utiliserEtat(false);

  utiliserEffet(() => {
    if (!chargement && !utilisateur) {
      routeur.replace("/connexion");
      return;
    }

    if (utilisateur) {
      if (utilisateur.doit_changer_mot_de_passe) {
        routeur.replace("/changer-mot-de-passe");
        return;
      }
      const entreeDemandee = entreesNavigation.find((entree) =>
        chemin.startsWith(entree.adresse),
      );
      if (entreeDemandee && !entreeDemandee.roles.includes(utilisateur.role)) {
        routeur.replace("/acces-refuse");
      }
    }
  }, [chargement, utilisateur, chemin, routeur]);

  const entreeDemandee = entreesNavigation.find((entree) =>
    chemin.startsWith(entree.adresse),
  );
  const accesRefuse =
    utilisateur &&
    (utilisateur.doit_changer_mot_de_passe ||
      (entreeDemandee &&
        !entreeDemandee.roles.includes(utilisateur.role)));

  if (chargement || !utilisateur || accesRefuse) {
    return (
      <main className="page-attente">
        <MessageEtat
          type="chargement"
          titre="Préparation de votre espace"
          description="Nous vérifions votre session sécurisée."
        />
      </main>
    );
  }

  return (
    <div className="coquille-application">
      <BarreLaterale
        ouverte={navigationOuverte}
        fermer={() => definirNavigationOuverte(false)}
      />
      <div className="zone-principale">
        <EnteteApplication
          ouvrirNavigation={() => definirNavigationOuverte(true)}
        />
        <main className="contenu-principal">{enfants}</main>
      </div>
    </div>
  );
}
