"use client";

export default function RoomsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="login">
      <div className="card" role="alert">
        <h1 className="h">Les chambres n'ont pas pu être chargées</h1>
        <p className="mu">Une erreur est survenue. Réessayez dans un instant.</p>
        <button className="btn" type="button" onClick={reset}>Réessayer</button>
      </div>
    </div>
  );
}
