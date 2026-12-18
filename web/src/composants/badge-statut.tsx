import type { StatutReleve } from "@/types/parcelle";

const libellesStatuts: Record<StatutReleve, string> = {
  BROUILLON: "Brouillon",
  LEVE: "Levé",
  EN_VERIFICATION: "En vérification",
  A_CORRIGER: "À corriger",
  VALIDE: "Validé",
  ARCHIVE: "Archivé",
};

export function BadgeStatut({ statut }: { statut: StatutReleve }) {
  return (
    <span className={`badge-statut statut-${statut.toLocaleLowerCase()}`}>
      {libellesStatuts[statut]}
    </span>
  );
}

export { libellesStatuts };
