"use client";

import { Check, Layers3, LandPlot, RefreshCw } from "lucide-react";
import {
  useEffect as utiliserEffet,
  useState as utiliserEtat,
} from "react";

import { CarteParcelles } from "@/composants/carte-parcelles";
import { MessageEtat } from "@/composants/message-etat";
import { listerParcelles } from "@/services/parcelles";
import { consulterGeometrieLocalite } from "@/services/localites";
import type { PageParcelles } from "@/types/parcelle";
import type { ErreurInterface } from "@/types/erreur";
import { FiltresParcellesComposant } from "@/composants/filtres-parcelles";
import type { FiltresParcelles } from "@/types/parcelle";
import type { FondCartographique } from "@/composants/carte-leaflet";
import type {
  LimiteAdministrative,
  NiveauLimiteAdministrative,
} from "@/types/limite-administrative";

const filtresInitiaux: FiltresParcelles = { page: 1, taille: 100 };

export default function PortailSig() {
  const [pageParcelles, definirPageParcelles] =
    utiliserEtat<PageParcelles | null>(null);
  const [erreur, definirErreur] = utiliserEtat<ErreurInterface | null>(null);
  const [revision, definirRevision] = utiliserEtat(0);
  const [filtres, definirFiltres] = utiliserEtat<FiltresParcelles>(filtresInitiaux);
  const [fondCartographique, definirFondCartographique] =
    utiliserEtat<FondCartographique>("STANDARD");
  const [menuFondsOuvert, definirMenuFondsOuvert] = utiliserEtat(false);
  const [limiteAdministrative, definirLimiteAdministrative] =
    utiliserEtat<LimiteAdministrative | null>(null);
  const [chargementLimite, definirChargementLimite] = utiliserEtat(false);

  utiliserEffet(() => {
    let requeteActive = true;

    listerParcelles(filtres)
      .then((resultat) => {
        if (requeteActive) definirPageParcelles(resultat);
      })
      .catch((cause: ErreurInterface) => {
        if (requeteActive) definirErreur(cause);
      });

    return () => {
      requeteActive = false;
    };
  }, [filtres, revision]);

  utiliserEffet(() => {
    const selection = filtres.commune_iso
      ? { niveau: "COMMUNE" as NiveauLimiteAdministrative, iso: filtres.commune_iso }
      : filtres.province_iso
        ? { niveau: "PROVINCE" as NiveauLimiteAdministrative, iso: filtres.province_iso }
        : filtres.region_iso
          ? { niveau: "REGION" as NiveauLimiteAdministrative, iso: filtres.region_iso }
          : null;

    if (!selection) {
      const minuteur = window.setTimeout(() => {
        definirLimiteAdministrative(null);
        definirChargementLimite(false);
      }, 0);
      return () => window.clearTimeout(minuteur);
    }

    let requeteActive = true;
    const minuteur = window.setTimeout(() => {
      if (requeteActive) definirChargementLimite(true);
    }, 0);
    consulterGeometrieLocalite(selection.niveau, selection.iso)
      .then((limite) => {
        if (requeteActive) definirLimiteAdministrative(limite);
      })
      .catch(() => {
        if (requeteActive) definirLimiteAdministrative(null);
      })
      .finally(() => {
        if (requeteActive) definirChargementLimite(false);
      });

    return () => {
      requeteActive = false;
      window.clearTimeout(minuteur);
    };
  }, [filtres.commune_iso, filtres.province_iso, filtres.region_iso]);

  return (
    <div className="page-sig">
      <div className="barre-outils-sig">
        <div className="choix-couche actif"><LandPlot size={15} /> Parcelles <strong>{pageParcelles?.count ?? "—"}</strong></div>
        <div className="separateur-outils" />
        <div className="selecteur-fond-carte">
          <button type="button" aria-expanded={menuFondsOuvert} onClick={() => definirMenuFondsOuvert((ouvert) => !ouvert)}>
            <Layers3 size={15} /> Fond : {fondCartographique === "STANDARD" ? "Standard" : "Satellite"}
          </button>
          {menuFondsOuvert ? (
            <div className="menu-fonds-carte">
              {(["STANDARD", "SATELLITE"] as FondCartographique[]).map((fond) => (
                <button key={fond} type="button" onClick={() => {
                  definirFondCartographique(fond);
                  definirMenuFondsOuvert(false);
                }}>
                  <span>{fond === "STANDARD" ? "Carte standard" : "Vue satellite"}</span>
                  {fondCartographique === fond ? <Check size={15} /> : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <button type="button" title="Recharger les parcelles avec les filtres actuels" onClick={() => definirRevision((valeur) => valeur + 1)}>
          <RefreshCw size={15} /> Actualiser
        </button>
      </div>
      <FiltresParcellesComposant
        filtres={filtres}
        changer={definirFiltres}
        reinitialiser={() => definirFiltres(filtresInitiaux)}
      />

      <div className="espace-carte-sig">
        <div className="carte-sig">
          {erreur ? (
            <div className="erreur-sur-carte">
              <MessageEtat
                type="erreur"
                titre="Carte indisponible"
                description={erreur.message}
                action={() => {
                  definirErreur(null);
                  definirRevision((valeur) => valeur + 1);
                }}
              />
            </div>
          ) : (
            <CarteParcelles
              parcelles={pageParcelles?.results ?? []}
              fondCartographique={fondCartographique}
              limiteAdministrative={limiteAdministrative}
            />
          )}
          <div className="legende-carte-compacte">
            <strong>Légende</strong>
            <span><i className="symbole-parcelle-carte" /> Parcelles levées</span>
            {limiteAdministrative ? (
              <span><i className="symbole-limite-administrative" /> Limite de {limiteAdministrative.nom}</span>
            ) : null}
          </div>
          {chargementLimite ? (
            <div className="chargement-limite-carte">Chargement de la limite…</div>
          ) : null}
          {pageParcelles?.count === 0 ? (
            <div className="message-carte-vide">
              Aucune parcelle synchronisée dans l’API foncière.
            </div>
          ) : null}
        </div>

      </div>

      <div className="indicateurs-sig">
        <div><span className="pastille-sig orange"><LandPlot size={16} /></span><strong>{pageParcelles?.count ?? "—"}</strong><small>Parcelles</small></div>
        <div><span className="pastille-sig vert"><Layers3 size={16} /></span><strong>{limiteAdministrative ? 2 : 1}</strong><small>Couches visibles</small></div>
      </div>
    </div>
  );
}
