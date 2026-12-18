import {
  AlertTriangle,
  CheckCircle2,
  Inbox,
  LoaderCircle,
} from "lucide-react";
import type { LucideIcon as IconeLucide } from "lucide-react";

type TypeMessage = "chargement" | "vide" | "erreur" | "succes";

interface ProprietesMessageEtat {
  type: TypeMessage;
  titre: string;
  description?: string;
  action?: () => void;
  libelleAction?: string;
}

const configuration: Record<
  TypeMessage,
  { icone: IconeLucide; classe: string }
> = {
  chargement: { icone: LoaderCircle, classe: "message-info" },
  vide: { icone: Inbox, classe: "message-neutre" },
  erreur: { icone: AlertTriangle, classe: "message-erreur" },
  succes: { icone: CheckCircle2, classe: "message-succes" },
};

export function MessageEtat({
  type,
  titre,
  description,
  action,
  libelleAction = "Réessayer",
}: ProprietesMessageEtat) {
  const { icone: Icone, classe } = configuration[type];

  return (
    <div className={`message-etat ${classe}`} role="status">
      <Icone
        className={type === "chargement" ? "icone-tourne" : ""}
        aria-hidden="true"
      />
      <div>
        <strong>{titre}</strong>
        {description ? <p>{description}</p> : null}
      </div>
      {action ? (
        <button className="bouton-secondaire" type="button" onClick={action}>
          {libelleAction}
        </button>
      ) : null}
    </div>
  );
}
