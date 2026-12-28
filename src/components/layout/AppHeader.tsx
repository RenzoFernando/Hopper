import { Link, NavLink } from "react-router-dom";
import { FileIcon, RulesIcon } from "../transfers/icons";
import { DocumentLink } from "./DocumentLinks";

type AppHeaderVariant = "home" | "room" | "admin" | "simple";

type AppHeaderProps = {
  variant?: AppHeaderVariant;
  authenticated?: boolean;
  installVisible?: boolean;
  updateVisible?: boolean;
  onInstall?: () => void;
  onUpdate?: () => void;
  onOpenRules?: () => void;
};

function SettingsIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M11 2h2l.5 2.1c.65.2 1.28.46 1.86.78l1.88-1.05 2.83 2.83-1.05 1.88c.32.58.58 1.21.78 1.86L22 11v2l-2.1.5c-.2.65-.46 1.28-.78 1.86l1.05 1.88-2.83 2.83-1.88-1.05c-.58.32-1.21.58-1.86.78L13 22h-2l-.5-2.1c-.65-.2-1.28-.46-1.86-.78l-1.88 1.05-2.83-2.83 1.05-1.88c-.32-.58-.58-1.21-.78-1.86L2 13v-2l2.1-.5c.2-.65.46-1.28.78-1.86L3.83 6.76l2.83-2.83 1.88 1.05c.58-.32 1.21-.58 1.86-.78L11 2Z" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" strokeLinecap="round" />
    <circle cx="12" cy="12" r="3.15" fill="none" stroke="currentColor" strokeWidth="1.55" />
  </svg>;
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m4 11 8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8Zm5.5 9.5v-6h5v6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19 7v5h-5M5 17v-5h5M7.1 8.2A6.5 6.5 0 0 1 18.4 10M16.9 15.8A6.5 6.5 0 0 1 5.6 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10 4H5.8A1.8 1.8 0 0 0 4 5.8v12.4A1.8 1.8 0 0 0 5.8 20H10M14 8l4 4-4 4M18 12H9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 15V4m0 0L8 8m4-4 4 4M5 12v6.2A1.8 1.8 0 0 0 6.8 20h10.4a1.8 1.8 0 0 0 1.8-1.8V12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Brand({ homeLabel }: { homeLabel: string }) {
  return (
    <Link className="brand" to="/" state={{ showHome: true }} aria-label={homeLabel}>
      <img className="brand-mark" src="/assets/favicon.svg" alt="" />
      <span className="brand-name">HOPPER</span>
    </Link>
  );
}

export function AppHeader({
  variant = "simple",
  authenticated = false,
  installVisible = false,
  updateVisible = false,
  onInstall,
  onUpdate,
  onOpenRules
}: AppHeaderProps) {
  if (variant === "home") {
    return (
      <header className="site-header">
        <Brand homeLabel="Hopper — transferencia temporal" />
        <nav className="public-nav" id="public-nav" aria-label="Accesos de Hopper" hidden={authenticated}>
          <NavLink className="hopper-nav-link" to="/" state={{ showHome: true }} end><HomeIcon />Inicio</NavLink>
          <RulesLink />
          <button className="header-link header-button" id="install-button" type="button" hidden={!installVisible} onClick={onInstall}>Instalar</button>
          <button className="icon-button info-icon-button" id="update-button" type="button" aria-label="Actualizar Hopper" title="Actualizar" hidden={!updateVisible} onClick={onUpdate}><RefreshIcon /></button>
        </nav>
        <nav className="header-session hopper-nav" id="header-session" aria-label="Accesos de administrador" hidden={!authenticated}>
          <PrivateLinks />
          <button className="header-link header-button" id="install-button-session" type="button" hidden={!installVisible} onClick={onInstall}>Instalar</button>
          <button className="icon-button info-icon-button" id="update-button-session" type="button" aria-label="Actualizar Hopper" title="Actualizar" hidden={!updateVisible} onClick={onUpdate}><RefreshIcon /></button>
        </nav>
      </header>
    );
  }

  if (variant === "room") {
    return (
      <header className="site-header">
        <Brand homeLabel="Volver a Hopper" />
        <nav className="hopper-nav" aria-label="Accesos de Hopper">
          <NavLink className="hopper-nav-link" to="/" state={{ showHome: true }} end><HomeIcon />Inicio</NavLink>
          {onOpenRules
            ? <button type="button" className="hopper-nav-link header-button" aria-haspopup="dialog" onClick={onOpenRules}><RulesIcon />Reglas de uso</button>
            : <RulesLink />}
        </nav>
      </header>
    );
  }

  if (variant === "admin") {
    return (
      <header className="site-header">
        <Brand homeLabel="Volver a Hopper" />
        <nav className="hopper-nav" aria-label="Accesos de administrador"><PrivateLinks /></nav>
      </header>
    );
  }

  return <header className="site-header"><Brand homeLabel="Volver a Hopper" /><nav className="hopper-nav" aria-label="Accesos de Hopper"><NavLink className="hopper-nav-link" to="/" state={{ showHome: true }} end><HomeIcon />Inicio</NavLink><RulesLink /></nav></header>;
}

function RulesLink() {
  return <DocumentLink className="hopper-nav-link" to="/reglas"><RulesIcon />Reglas de uso</DocumentLink>;
}

function PrivateLinks() {
  return <>
    <NavLink className="hopper-nav-link" to="/space"><FileIcon />Transferencias</NavLink>
    <NavLink className="hopper-nav-link" to="/admin"><SettingsIcon />Administración</NavLink>
    <RulesLink />
  </>;
}

export { LogoutIcon, RefreshIcon, ShareIcon, SettingsIcon };
