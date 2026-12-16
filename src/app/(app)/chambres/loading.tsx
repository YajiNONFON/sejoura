export default function Loading() {
  return (
    <div className="frame">
      <div className="app">
        <div className="main pad" role="status" aria-live="polite">
          <p className="mu">Chargement des chambres…</p>
        </div>
      </div>
    </div>
  );
}
