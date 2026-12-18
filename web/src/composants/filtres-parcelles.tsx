"use client";

import { Filter, RotateCcw } from "lucide-react";
import {
  useEffect as utiliserEffet,
  useState as utiliserEtat,
  type ChangeEvent as EvenementChangement,
} from "react";

import { libellesStatuts } from "@/composants/badge-statut";
import type { FiltresParcelles, StatutReleve } from "@/types/parcelle";
import {
  listerCommunes,
  listerProvinces,
  listerRegions,
} from "@/services/localites";
import type {
  CommuneLocalite,
  ProvinceLocalite,
  RegionLocalite,
} from "@/types/localite";

export function FiltresParcellesComposant({
  filtres,
  changer,
  reinitialiser,
}: {
  filtres: FiltresParcelles;
  changer: (filtres: FiltresParcelles) => void;
  reinitialiser: () => void;
}) {
  const [regions, definirRegions] = utiliserEtat<RegionLocalite[]>([]);
  const [provinces, definirProvinces] = utiliserEtat<ProvinceLocalite[]>([]);
  const [communes, definirCommunes] = utiliserEtat<CommuneLocalite[]>([]);

  utiliserEffet(() => {
    listerRegions().then(definirRegions).catch(() => definirRegions([]));
  }, []);

  utiliserEffet(() => {
    if (!filtres.region_iso) return;
    listerProvinces(filtres.region_iso)
      .then(definirProvinces)
      .catch(() => definirProvinces([]));
  }, [filtres.region_iso]);

  utiliserEffet(() => {
    if (!filtres.region_iso || !filtres.province_iso) return;
    listerCommunes(filtres.region_iso, filtres.province_iso)
      .then(definirCommunes)
      .catch(() => definirCommunes([]));
  }, [filtres.region_iso, filtres.province_iso]);

  function changerChamp(evenement: EvenementChangement<HTMLInputElement | HTMLSelectElement>) {
    const nouveauxFiltres = {
      ...filtres,
      [evenement.target.name]: evenement.target.value,
      page: 1,
    };
    if (evenement.target.name === "region_iso") {
      nouveauxFiltres.province_iso = "";
      nouveauxFiltres.commune_iso = "";
      definirProvinces([]);
      definirCommunes([]);
    } else if (evenement.target.name === "province_iso") {
      nouveauxFiltres.commune_iso = "";
      definirCommunes([]);
    }
    changer(nouveauxFiltres);
  }

  return (
    <div className="barre-filtres">
      <span className="titre-filtres">
        <Filter size={16} />
        Filtres
      </span>
      <select
        name="region_iso"
        value={filtres.region_iso ?? ""}
        onChange={changerChamp}
        aria-label="Filtrer par région"
      >
        <option value="">Toutes les régions</option>
        {regions.map((region) => <option key={region.id} value={region.id}>{region.nom}</option>)}
      </select>
      <select
        name="province_iso"
        value={filtres.province_iso ?? ""}
        onChange={changerChamp}
        aria-label="Filtrer par province"
        disabled={!filtres.region_iso}
      >
        <option value="">Toutes les provinces</option>
        {provinces.map((province) => <option key={province.id} value={province.id}>{province.nom}</option>)}
      </select>
      <select
        name="commune_iso"
        value={filtres.commune_iso ?? ""}
        onChange={changerChamp}
        aria-label="Filtrer par commune"
        disabled={!filtres.province_iso}
      >
        <option value="">Toutes les communes</option>
        {communes.map((commune) => <option key={commune.id} value={commune.id}>{commune.nom}</option>)}
      </select>
      <select
        name="statut_releve"
        value={filtres.statut_releve ?? ""}
        onChange={changerChamp}
        aria-label="Filtrer par statut"
      >
        <option value="">Tous les statuts</option>
        {(Object.entries(libellesStatuts) as [StatutReleve, string][]).map(
          ([valeur, libelle]) => (
            <option key={valeur} value={valeur}>
              {libelle}
            </option>
          ),
        )}
      </select>
      <button
        className="bouton-filtre"
        type="button"
        onClick={reinitialiser}
        title="Réinitialiser les filtres"
      >
        <RotateCcw size={16} />
        Réinitialiser
      </button>
    </div>
  );
}
