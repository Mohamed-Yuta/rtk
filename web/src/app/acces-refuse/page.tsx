import { ShieldX } from "lucide-react";
import Link from "next/link";

export default function AccesRefuse() {
  return (
    <main className="page-erreur">
      <ShieldX size={64} />
      <p className="code-erreur">403</p>
      <h1>Accès refusé</h1>
      <p>Votre rôle ne permet pas de consulter cette page.</p>
      <Link className="bouton-principal" href="/tableau-de-bord">
        Retour à mon espace
      </Link>
    </main>
  );
}
