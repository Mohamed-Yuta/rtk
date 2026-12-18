export type RoleUtilisateur =
  | 'ADMIN'
  | 'AGENT_TECHNICIEN_FONCIER'
  | 'GEOMETRE_EXPERT'
  | 'CONSERVATION_FONCIERE';

export type UtilisateurConnecte = {
  date_creation: string;
  email: string;
  etat: string;
  id: number;
  nom: string;
  organisme: string | null;
  prenom: string;
  role: RoleUtilisateur;
  telephone: string | null;
};

export type SessionUtilisateur = {
  jeton: string;
  utilisateur: UtilisateurConnecte;
};
