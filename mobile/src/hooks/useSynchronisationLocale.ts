import { useCallback, useEffect, useState } from 'react';

import { synchroniserOperationsLocales } from '../services/moteurSynchronisation';
import { listerOperationsSynchronisation } from '../services/operationsSynchronisation';
import type { OperationSynchronisation } from '../types/synchronisation';

export function utiliserSynchronisationLocale() {
  const [operations, definirOperations] = useState<OperationSynchronisation[]>([]);
  const [chargement, definirChargement] = useState(true);
  const [message, definirMessage] = useState('');

  const actualiser = useCallback(async () => {
    try {
      definirChargement(true);
      definirOperations(await listerOperationsSynchronisation());
    } finally {
      definirChargement(false);
    }
  }, []);

  const synchroniser = useCallback(async () => {
    definirChargement(true);
    const resultat = await synchroniserOperationsLocales();
    definirMessage(`${resultat.reussites} reussie(s), ${resultat.echecs} echec(s), ${resultat.attentes} en attente.`);
    await actualiser();
  }, [actualiser]);

  useEffect(() => {
    void actualiser();
  }, [actualiser]);

  return { actualiser, chargement, message, operations, synchroniser };
}
