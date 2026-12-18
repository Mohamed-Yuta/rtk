export interface ErreurInterface {
  statut: number;
  message: string;
  erreursChamps?: Record<string, string[]>;
}
