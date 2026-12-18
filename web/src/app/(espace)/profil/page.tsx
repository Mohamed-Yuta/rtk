"use client";

import { libellesRoles } from "@/donnees/navigation";
import { utiliserSession } from "@/composants/contexte-session";

export default function PageProfil() {
  const { utilisateur } = utiliserSession();
  if (!utilisateur) return null;

  return (
    <>
      <div className="entete-page">
        <div>
          <p className="fil-ariane">Accueil / Mon profil</p>
          <h1>Mon profil</h1>
          <p>Consultez les informations associées à votre compte.</p>
        </div>
      </div>
      <section className="carte-contenu fiche-profil">
        <div className="grand-avatar">
          {utilisateur.prenom.charAt(0)}
          {utilisateur.nom.charAt(0)}
        </div>
        <dl>
          <div><dt>Nom complet</dt><dd>{utilisateur.prenom} {utilisateur.nom}</dd></div>
          <div><dt>Adresse électronique</dt><dd>{utilisateur.email}</dd></div>
          <div><dt>Rôle</dt><dd>{libellesRoles[utilisateur.role]}</dd></div>
          <div><dt>Organisme</dt><dd>{utilisateur.organisme ?? "Non renseigné"}</dd></div>
        </dl>
      </section>
    </>
  );
}
