"use client";

import { MapPinned } from "lucide-react";
import dynamique from "next/dynamic";

import type { Parcelle } from "@/types/parcelle";
import type { LimiteAdministrative } from "@/types/limite-administrative";
import type { FondCartographique } from "@/composants/carte-leaflet";

const CarteLeaflet = dynamique(() => import("@/composants/carte-leaflet"), {
  ssr: false,
  loading: () => (
    <div className="chargement-carte">
      <MapPinned className="icone-tourne" size={30} />
      <span>Préparation de la carte…</span>
    </div>
  ),
});

export function CarteParcelles({
  parcelles,
  hauteur,
  limiteAdministrative,
  fondCartographique,
}: {
  parcelles: Parcelle[];
  hauteur?: string;
  limiteAdministrative?: LimiteAdministrative | null;
  fondCartographique?: FondCartographique;
}) {
  return (
    <CarteLeaflet
      parcelles={parcelles}
      hauteur={hauteur}
      limiteAdministrative={limiteAdministrative}
      fondCartographique={fondCartographique}
    />
  );
}
