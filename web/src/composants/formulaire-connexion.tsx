"use client";

import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { useRouter as utiliserRouteur } from "next/navigation";
import {
  useState as utiliserEtat,
  type FormEvent as EvenementFormulaire,
} from "react";

import { connecter } from "@/services/authentification";
import type { ErreurInterface } from "@/types/erreur";
import { utiliserSession } from "@/composants/contexte-session";

export function FormulaireConnexion() {
  const routeur = utiliserRouteur();
  const { definirUtilisateur } = utiliserSession();
  const [courriel, definirCourriel] = utiliserEtat("");
  const [motDePasse, definirMotDePasse] = utiliserEtat("");
  const [motDePasseVisible, definirMotDePasseVisible] = utiliserEtat(false);
  const [chargement, definirChargement] = utiliserEtat(false);
  const [erreur, definirErreur] = utiliserEtat<string | null>(null);
  const [erreursChamps, definirErreursChamps] = utiliserEtat<
    Record<string, string[]>
  >({});

  async function soumettre(evenement: EvenementFormulaire<HTMLFormElement>) {
    evenement.preventDefault();
    definirErreur(null);
    definirErreursChamps({});
    definirChargement(true);

    try {
      const session = await connecter({
        courriel: courriel.trim(),
        mot_de_passe: motDePasse,
      });
      definirUtilisateur(session.utilisateur);
      routeur.replace(
        session.utilisateur.doit_changer_mot_de_passe
          ? "/changer-mot-de-passe"
          : "/tableau-de-bord",
      );
      routeur.refresh();
    } catch (cause) {
      const erreurConnexion = cause as ErreurInterface;
      definirErreur(
        erreurConnexion.statut === 401
          ? "Adresse électronique ou mot de passe incorrect."
          : erreurConnexion.message,
      );
      definirErreursChamps(erreurConnexion.erreursChamps ?? {});
    } finally {
      definirChargement(false);
    }
  }

  return (
    <form className="formulaire-connexion" onSubmit={soumettre} noValidate>
      {erreur ? (
        <div className="alerte-connexion" role="alert">
          {erreur}
        </div>
      ) : null}

      <label htmlFor="courriel">Adresse électronique</label>
      <div className="champ-avec-icone">
        <Mail size={20} aria-hidden="true" />
        <input
          id="courriel"
          name="courriel"
          type="email"
          autoComplete="email"
          placeholder="nom@organisme.ma"
          value={courriel}
          onChange={(evenement) => definirCourriel(evenement.target.value)}
          required
          aria-describedby={
            erreursChamps.courriel ? "erreur-courriel" : undefined
          }
        />
      </div>
      {erreursChamps.courriel ? (
        <small id="erreur-courriel" className="erreur-champ">
          {erreursChamps.courriel.join(" ")}
        </small>
      ) : null}

      <label htmlFor="mot-de-passe">Mot de passe</label>
      <div className="champ-avec-icone">
        <LockKeyhole size={20} aria-hidden="true" />
        <input
          id="mot-de-passe"
          name="mot_de_passe"
          type={motDePasseVisible ? "text" : "password"}
          autoComplete="current-password"
          placeholder="Votre mot de passe"
          value={motDePasse}
          onChange={(evenement) => definirMotDePasse(evenement.target.value)}
          required
        />
        <button
          className="bouton-visibilite"
          type="button"
          onClick={() => definirMotDePasseVisible((visible) => !visible)}
          aria-label={
            motDePasseVisible
              ? "Masquer le mot de passe"
              : "Afficher le mot de passe"
          }
        >
          {motDePasseVisible ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>

      <button
        className="bouton-principal bouton-connexion"
        type="submit"
        disabled={chargement}
      >
        {chargement ? (
          <>
            <LoaderCircle className="icone-tourne" size={20} />
            Connexion en cours…
          </>
        ) : (
          "Se connecter"
        )}
      </button>
    </form>
  );
}
