import { useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { AppFooter } from "../components/layout/AppFooter";
import { AppHeader } from "../components/layout/AppHeader";
import { RoomCodeInput } from "../components/rooms/RoomCodeInput";
import { FileIcon } from "../components/transfers/icons";
import { useShareTarget } from "../features/share-target/useShareTarget";
import { ttlLabel } from "../lib/format";
import { isVisualTestRuntime } from "../lib/runtime";
import type { ShareDestination } from "../lib/share-target-storage";

export function ShareTargetPage() {
  const { search } = useLocation();
  return <ShareTargetView key={search} />;
}

function ShareTargetView() {
  const visual = isVisualTestRuntime();
  const share = useShareTarget(!visual);
  const filePicker = useRef<HTMLInputElement>(null);
  const [choosingRoom, setChoosingRoom] = useState(false);
  const busy = share.authBusy || share.sendBusy || share.receivingFiles;
  const showPin = visual || !share.hasPersonal;
  const showRoom = visual || !share.hasRoom || choosingRoom;
  const showAuth = visual || (!share.directSending && (showPin || showRoom));
  const showDestination = visual || (!share.directSending && share.hasDestination);
  const showTtl = showDestination && share.destination !== "room";

  return <>
    <div className="document-shell">
      <AppHeader variant="simple" />
      <main className="share-main">
        <section className="share-card" aria-labelledby="share-title">
          <h1 id="share-title">Enviar a</h1>
          <div className="share-summary" id="share-summary" aria-label="Contenido compartido">
            {share.summary.map((item, index) => <div className="share-item" key={index}><FileIcon /><span>{item}</span></div>)}
          </div>
          {!visual && <div className="share-file-picker">
            <input ref={filePicker} id="share-file-input" type="file" multiple hidden onChange={(event) => {
              const selected = Array.from(event.target.files || []);
              event.target.value = "";
              void share.attachFiles(selected);
            }} />
            <button className="secondary-button" type="button" disabled={busy} onClick={() => filePicker.current?.click()}>
              <FileIcon />{share.payload?.files.length ? "Añadir archivos" : "Elegir archivos"}
            </button>
          </div>}

          <div className="share-auth" id="share-auth" hidden={!showAuth}>
            <form className="share-auth-form" id="share-pin-form" noValidate hidden={!showPin} onSubmit={(event) => { event.preventDefault(); void share.submitPin(); }}>
              <label htmlFor="share-pin">PIN de administrador</label>
              <div className="share-auth-row"><input id="share-pin" type="password" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" autoComplete="current-password" enterKeyHint="go" aria-label="PIN de Mi espacio" placeholder="••••" value={share.pin} disabled={busy} onChange={(event) => share.setPin(event.target.value)} /><button className="secondary-button" id="share-pin-submit" type="submit" disabled={!visual && (busy || !share.hasContent || share.pin.length !== 4)}>Desbloquear</button></div>
              <p className={"share-auth-message " + (share.pinKind ? "is-" + share.pinKind : "")} id="share-pin-message" aria-live="polite" hidden={!share.pinMessage}>{share.pinMessage}</p>
            </form>
            <div className="share-auth-divider" id="share-auth-divider" aria-hidden="true" hidden={!showRoom || !showPin}><span>o</span></div>
            <form className="share-auth-form" id="share-room-form" noValidate hidden={!showRoom} onSubmit={(event) => { event.preventDefault(); void share.submitRoom(); }}>
              <label htmlFor="share-room-code">Código de sala</label>
              <div className="share-auth-row"><RoomCodeInput id="share-room-code" value={share.roomCode} ariaLabel="Código de sala" disabled={busy} onChange={share.setRoomCode} /><button className="secondary-button" id="share-room-submit" type="submit" disabled={!visual && (busy || !share.hasContent)}>Entrar y enviar</button></div>
              <p className={"share-auth-message " + (share.roomKind ? "is-" + share.roomKind : "")} id="share-room-message" aria-live="polite" hidden={!share.roomMessage}>{share.roomMessage}</p>
            </form>
            {!visual && showRoom && <button className="secondary-button share-create-room" id="share-create-room" type="button" disabled={busy || !share.hasContent} onClick={() => { void share.createRoomAndSend(); }}>Crear sala y enviar</button>}
          </div>

          <label className="field-label" id="share-destination-field" htmlFor="share-destination" hidden={!showDestination}>Destino<select id="share-destination" value={share.destination} disabled={busy} onChange={(event) => share.setDestination(event.target.value as ShareDestination)}>{share.destinations.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
          {showDestination && share.hasRoom && !visual && <button className="secondary-button share-room-choice" type="button" aria-expanded={choosingRoom} aria-controls="share-room-form" disabled={busy} onClick={() => setChoosingRoom(!choosingRoom)}>{choosingRoom ? "Ocultar otras salas" : "Usar otra sala"}</button>}
          <label className="field-label" id="share-ttl-field" htmlFor="share-ttl" hidden={!showTtl}>Expira en<select id="share-ttl" value={share.ttlMinutes} disabled={busy} onChange={(event) => share.setTtlMinutes(Number(event.target.value))}>{share.ttlOptions.map((value) => <option key={value} value={value}>{ttlLabel(value)}</option>)}</select></label>
          <p className="share-progress" id="share-progress" aria-live="polite" hidden={!share.progress}>{share.progress}</p>
          <p className={"form-message " + (share.messageKind ? "is-" + share.messageKind : "")} id="share-message" aria-live="polite" hidden={!share.message}>{share.message}</p>
          <div className="share-actions"><button className="secondary-button" id="share-discard" type="button" disabled={busy} onClick={() => { void share.discard(); }}>{share.hasContent ? "Descartar" : "Volver"}</button>
            {(visual || showDestination) && <button className="primary-button" id="share-send" type="button" disabled={!visual && (busy || !share.hasContent)} onClick={() => { void share.send("", true); }}>{share.sendBusy ? "Enviando…" : "Enviar"}</button>}
          </div>
        </section>
      </main>
    </div>
    <AppFooter />
  </>;
}
