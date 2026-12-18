import { FileQuestion } from "lucide-react";
import Link from "next/link";

export default function PageIntrouvable() {
  return (
    <main className="page-erreur">
      <FileQuestion size={64} />
      <p className="code-erreur">404</p>
      <h1>Page introuvable</h1>
      <p>La page demandée n’existe pas ou n’est plus disponible.</p>
      <Link className="bouton-principal" href="/tableau-de-bord">
        Retour au tableau de bord
      </Link>
    </main>
  );
}
