import { useRef, useState, type FormEvent } from "react";
import { formatBytes } from "../../lib/format";
import { ROOM_INACTIVITY_MINUTES, ROOM_TTL_MINUTES } from "../../lib/retention";
import type { AdminUsage, RoomLimitsUpdate } from "../../schemas/admin";
import { EditTimeIcon } from "../transfers/icons";

const MIB = 1024 ** 2;
const fields = [
  { key: "lifetimeMinutes", label: "Duración máxima de sala", unit: "min", maximum: 60 },
  { key: "inactivityMinutes", label: "Inactividad de sala", unit: "min", maximum: 60 },
  { key: "maxRooms", label: "Salas simultáneas", unit: "", maximum: 12 },
  { key: "maxItems", label: "Elementos por sala", unit: "", maximum: 100 },
  { key: "maxFileBytes", label: "Tamaño por archivo", unit: "MiB", maximum: 512, bytes: true },
  { key: "maxBytes", label: "Espacio por sala", unit: "MiB", maximum: 1024, bytes: true }
] as const;

function Row({ label, value }: { label: string; value: string }) {
  return <div className="status-row"><span>{label}</span><strong>{value}</strong></div>;
}

export function AdminLimits({ usage, onSave }: { usage: AdminUsage | undefined; onSave: (limits: RoomLimitsUpdate) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [message, setMessage] = useState("");
  const limits: RoomLimitsUpdate | null = usage ? {
    maxRooms: usage.limits.maxRooms,
    lifetimeMinutes: usage.limits.roomLifetimeMinutes ?? usage.limits.roomMaxTtlMinutes ?? ROOM_TTL_MINUTES,
    inactivityMinutes: usage.limits.roomInactivityMinutes ?? ROOM_INACTIVITY_MINUTES,
    maxFileBytes: usage.limits.roomMaxFileBytes,
    maxBytes: usage.limits.roomMaxBytes,
    maxItems: usage.limits.roomMaxItems
  } : null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingRef.current) return;
    const values = new FormData(event.currentTarget);
    const next = Object.fromEntries(fields.map((field) => {
      const value = Number(values.get(field.key));
      return [field.key, "bytes" in field ? Math.round(value * MIB) : value];
    })) as RoomLimitsUpdate;

    if (next.inactivityMinutes > next.lifetimeMinutes) {
      setMessage("La inactividad debe ser menor o igual a la duración de la sala.");
      return;
    }
    if (next.maxFileBytes > next.maxBytes) {
      setMessage("El tamaño por archivo debe caber en el espacio de la sala.");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setMessage("");
    try {
      await onSave(next);
      setEditing(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No fue posible guardar los límites.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return <section className="admin-panel" aria-labelledby="limits-title">
    <div className="panel-heading"><h2 id="limits-title">Límites operativos</h2>
      {limits && !editing && <button className="secondary-button" type="button" onClick={() => { setMessage(""); setEditing(true); }}><EditTimeIcon />Editar límites</button>}
    </div>
    {!limits || !usage ? <p className="admin-empty">Consultando límites…</p> : editing ?
      <form className="limits-form" onSubmit={(event) => { void submit(event); }}>
        <p>La duración, la inactividad y las cuotas se aplican a las salas nuevas. El máximo de salas simultáneas se aplica al crear la siguiente.</p>
        <fieldset disabled={saving}>
          {fields.map((field) => {
            const bytes = "bytes" in field;
            return <label key={field.key}><span>{field.label}{field.unit && " (" + field.unit + ")"}</span>
              <input name={field.key} type="number" required min={bytes ? 1 / MIB : 1} max={field.maximum}
                step={bytes ? "any" : 1} defaultValue={limits[field.key] / (bytes ? MIB : 1)} />
            </label>;
          })}
        </fieldset>
        {message && <p className="is-error" role="alert">{message}</p>}
        <div className="page-actions"><button className="secondary-button" type="button" disabled={saving} onClick={() => setEditing(false)}>Cancelar</button><button className="primary-button" type="submit" disabled={saving}>{saving ? "Guardando…" : "Guardar límites"}</button></div>
      </form> :
      <div className="status-list" id="limits-list">
        {fields.map((field) => <Row key={field.key} label={field.label} value={"bytes" in field ? formatBytes(limits[field.key]) : [limits[field.key], field.unit].filter(Boolean).join(" ")} />)}
        <details className="admin-detail"><summary>Almacenamiento y actividad</summary>
          <Row label="Máximo por archivo privado" value={formatBytes(usage.limits.maxFileBytes)} />
          <Row label="Límite interno" value={formatBytes(usage.limits.storageInternalLimitBytes)} />
          <Row label="Advertencia" value={formatBytes(usage.limits.storageWarningBytes)} />
          <Row label="Elementos activos" value={String(usage.limits.activeItems)} />
          <Row label="Subidas pendientes" value={String(usage.limits.pendingUploads)} />
          <Row label="Huérfanos" value={String(usage.limits.orphanItems)} />
          <Row label="Fallos de limpieza" value={String(usage.limits.cleanupFailures)} />
        </details>
      </div>}
  </section>;
}
