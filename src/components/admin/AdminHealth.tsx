import type { AdminHealth as Health } from "../../schemas/admin";

const dateTime = new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "short" });

function timestamp(value: string | null) {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? dateTime.format(date) : null;
}

function Row({ label, value, variant = "", detail }: { label: string; value: string; variant?: string; detail?: string | null | undefined }) {
  return <div className="status-row">
    <span>{label}</span>
    <span className="health-status"><strong className={variant ? "is-" + variant : ""}>{value}</strong>{detail && <small>{detail}</small>}</span>
  </div>;
}

export function AdminHealth({ health }: { health: Health | undefined }) {
  const lastCleanup = timestamp(health?.cleanup.lastCleanupAt ?? null);
  const lastReconcile = timestamp(health?.reconcile.lastReconcileAt ?? null);
  const resend = health?.resend;
  const lastMail = resend?.lastAttempt;
  const mailStatus = !resend?.configured ? "Sin configurar" : lastMail?.sent === false ? "Último envío fallido" :
    resend.testSender ? "Remitente de prueba" : "Configurado";
  const mailDetail = lastMail ? (lastMail.sent ? "Aceptado por Resend" : "Falló el") + " · " + (timestamp(lastMail.occurredAt) ?? "") : null;
  return <section className="admin-panel" aria-labelledby="health-title"><div className="panel-heading"><h2 id="health-title">Salud del sistema</h2></div><div className="status-list" id="health-list">{!health ? <p className="admin-empty">Consultando servicios…</p> : <>
    <Row label="Worker" value={health.worker.ok ? "Operativo" : "Error"} variant={health.worker.ok ? "ok" : "error"} />
    <Row label="Base de datos D1" value={health.d1.ok ? "Operativa" : "Error"} variant={health.d1.ok ? "ok" : "error"} />
    <Row label="Almacenamiento B2" value={health.b2.ok ? "Operativo" : "Error"} variant={health.b2.ok ? "ok" : "error"} />
    <Row label="Firma de enlaces" value={health.b2Signing.ok ? "Operativa" : "Error"} variant={health.b2Signing.ok ? "ok" : "error"} />
    <Row label="Correo de recuperación" value={mailStatus} variant={lastMail?.sent === false ? "error" : resend?.configured && !resend.testSender ? "ok" : "info"} detail={mailDetail} />
    <Row label="Limpieza automática" value={health.cleanup.failures ? "Revisar" : lastCleanup ? "Operativa" : "Pendiente de primera ejecución"} variant={health.cleanup.failures ? "error" : lastCleanup ? "ok" : "info"} detail={health.cleanup.failures ? health.cleanup.failures + " fallos en la última ejecución" : undefined} />
    <Row label="Última limpieza" value={lastCleanup ?? "Sin ejecución registrada"} variant="info" />
    <Row label="Reconciliación" value={lastReconcile ?? "Pendiente de primera ejecución"} variant={lastReconcile ? "ok" : "info"} />
  </>}</div></section>;
}
