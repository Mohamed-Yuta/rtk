import type { Metadata as Metadonnees } from "next";
import Image from "next/image";

import { FormulaireChangementMotDePasse } from "@/composants/formulaire-changement-mot-de-passe";

export const metadata: Metadonnees = {
  title: "Changer le mot de passe",
};

export default function PageChangementMotDePasse() {
  return (
    <main className="page-changement-mot-de-passe">
      <section className="carte-changement-mot-de-passe">
        <div className="marque-changement-mot-de-passe">
          <Image
            src="/logo-interface-foncier.png"
            alt="Logo de la plateforme fonciere"
            width={58}
            height={58}
            priority
          />
          <div>
            <p className="surtitre">Accès sécurisé</p>
            <h1>Créez votre mot de passe</h1>
          </div>
        </div>
        <FormulaireChangementMotDePasse />
      </section>
    </main>
  );
}
