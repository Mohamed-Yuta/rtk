/** Rôles de la plateforme. Seul `operateur` est autorisé sur le mobile. */
export type RoleUtilisateur = 'admin' | 'superviseur' | 'operateur';

export type UtilisateurConnecte = {
  id: number;
  email: string;
  nom: string;
  role: RoleUtilisateur;
};

export type SessionUtilisateur = {
  /**
   * Session ouverte sans réseau : l'identité n'a PAS été vérifiée par le
   * serveur. Les relevés restent locaux jusqu'à la synchronisation, qui
   * demandera les vrais identifiants.
   */
  horsLigne?: boolean;
  jeton: string;
  /** Instant d'expiration du jeton, en millisecondes. */
  expireLe: number;
  utilisateur: UtilisateurConnecte;
};
