"use client";

import {
  MapContainer as ConteneurCarte,
  GeoJSON as CoucheGeoJson,
  Polygon as Polygone,
  Popup as Infobulle,
  TileLayer as CoucheTuiles,
  useMap as utiliserCarte,
} from "react-leaflet";
import {
  latLngBounds as creerLimites,
  geoJSON as creerCoucheGeoJson,
  type LatLngExpression as PositionLeaflet,
} from "leaflet";
import { useEffect as utiliserEffet } from "react";
import Link from "next/link";

import type { Parcelle } from "@/types/parcelle";
import type { LimiteAdministrative } from "@/types/limite-administrative";

export type FondCartographique = "STANDARD" | "SATELLITE";

function convertirAnneau(parcelle: Parcelle): PositionLeaflet[] {
  const anneau = parcelle.geometrie?.coordinates[0] ?? [];
  return anneau.map(([longitude, latitude]) => [latitude, longitude]);
}

function calculerCentre(parcelles: Parcelle[]): PositionLeaflet {
  const premierPoint = parcelles
    .find((parcelle) => parcelle.geometrie)
    ?.geometrie?.coordinates[0]?.[0];

  return premierPoint
    ? [premierPoint[1], premierPoint[0]]
    : [31.7917, -7.0926];
}

function AjusterEmprise({
  parcelles,
  limiteAdministrative,
}: {
  parcelles: Parcelle[];
  limiteAdministrative?: LimiteAdministrative | null;
}) {
  const carte = utiliserCarte();

  utiliserEffet(() => {
    if (limiteAdministrative) {
      const limites = creerCoucheGeoJson(
        limiteAdministrative.geometrie,
      ).getBounds();
      if (limites.isValid()) {
        carte.fitBounds(limites, {
          padding: [30, 30],
          animate: true,
        });
        return;
      }
    }

    const positions = parcelles.flatMap(convertirAnneau);

    if (positions.length === 0) {
      carte.setView([31.7917, -7.0926], 6);
      return;
    }

    carte.fitBounds(creerLimites(positions), {
      padding: [36, 36],
      maxZoom: 17,
      animate: true,
    });
  }, [parcelles, carte, limiteAdministrative]);

  return null;
}

export default function CarteLeaflet({
  parcelles,
  hauteur = "100%",
  limiteAdministrative,
  fondCartographique = "STANDARD",
}: {
  parcelles: Parcelle[];
  hauteur?: string;
  limiteAdministrative?: LimiteAdministrative | null;
  fondCartographique?: FondCartographique;
}) {
  return (
    <ConteneurCarte
      center={calculerCentre(parcelles)}
      zoom={parcelles.some((parcelle) => parcelle.geometrie) ? 16 : 6}
      scrollWheelZoom
      style={{ height: hauteur, width: "100%" }}
      attributionControl
    >
      <CoucheTuiles
        key={fondCartographique}
        attribution={
          fondCartographique === "SATELLITE"
            ? "Tuiles &copy; Esri"
            : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }
        url={
          fondCartographique === "SATELLITE"
            ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        }
      />
      <AjusterEmprise
        parcelles={parcelles}
        limiteAdministrative={limiteAdministrative}
      />
      {limiteAdministrative ? (
        <CoucheGeoJson
          key={`${limiteAdministrative.niveau}-${limiteAdministrative.iso}`}
          data={limiteAdministrative.geometrie}
          style={{
            color: "#2563EB",
            fillColor: "#2563EB",
            fillOpacity: 0.12,
            opacity: 0.85,
            weight: 2.5,
          }}
        />
      ) : null}
      {parcelles
        .filter((parcelle) => parcelle.geometrie)
        .map((parcelle) => (
          <Polygone
            key={parcelle.id}
            positions={convertirAnneau(parcelle)}
            pathOptions={{
              color: "#F97316",
              fillColor: "#F97316",
              fillOpacity: 0.28,
              weight: 3,
            }}
          >
            <Infobulle>
              <div className="infobulle-parcelle">
                <strong>{parcelle.reference_fonciere}</strong>
                <span>{parcelle.adresse}</span>
                <Link href={`/parcelles/${parcelle.id}`}>Ouvrir la parcelle</Link>
              </div>
            </Infobulle>
          </Polygone>
        ))}
    </ConteneurCarte>
  );
}
