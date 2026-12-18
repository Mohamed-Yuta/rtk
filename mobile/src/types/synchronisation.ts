import type { ReleveParcelleMobile } from './releveParcelle';

export type TypeOperationSynchronisation = 'CREER_PARCELLE' | 'MODIFIER_PARCELLE';
export type StatutOperationSynchronisation = 'EN_ATTENTE' | 'EN_COURS' | 'REUSSI' | 'ECHEC';

export type CorpsOperationSynchronisation = {
  idParcelle?: number;
  releve: ReleveParcelleMobile;
  statutReleve: string;
};

export type OperationSynchronisation = {
  corps: CorpsOperationSynchronisation;
  dateCreation: string;
  dateModification: string;
  id: number;
  messageErreur: string | null;
  statut: StatutOperationSynchronisation;
  tentatives: number;
  type: TypeOperationSynchronisation;
};
