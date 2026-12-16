import { roomsPageController, groupByFloor, manualActionsFor, ROOM_STATES, ROOM_TYPES, STATE_LABELS, TYPE_LABELS, type RoomState, type RoomType } from "@/modules/rooms";
import { Shell } from "@/shared/ui/Shell";
import { ActionForm } from "@/shared/ui/ActionForm";
import { formatFcfa } from "@/shared/format";
import { changeRateAction, changeStateAction, createRoomAction, updateRoomAction } from "@/app/actions";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;
const LEGEND_COLORS: Record<RoomState, string> = { LIBRE: "#224285", OCCUPEE: "#1E5FB3", A_NETTOYER: "#DDEDFC", MAINTENANCE: "#D1D5DB" };

export default async function RoomsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { session, rooms } = await roomsPageController(sp);
  if (session.kind !== "MEMBER") return null;
  const isDirector = session.role === "DIRECTOR";
  const floors = groupByFloor(rooms);
  const filtered = ["type", "state", "floor"].some((k) => typeof sp[k] === "string" && sp[k] !== "");
  const val = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");

  return (
    <Shell session={session} active="rooms">
      <div className="pad">
        <h1 className="t1">Chambres</h1>
        <div className="card">
          <form className="filters" method="get">
            <label>Type
              <select name="type" defaultValue={val("type")}><option value="">Tous</option>{ROOM_TYPES.map((t: RoomType) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}</select>
            </label>
            <label>État
              <select name="state" defaultValue={val("state")}><option value="">Tous</option>{ROOM_STATES.map((s: RoomState) => <option key={s} value={s}>{STATE_LABELS[s]}</option>)}</select>
            </label>
            <label>Étage<input name="floor" type="number" min={0} max={30} defaultValue={val("floor")} style={{ width: 90 }} /></label>
            <button className="b2" type="submit">Filtrer</button>
            {filtered && <a className="b2 linkbtn" href="/chambres">Réinitialiser les filtres</a>}
          </form>
          <div className="legend" aria-label="Légende des états">
            {ROOM_STATES.map((s) => (
              <span key={s} className="mu"><i className="dotl" style={{ background: LEGEND_COLORS[s] }} />{STATE_LABELS[s]}</span>
            ))}
          </div>

          {floors.length === 0 && (
            <p className="mu" role="status">
              {filtered ? "Aucune chambre ne correspond à ces filtres." : isDirector ? "Aucune chambre pour le moment. Ajoutez votre première chambre ci-dessous." : "Aucune chambre n'est enregistrée pour le moment."}
            </p>
          )}

          {floors.map((f) => (
            <section key={f.floor} aria-label={`Étage ${f.floor}`}>
              <h2 className="floor-title">{f.floor === 0 ? "Rez-de-chaussée" : `Étage ${f.floor}`}</h2>
              <div className="rooms-grid">
                {f.rooms.map((r) => {
                  const actions = manualActionsFor(r.state, session.role);
                  return (
                    <article key={r.id} className={`room ${r.state}`}>
                      <div className="row2">
                        <span className="num">Chambre {r.number}</span>
                        <span className={`st ${r.state}`}>{STATE_LABELS[r.state]}</span>
                      </div>
                      <span className="mu">{TYPE_LABELS[r.type]}</span>
                      {r.rate !== undefined && <span>{formatFcfa(r.rate)} / nuit</span>}
                      {actions.map((a) => (
                        <ActionForm key={a.to} action={changeStateAction} submitLabel={a.label} buttonClass="b2">
                          <input type="hidden" name="roomId" value={r.id} />
                          <input type="hidden" name="state" value={a.to} />
                        </ActionForm>
                      ))}
                      {isDirector && (
                        <details>
                          <summary>Modifier</summary>
                          <ActionForm action={updateRoomAction} submitLabel="Enregistrer" successMessage="Chambre modifiée.">
                            <input type="hidden" name="roomId" value={r.id} />
                            <label className="fld">Numéro<input name="number" defaultValue={r.number} required maxLength={10} /></label>
                            <label className="fld">Type
                              <select name="type" defaultValue={r.type}>{ROOM_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}</select>
                            </label>
                            <label className="fld">Étage<input name="floor" type="number" min={0} max={30} defaultValue={r.floor} required /></label>
                          </ActionForm>
                          <ActionForm action={changeRateAction} submitLabel="Changer le tarif" successMessage="Tarif modifié.">
                            <input type="hidden" name="roomId" value={r.id} />
                            <label className="fld">Tarif par nuit (FCFA)<input name="rate" type="number" min={100} step={100} defaultValue={r.rate} required /></label>
                          </ActionForm>
                        </details>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {isDirector && (
          <div className="card">
            <h2 className="h">Ajouter une chambre</h2>
            <ActionForm action={createRoomAction} submitLabel="Ajouter" successMessage="Chambre ajoutée.">
              <div className="two">
                <label className="fld">Numéro<input name="number" required maxLength={10} placeholder="101" /></label>
                <label className="fld">Étage<input name="floor" type="number" min={0} max={30} defaultValue={1} required /></label>
              </div>
              <div className="two">
                <label className="fld">Type
                  <select name="type" defaultValue="STANDARD">{ROOM_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}</select>
                </label>
                <label className="fld">Tarif par nuit (FCFA)<input name="rate" type="number" min={100} step={100} defaultValue={25000} required /></label>
              </div>
            </ActionForm>
          </div>
        )}
      </div>
    </Shell>
  );
}
