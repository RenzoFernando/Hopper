import { formatBytes } from "../../lib/format";
import type { AdminUsage } from "../../schemas/admin";

function MetricIcon({ kind }: { kind: "storage" | "ok" | "transfer" | "warning" }) {
  const paths = {
    storage: <path d="M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3Zm0 0v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6m-14 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />,
    ok: <path d="M20 11a8 8 0 1 1-3-6.2M8.5 11.5l2.2 2.2L16 8.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />,
    transfer: <path d="M7 7h11l-3-3m3 3-3 3M17 17H6l3 3m-3-3 3-3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />,
    warning: <path d="M12 8v5m0 3h.01M4.7 19h14.6a1.5 1.5 0 0 0 1.3-2.25L13.3 4.1a1.5 1.5 0 0 0-2.6 0L3.4 16.75A1.5 1.5 0 0 0 4.7 19Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />,
  };
  return <svg viewBox="0 0 24 24">{paths[kind]}</svg>;
}

export function AdminMetrics({ usage }: { usage: AdminUsage | undefined }) {
  const percent = usage ? Math.min(100, Math.max(0, usage.storage.estimatedBytes / usage.storage.referenceBytes * 100)) : 0;
  const storageState = !usage ? { label: "Consultando…", className: "usage-state" } : usage.storage.blocked ? { label: "Bloqueo preventivo activo", className: "usage-state is-error" } : usage.storage.warning ? { label: "Advertencia de almacenamiento", className: "usage-state is-warning" } : { label: "Dentro del margen interno", className: "usage-state is-ok" };
  const failures = usage ? usage.today.failedUploads + usage.today.cleanupFailures : null;
  return <section className="admin-grid" aria-label="Resumen de uso">
    <article className="metric-card">
      <span className="metric-label"><span className="metric-icon is-info" aria-hidden="true"><MetricIcon kind="storage" /></span>Almacenamiento</span>
      <strong id="usage-storage">{usage ? formatBytes(usage.storage.estimatedBytes) : "—"}</strong>
      <div className="storage-track" aria-hidden="true"><span id="storage-meter" style={{ width: percent + "%" }} /></div>
      {usage && <small className="usage-state" id="usage-free">{formatBytes(usage.storage.freeEstimatedBytes)} libres de {formatBytes(usage.storage.referenceBytes)}</small>}
      <small className={storageState.className} id="storage-state">{storageState.label}</small>
    </article>
    <article className="metric-card">
      <span className="metric-label"><span className="metric-icon is-success" aria-hidden="true"><MetricIcon kind="ok" /></span>Salas activas</span>
      <strong>{usage ? usage.rooms.active + " de " + usage.rooms.maximum : "—"}</strong>
      {usage && <small className="usage-state">{Math.max(0, usage.rooms.maximum - usage.rooms.active)} plazas disponibles</small>}
    </article>
    <article className="metric-card">
      <span className="metric-label"><span className="metric-icon is-info" aria-hidden="true"><MetricIcon kind="transfer" /></span>Transferencias hoy</span>
      <strong id="usage-today-transfers">{usage?.today.uploadsCount ?? "—"}</strong>
      {usage && <>
        <small className="usage-state">{formatBytes(usage.today.uploadBytes)} subidos · {formatBytes(usage.today.deletedBytes)} retirados</small>
        <small className="usage-state">{usage.last7Days.uploadsCount} envíos en 7 días · {formatBytes(usage.last7Days.uploadBytes)}</small>
      </>}
    </article>
    <article className="metric-card">
      <span className="metric-label"><span className={"metric-icon " + (failures ? "is-danger" : "is-success")} aria-hidden="true"><MetricIcon kind={failures ? "warning" : "ok"} /></span>Fallos hoy</span>
      <strong id="usage-today-failures">{failures ?? "—"}</strong>
      {usage && <small className="usage-state">{failures ? usage.today.failedUploads + " en subidas · " + usage.today.cleanupFailures + " en limpieza" : "Sin fallos registrados hoy"}</small>}
    </article>
  </section>;
}
