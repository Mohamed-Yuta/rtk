import { Crosshair, LandPlot, Map } from "lucide-react";
import type { LucideIcon as IconeLucide } from "lucide-react";

import type { RoleUtilisateur } from "@/types/session";

export interface EntreeNavigation {
  libelle: string;
  adresse: string;
  icone: IconeLucide;
  roles: RoleUtilisateur[];
}

const tousRoles: RoleUtilisateur[] = [
  "ADMIN",
  "AGENT_TECHNICIEN_FONCIER",
  "GEOMETRE_EXPERT",
  "CONSERVATION_FONCIERE",
];

export const entreesNavigation: EntreeNavigation[] = [
  {
    libelle: "Portail SIG",
    adresse: "/portail-sig",
    icone: Map,
    roles: tousRoles,
  },
  {
    libelle: "Parcelles",
    adresse: "/parcelles",
    icone: LandPlot,
    roles: tousRoles,
  },
  {
    libelle: "Levés RTK",
    adresse: "/leves-rtk",
    icone: Crosshair,
    roles: tousRoles,
  },
];

export const libellesRoles: Record<RoleUtilisateur, string> = {
  ADMIN: "Administrateur",
  AGENT_TECHNICIEN_FONCIER: "Agent technicien foncier",
  GEOMETRE_EXPERT: "Géomètre expert",
  CONSERVATION_FONCIERE: "Conservation foncière",
};
