"use client";

import {
  useEffect as utiliserEffet,
  useState as utiliserEtat,
} from "react";

import {
  listerCommunes,
  listerProvinces,
  listerRegions,
} from "@/services/localites";

interface CodesLocalisation {
  region: string;
  province: string;
  commune: string;
}

interface NomsLocalisation {
  region: string;
  province: string;
  commune: string;
}

const memoireLocalisations = new Map<string, Promise<NomsLocalisation>>();

function chargerNoms(codes: CodesLocalisation): Promise<NomsLocalisation> {
  const cle = `${codes.region}|${codes.province}|${codes.commune}`;
  const resultatExistant = memoireLocalisations.get(cle);
  if (resultatExistant) return resultatExistant;

  const chargement = Promise.all([
    listerRegions(),
    listerProvinces(codes.region),
    listerCommunes(codes.region, codes.province),
  ]).then(([regions, provinces, communes]) => ({
    region:
      regions.find((region) => region.id === codes.region)?.nom ??
      "Région non renseignée",
    province:
      provinces.find((province) => province.id === codes.province)?.nom ??
      "Province non renseignée",
    commune:
      communes.find((commune) => commune.id === codes.commune)?.nom ??
      "Commune non renseignée",
  }));

  memoireLocalisations.set(cle, chargement);
  return chargement;
}

function utiliserNomsLocalisation(codes: CodesLocalisation) {
  const [noms, definirNoms] = utiliserEtat<NomsLocalisation | null>(null);

  utiliserEffet(() => {
    let requeteActive = true;
    chargerNoms(codes)
      .then((resultat) => {
        if (requeteActive) definirNoms(resultat);
      })
      .catch(() => {
        if (requeteActive) {
          definirNoms({
            region: "Région non disponible",
            province: "Province non disponible",
            commune: "Commune non disponible",
          });
        }
      });
    return () => {
      requeteActive = false;
    };
  }, [codes.commune, codes.province, codes.region]);

  return noms;
}

export function ResumeLocalisation({
  region,
  province,
  commune,
  quartier,
}: CodesLocalisation & { quartier: string | null }) {
  const noms = utiliserNomsLocalisation({ region, province, commune });

  return (
    <dl className="resume-localisation">
      <div><dt>Région</dt><dd>{noms?.region ?? "Chargement…"}</dd></div>
      <div><dt>Province</dt><dd>{noms?.province ?? "Chargement…"}</dd></div>
      <div><dt>Commune</dt><dd>{noms?.commune ?? "Chargement…"}</dd></div>
      <div><dt>Quartier</dt><dd>{quartier ?? "Non renseigné"}</dd></div>
    </dl>
  );
}

export function LocalisationCompacte({
  region,
  province,
  commune,
  quartier,
}: CodesLocalisation & { quartier?: string | null }) {
  const noms = utiliserNomsLocalisation({ region, province, commune });

  return (
    <>
      <strong>{noms?.commune ?? "Chargement…"}</strong>
      <small>
        {quartier
          ? `${quartier} · ${noms?.province ?? "Chargement…"}`
          : noms?.province ?? "Chargement…"}
      </small>
    </>
  );
}
