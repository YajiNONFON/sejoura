import type { ReactNode } from "react";
import { formatDate, initials } from "@/shared/format";
import { getClock } from "@/shared/clock";
import { logoutAction } from "@/app/actions";
import type { Session } from "@/modules/auth";

type Key = "home" | "planning" | "rooms" | "analytics" | "team" | "settings" | "support";
const ICONS: Record<Key, ReactNode> = {
  home: <><rect x="3" y="4" width="18" height="6" rx="2" /><rect x="3" y="14" width="18" height="6" rx="2" /></>,
  planning: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 11h18" /></>,
  rooms: <path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 18h18M6 10V6h12v4" />,
  analytics: <><path d="M4 4v16h16" /><path d="M8 15l4-4 3 3 5-6" /></>,
  team: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></>,
  support: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01" /></>,
};

interface Item { key: Key; label: string; href: string; live: boolean }

function itemsFor(role: string): { main: Item[]; bottom: Item[] } {
  const home: Item = { key: "home", label: "Tableau de bord", href: "/", live: false };
  const planning: Item = { key: "planning", label: "Planning", href: "/planning", live: false };
  const rooms: Item = { key: "rooms", label: "Chambres", href: "/chambres", live: true };
  const analytics: Item = { key: "analytics", label: "Analytique", href: "/analytique", live: false };
  const team: Item = { key: "team", label: "Équipe", href: "/equipe", live: true };
  const bottom: Item[] = [
    { key: "settings", label: "Paramètres", href: "/parametres", live: true },
    { key: "support", label: "Support", href: "/support", live: false },
  ];
  if (role === "DIRECTOR") return { main: [home, planning, rooms, analytics, team], bottom };
  if (role === "RECEPTION") return { main: [home, planning, rooms, analytics], bottom };
  return { main: [rooms], bottom };
}

function NavItem({ item, active }: { item: Item; active: Key }) {
  const icon = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      {ICONS[item.key]}
    </svg>
  );
  if (!item.live) {
    return (
      <span className="nav soon" aria-disabled="true" title="Disponible dans un prochain module">
        {icon}
        {item.label}
      </span>
    );
  }
  return (
    <a className={`nav${item.key === active ? " on" : ""}`} href={item.href} aria-current={item.key === active ? "page" : undefined}>
      {icon}
      {item.label}
    </a>
  );
}

export function Shell({ session, active, children }: { session: Extract<Session, { kind: "MEMBER" }>; active: Key; children: ReactNode }) {
  const { main, bottom } = itemsFor(session.role);
  const canCreateReservation = session.role !== "HOUSEKEEPING";
  const links = (
    <>
      {main.map((i) => <NavItem key={i.key} item={i} active={active} />)}
      <div className="nsep" />
      {bottom.map((i) => <NavItem key={i.key} item={i} active={active} />)}
    </>
  );
  return (
    <div className="frame">
      <div className="app">
        <nav className="sb" aria-label="Navigation principale">
          <div className="logo"><span className="lg">S</span>Séjoura</div>
          {links}
        </nav>
        <div className="main">
          <header className="top">
            <details className="mnav">
              <summary aria-label="Ouvrir le menu">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
              </summary>
              <nav className="mnav-panel" aria-label="Navigation principale">{links}</nav>
            </details>
            <span className="mlogo" aria-hidden="true"><span className="lg">S</span></span>
            <span className="pill hotel">{session.organizationName}</span>
            <span className="sp" />
            <span className="date">{formatDate(getClock().now())}</span>
            {canCreateReservation && (
              <button className="btn newres" type="button" disabled title="Disponible avec le module Réservations">+ Nouvelle réservation</button>
            )}
            <span className="hname">{session.fullName}</span>
            <span className="av" role="img" aria-label={`Avatar de ${session.fullName}`}>{initials(session.fullName)}</span>
            <form action={logoutAction}>
              <button className="lo" type="submit" aria-label="Se déconnecter">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 8l4 4-4 4M20 12H9" /></svg>
              </button>
            </form>
          </header>
          <main>{children}</main>
        </div>
      </div>
    </div>
  );
}
