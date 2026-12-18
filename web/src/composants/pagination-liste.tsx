"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface ProprietesPaginationListe {
  pageActuelle: number;
  nombreElements: number;
  taillePage?: number;
  changerPage: (page: number) => void;
}

function construirePages(pageActuelle: number, nombrePages: number) {
  if (nombrePages <= 5) {
    return Array.from({ length: nombrePages }, (_, index) => index + 1);
  }

  const premierePage = Math.min(
    Math.max(1, pageActuelle - 2),
    nombrePages - 4,
  );
  return Array.from({ length: 5 }, (_, index) => premierePage + index);
}

export function PaginationListe({
  pageActuelle,
  nombreElements,
  taillePage = 10,
  changerPage,
}: ProprietesPaginationListe) {
  const nombrePages = Math.max(1, Math.ceil(nombreElements / taillePage));
  const pageValide = Math.min(Math.max(1, pageActuelle), nombrePages);

  if (nombrePages <= 1) return null;

  return (
    <nav className="pagination-liste" aria-label="Pagination de la liste">
      <span>
        Page {pageValide} sur {nombrePages}
      </span>
      <div>
        <button
          type="button"
          disabled={pageValide === 1}
          onClick={() => changerPage(pageValide - 1)}
          aria-label="Page précédente"
        >
          <ChevronLeft size={15} />
        </button>
        {construirePages(pageValide, nombrePages).map((page) => (
          <button
            className={page === pageValide ? "active" : ""}
            type="button"
            key={page}
            onClick={() => changerPage(page)}
            aria-current={page === pageValide ? "page" : undefined}
          >
            {page}
          </button>
        ))}
        <button
          type="button"
          disabled={pageValide === nombrePages}
          onClick={() => changerPage(pageValide + 1)}
          aria-label="Page suivante"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </nav>
  );
}
