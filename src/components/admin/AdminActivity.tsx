import { useState } from "react";
import { formatBytes } from "../../lib/format";
import type { AdminUsage } from "../../schemas/admin";

type Day = NonNullable<AdminUsage["daily"]>[number];

const dayShort = new Intl.DateTimeFormat("es-CO", { weekday: "short", day: "numeric", timeZone: "UTC" });
const dayFull = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

function chartDate(value: string) {
  return new Date(value + "T12:00:00Z");
}

function ActivityChart({ days, kind }: { days: Day[]; kind: "transfers" | "bytes" }) {
  const [selectedDate, setSelectedDate] = useState("");
  const selected = days.find((day) => day.date === selectedDate) ?? days.at(-1);
  const transfers = kind === "transfers";
  const first = (day: Day) => transfers ? day.uploadsCount : day.uploadBytes;
  const second = (day: Day) => transfers ? day.failedUploads + day.cleanupFailures : day.deletedBytes;
  const scale = Math.max(1, ...days.map((day) => Math.max(first(day), second(day))));
  const firstLabel = transfers ? "Envíos" : "Subidos";
  const secondLabel = transfers ? "Fallos" : "Retirados";
  const format = (amount: number) => transfers ? amount.toLocaleString("es-CO") : formatBytes(amount);
  return <div className="admin-chart">
    <h3>{transfers ? "Transferencias y fallos" : "Volumen de archivos"}</h3>
    <div className="chart-legend"><span className="chart-primary">{firstLabel}</span><span className={transfers ? "chart-failures" : "chart-deleted"}>{secondLabel}</span></div>
    <div className="chart-columns">
      {days.map((day) => {
        const date = chartDate(day.date);
        const summary = dayFull.format(date) + " · " + firstLabel + " " + format(first(day)) + " · " + secondLabel + " " + format(second(day));
        return <button key={day.date} className="chart-day" type="button" aria-pressed={selected?.date === day.date}
          aria-label={summary} title={summary} onClick={() => setSelectedDate(day.date)}>
          <span className="chart-bars" aria-hidden="true">
            <span className="chart-primary" style={{ height: (first(day) / scale * 100) + "%" }} />
            <span className={transfers ? "chart-failures" : "chart-deleted"} style={{ height: (second(day) / scale * 100) + "%" }} />
          </span>
          <span aria-hidden="true">{dayShort.format(date)}</span>
        </button>;
      })}
    </div>
    {selected && <p className="chart-selection" aria-live="polite">{dayFull.format(chartDate(selected.date))} · {firstLabel} {format(first(selected))} · {secondLabel} {format(second(selected))}</p>}
  </div>;
}

export function AdminActivity({ usage }: { usage: AdminUsage | undefined }) {
  const days = usage?.daily ?? [];
  return <section className="admin-panel admin-activity" aria-labelledby="activity-title">
    <div className="panel-heading"><h2 id="activity-title">Actividad de los últimos 7 días</h2><span className="chart-time-zone">Días en UTC</span></div>
    {days.length ? <div className="admin-charts"><ActivityChart days={days} kind="transfers" /><ActivityChart days={days} kind="bytes" /></div> :
      <p className="admin-empty">{usage ? "El historial diario no está disponible en este servicio." : "Consultando actividad…"}</p>}
  </section>;
}
