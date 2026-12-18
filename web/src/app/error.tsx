"use client";

import { ServerCrash } from "lucide-react";

export default function ErreurApplication({
  reset: reessayer,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="page-erreur">
      <ServerCrash size={64} />
      <p className="code-erreur">500</p>
      <h1>Service momentanément indisponible</h1>
      <p>Une difficulté inattendue empêche l’affichage de cette page.</p>
      <button className="bouton-principal" type="button" onClick={reessayer}>
        Réessayer
      </button>
    </main>
  );
}
