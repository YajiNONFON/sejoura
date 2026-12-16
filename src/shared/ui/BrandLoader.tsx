/** Écran de chargement aux couleurs de Séjoura : logo dans un anneau qui tourne, nom qui scintille. */
export function BrandLoader() {
  return (
    <div className="loader" role="status" aria-live="polite">
      <div className="loader-mark">
        <span className="loader-ring" aria-hidden="true" />
        <span className="loader-logo" aria-hidden="true">S</span>
      </div>
      <div className="loader-word" aria-hidden="true">Séjoura</div>
      <span className="sr-only">Chargement en cours</span>
    </div>
  );
}
