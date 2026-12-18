import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { sessionStore } from "../api/client";
import { itemsApi } from "../api/items";
import { AppFooter } from "../components/layout/AppFooter";
import { AppHeader, LogoutIcon } from "../components/layout/AppHeader";
import { TransferWorkspace } from "../components/transfers/TransferWorkspace";
import { usePwa } from "../hooks/usePwa";
import { appConfig } from "../lib/config";
import { PERSONAL_TTL_OPTIONS } from "../lib/retention";
import { isVisualTestRuntime } from "../lib/runtime";

type SyncVariant = "" | "busy" | "offline" | "ok";

export function SpacePage() {
  const navigate = useNavigate();
  const visual = isVisualTestRuntime();
  const pwa = usePwa();
  const [sync, setSync] = useState<{ label: string; variant: SyncVariant }>({ label: "Sincronizado", variant: "" });
  // Mantener estable la referencia: el hook de transferencias publica cambios de
  // sincronización desde un efecto dependiente de este callback. Una función inline
  // recreada en cada render provocaba un ciclo de actualizaciones e impedía navegar.
  const updateSync = useCallback((label: string, variant: SyncVariant) => {
    setSync((current) => current.label === label && current.variant === variant
      ? current
      : { label, variant });
  }, []);
  const hasSession = visual || sessionStore.hasPersonal();

  const goHome = useCallback(() => {
    sessionStore.clearPersonal();
    navigate("/", { replace: true });
  }, [navigate]);

  useEffect(() => {
    if (!hasSession) navigate("/", { replace: true });
  }, [hasSession, navigate]);

  useEffect(() => {
    const expired = () => goHome();
    window.addEventListener("hopper:session-expired", expired);
    return () => window.removeEventListener("hopper:session-expired", expired);
  }, [goHome]);

  return <>
    <div className="app-shell">
      <AppHeader variant="home" authenticated={hasSession} installVisible={pwa.installVisible} updateVisible={pwa.updateVisible} onInstall={() => { void pwa.install(); }} onUpdate={pwa.update} />
      <main className="app-main" id="app-main">
        <section className="workspace-screen screen" id="workspace-screen" hidden={!hasSession} aria-labelledby="transfer-title"><TransferWorkspace heading={
          <header className="workspace-heading">
            <div><h1 id="transfer-title">Transferencias</h1><p>Bandeja privada del administrador.</p></div>
            <div className="page-actions"><span className={`sync-state ${sync.variant ? `is-${sync.variant}` : ""}`.trim()} id="sync-state" aria-live="polite">{sync.label}</span><button className="secondary-button" type="button" id="logout-button" onClick={goHome}><LogoutIcon />Cerrar sesión</button></div>
          </header>
        } api={itemsApi} queryKey="personal" enabled={hasSession && !visual} maxFileBytes={appConfig.maxFileBytes} defaultTtlMinutes={appConfig.defaultTtlMinutes} ttlOptions={[...PERSONAL_TTL_OPTIONS]} pollIntervalMs={appConfig.pollIntervalMs} uploadConcurrency={appConfig.uploadConcurrency} onUnauthorized={goHome} onSyncChange={updateSync} emptyTitle="La bandeja está vacía" emptyCopy="Envía texto o archivos y aparecerán aquí en los demás dispositivos." /></section>
      </main>
    </div>
    <AppFooter />
  </>;
}
