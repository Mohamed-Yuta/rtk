export type RoleUtilisateur =
  | "ADMIN"
  | "AGENT_TECHNICIEN_FONCIER"
  | "GEOMETRE_EXPERT"
  | "CONSERVATION_FONCIERE";

export interface Utilisateur {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  role: RoleUtilisateur;
  etat: string;
  telephone: string | null;
  organisme: string | null;
  doit_changer_mot_de_passe: boolean;
  date_creation: string;
}

export interface ReponseConnexion {
  jeton: string;
  utilisateur: Utilisateur;
}

export interface IdentifiantsConnexion {
  courriel: string;
  mot_de_passe: string;
}

export interface Session {
  utilisateur: Utilisateur;
}

export interface ChangementMotDePasse {
  mot_de_passe_actuel: string;
  nouveau_mot_de_passe: string;
  confirmation_mot_de_passe: string;
}
