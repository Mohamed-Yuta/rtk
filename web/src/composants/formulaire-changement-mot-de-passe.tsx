"use client";

import {
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { useRouter as utiliserRouteur } from "next/navigation";
import {
  useEffect as utiliserEffet,
  useState as utiliserEtat,
  type FormEvent as EvenementFormulaire,
} from "react";

import { utiliserSession } from "@/composants/contexte-session";
import { MessageEtat } from "@/composants/message-etat";
import { changerMotDePasseTemporaire } from "@/services/authentification";
import type { ErreurInterface } from "@/types/erreur";

export function FormulaireChangementMotDePasse() {
  const routeur = utiliserRouteur();
  const {
    utilisateur,
    chargement: chargementSession,
    definirUtilisateur,
    deconnecter,
  } = utiliserSession();
  const [motDePasseActuel, definirMotDePasseActuel] = utiliserEtat("");
  const [nouveauMotDePasse, definirNouveauMotDePasse] = utiliserEtat("");
  const [confirmation, definirConfirmation] = utiliserEtat("");
  const [motsDePasseVisibles, definirMotsDePasseVisibles] =
    utiliserEtat(false);
  const [chargement, definirChargement] = utiliserEtat(false);
  const [erreur, definirErreur] = utiliserEtat<string | null>(null);
  const [erreursChamps, definirErreursChamps] = utiliserEtat<
    Record<string, string[]>
  >({});

  utiliserEffet(() => {
    if (chargementSession) return;
    if (!utilisateur) {
      routeur.replace("/connexion");
    } else if (!utilisateur.doit_changer_mot_de_passe) {
      routeur.replace("/tableau-de-bord");
    }
  }, [chargementSession, routeur, utilisateur]);

  async function soumettre(evenement: EvenementFormulaire<HTMLFormElement>) {
    evenement.preventDefault();
    definirErreur(null);
    definirErreursChamps({});

    if (nouveauMotDePasse !== confirmation) {
      definirErreursChamps({
        confirmation_mot_de_passe: [
          "La confirmation ne correspond pas au nouveau mot de passe.",
        ],
      });
      return;
    }

    definirChargement(true);
    try {
      const session = await changerMotDePasseTemporaire({
        mot_de_passe_actuel: motDePasseActuel,
        nouveau_mot_de_passe: nouveauMotDePasse,
        confirmation_mot_de_passe: confirmation,
      });
      definirUtilisateur(session.utilisateur);
      routeur.replace("/tableau-de-bord");
      routeur.refresh();
    } catch (cause) {
      const erreurApi = cause as ErreurInterface;
      definirErreur(erreurApi.message);
      definirErreursChamps(erreurApi.erreursChamps ?? {});
    } finally {
      definirChargement(false);
    }
  }

  async function quitter() {
    await deconnecter();
    routeur.replace("/connexion");
    routeur.refresh();
  }

  if (chargementSession || !utilisateur) {
    return (
      <MessageEtat
        type="chargement"
        titre="Vérification de votre session…"
      />
    );
  }

  return (
    <form
      className="formulaire-connexion formulaire-nouveau-mot-de-passe"
      onSubmit={soumettre}
      noValidate
    >
      <div className="information-mot-de-passe">
        <ShieldCheck size={20} />
        <p>
          Votre administrateur vous a remis un mot de passe temporaire.
          Remplacez-le avant d’accéder à la plateforme.
        </p>
      </div>

      {erreur ? (
        <div className="alerte-connexion" role="alert">{erreur}</div>
      ) : null}

      <ChampMotDePasse
        identifiant="mot-de-passe-actuel"
        libelle="Mot de passe temporaire"
        valeur={motDePasseActuel}
        definirValeur={definirMotDePasseActuel}
        visible={motsDePasseVisibles}
        erreur={erreursChamps.mot_de_passe_actuel}
        autoComplete="current-password"
      />
      <ChampMotDePasse
        identifiant="nouveau-mot-de-passe"
        libelle="Nouveau mot de passe"
        valeur={nouveauMotDePasse}
        definirValeur={definirNouveauMotDePasse}
        visible={motsDePasseVisibles}
        erreur={erreursChamps.nouveau_mot_de_passe}
        autoComplete="new-password"
      />
      <ChampMotDePasse
        identifiant="confirmation-mot-de-passe"
        libelle="Confirmer le nouveau mot de passe"
        valeur={confirmation}
        definirValeur={definirConfirmation}
        visible={motsDePasseVisibles}
        erreur={erreursChamps.confirmation_mot_de_passe}
        autoComplete="new-password"
      />

      <button
        className="bouton-visibilite-texte"
        type="button"
        onClick={() => definirMotsDePasseVisibles((visible) => !visible)}
      >
        {motsDePasseVisibles ? <EyeOff size={17} /> : <Eye size={17} />}
        {motsDePasseVisibles
          ? "Masquer les mots de passe"
          : "Afficher les mots de passe"}
      </button>

      <p className="regles-mot-de-passe">
        Au moins 12 caractères, avec une lettre et un chiffre.
      </p>

      <button
        className="bouton-principal bouton-connexion"
        type="submit"
        disabled={chargement}
      >
        {chargement ? (
          <>
            <LoaderCircle className="icone-tourne" size={20} />
            Enregistrement…
          </>
        ) : (
          "Enregistrer et continuer"
        )}
      </button>
      <button
        className="bouton-quitter-changement"
        type="button"
        onClick={() => void quitter()}
        disabled={chargement}
      >
        <LogOut size={17} /> Se déconnecter
      </button>
    </form>
  );
}

function ChampMotDePasse({
  identifiant,
  libelle,
  valeur,
  definirValeur,
  visible,
  erreur,
  autoComplete,
}: {
  identifiant: string;
  libelle: string;
  valeur: string;
  definirValeur: (valeur: string) => void;
  visible: boolean;
  erreur?: string[];
  autoComplete: string;
}) {
  const identifiantErreur = `${identifiant}-erreur`;
  return (
    <>
      <label htmlFor={identifiant}>{libelle}</label>
      <div className="champ-avec-icone">
        <LockKeyhole size={19} aria-hidden="true" />
        <input
          id={identifiant}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={valeur}
          onChange={(evenement) => definirValeur(evenement.target.value)}
          aria-describedby={erreur ? identifiantErreur : undefined}
          required
        />
      </div>
      {erreur ? (
        <small id={identifiantErreur} className="erreur-champ">
          {erreur.join(" ")}
        </small>
      ) : null}
    </>
  );
}
