import type { FormEvent } from "react";
import { RoomCodeInput } from "./RoomCodeInput";

type Props = {
  available: number | null;
  maximum: number | null;
  code: string;
  submitting: boolean;
  message: string;
  messageKind: "" | "success" | "error";
  onCodeChange: (code: string) => void;
  onCreate: () => void;
  onJoin: () => void;
};

export function RoomAccess(props: Props) {
  const handleJoin = (event: FormEvent) => { event.preventDefault(); props.onJoin(); };
  const canCreate = props.available !== null && props.available > 0 && !props.submitting;
  return <section className="home-access-card" aria-labelledby="public-rooms-title">
    <div className="home-card-heading"><h2 id="public-rooms-title">Salas públicas</h2><span id="room-capacity">{props.available ?? "—"}/{props.maximum ?? "—"} disponibles</span></div>
    <button className="primary-button home-create-room" id="public-create-room" type="button" disabled={!canCreate} onClick={props.onCreate}>Crear sala<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg></button>
    <form className="home-join-form" id="public-room-form" noValidate onSubmit={handleJoin}>
      <label htmlFor="public-room-code">Código de sala</label>
      <div className="home-access-row"><RoomCodeInput id="public-room-code" value={props.code} onChange={props.onCodeChange} disabled={props.submitting} /><button className="secondary-button" id="public-room-join" type="submit" disabled={props.submitting}>Entrar<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg></button></div>
      <p className={`room-access-message ${props.messageKind ? `is-${props.messageKind}` : ""}`.trim()} id="public-room-message" aria-live="polite" hidden={!props.message}>{props.message}</p>
    </form>
  </section>;
}
