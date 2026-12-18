import type { Metadata as Metadonnees } from "next";
import type { ReactNode as NoeudReact } from "react";

import { FournisseurSession } from "@/composants/contexte-session";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadonnees = {
  title: {
    default: "Plateforme Foncier RTK",
    template: "%s | Plateforme Foncier RTK",
  },
  description:
    "Portail de pilotage, d’expertise et de suivi des bâtiments menaçant ruine.",
  icons: {
    icon: "/logo-interface-foncier.png",
    apple: "/logo-interface-foncier.png",
  },
};

export default function DispositionRacine({
  children: enfants,
}: Readonly<{ children: NoeudReact }>) {
  return (
    <html lang="fr">
      <body suppressHydrationWarning>
        <FournisseurSession enfants={enfants} />
      </body>
    </html>
  );
}
