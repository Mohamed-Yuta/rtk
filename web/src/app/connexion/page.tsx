import { ShieldCheck } from "lucide-react";
import type { Metadata as Metadonnees } from "next";
import Image from "next/image";

import { FormulaireConnexion } from "@/composants/formulaire-connexion";

export const metadata: Metadonnees = {
  title: "Connexion",
};

export default function PageConnexion() {
  return (
    <main className="page-connexion">
      <section className="presentation-connexion">
        <div className="motif-connexion" />
        <div className="contenu-presentation">
          <span className="logo-connexion">
            <Image
              src="/logo-interface-foncier.png"
              alt="Logo de la plateforme fonciere"
              width={82}
              height={82}
              priority
            />
          </span>
          <p className="surtitre">Royaume du Maroc</p>
          <h1>Une vision claire du patrimoine bâti à risque.</h1>
          <p>
            Centralisez la collecte, l’expertise et le suivi des bâtiments
            menaçant ruine dans un espace sécurisé.
          </p>
          <div className="garantie-connexion">
            <ShieldCheck size={22} />
            <span>
              <strong>Accès sécurisé</strong>
              <small>Vos droits sont adaptés à votre rôle.</small>
            </span>
          </div>
        </div>
      </section>
      <section className="zone-connexion">
        <div className="carte-connexion">
          <div className="marque-mobile">
            <Image
              className="image-logo-foncier"
              src="/logo-interface-foncier.png"
              alt=""
              width={44}
              height={44}
            />
            <strong>Plateforme Foncier RTK</strong>
          </div>
          <p className="surtitre">Bienvenue</p>
          <h2>Connectez-vous à votre espace</h2>
          <p className="description-connexion">
            Utilisez les identifiants fournis par votre administrateur.
          </p>
          <FormulaireConnexion />
          <p className="aide-connexion">
            Un problème d’accès ? Contactez votre administrateur foncier.
          </p>
        </div>
      </section>
    </main>
  );
}
