import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi } from "../api/auth";
import { sessionStore } from "../api/client";
import { roomsApi } from "../api/rooms";
import { PinForm } from "../components/auth/PinForm";
import { AppFooter } from "../components/layout/AppFooter";
import { LegalLinks } from "../components/layout/LegalLinks";
import { RoomAccess } from "../components/rooms/RoomAccess";
import { RoomCreatedDialog } from "../components/rooms/RoomCreatedDialog";
import { LockIcon } from "../components/transfers/icons";
import { usePwa } from "../hooks/usePwa";
import { roomPath } from "../lib/navigation";
import { isCompleteRoomCode } from "../lib/room-code";
import { isVisualTestRuntime } from "../lib/runtime";

type MessageKind = "" | "success" | "error";

function messageFor(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function HomePage() {
  const navigate = useNavigate();
  const visual = isVisualTestRuntime();
  const [pin, setPin] = useState("");
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const pinSubmittingRef = useRef(false);
  const [pinMessage, setPinMessage] = useState("");
  const [pinKind, setPinKind] = useState<MessageKind>("");
  const [locked, setLocked] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState("");
  const [recoveryKind, setRecoveryKind] = useState<MessageKind>("");
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const recoveryLoadingRef = useRef(false);
  const [roomCode, setRoomCode] = useState("");
  const [roomMessage, setRoomMessage] = useState("");
  const [roomKind, setRoomKind] = useState<MessageKind>("");
  const [roomSubmitting, setRoomSubmitting] = useState(false);
  const roomSubmittingRef = useRef(false);
  const [createdRoomCode, setCreatedRoomCode] = useState("");
  const pwa = usePwa();
  const configured = sessionStore.hasConfiguredWorker();

  const security = useQuery({ queryKey: ["security-status"], queryFn: authApi.securityStatus, enabled: !visual && configured, retry: 1 });
  const capacity = useQuery({ queryKey: ["room-capacity"], queryFn: roomsApi.capacity, enabled: !visual && configured, refetchInterval: 10_000, refetchOnWindowFocus: true, retry: 1 });

  useEffect(() => {
    if (visual) return;
    if (!configured) {
      setPinMessage("Hopper todavía no está conectado al Worker.");
      setPinKind("error");
      return;
    }
    if (security.data) {
      setLocked(Boolean(security.data.locked));
      if (security.data.locked) {
        setPinMessage("El acceso está bloqueado.");
        setPinKind("error");
      }
    }
    if (security.error) {
      setPinMessage(messageFor(security.error, "No fue posible conectar con Hopper."));
      setPinKind("error");
    }
  }, [configured, security.data, security.error, visual]);

  const submitPin = async (pinValue = pin) => {
    if (pinSubmittingRef.current) return;
    if (pinValue.length !== 4) {
      setPinMessage("Escribe los cuatro dígitos del PIN.");
      setPinKind("error");
      return;
    }
    pinSubmittingRef.current = true;
    setPinSubmitting(true);
    setPinMessage("");
    setPinKind("");
    try {
      const result = await authApi.login(pinValue);
      if (result.status === "authorized") {
        setPin("");
        navigate("/space", { replace: true });
        return;
      }
      if (result.status === "locked") {
        setLocked(true);
        setPinMessage("El acceso está bloqueado.");
        setPinKind("error");
        return;
      }
      const attempts = Number(result.remainingAttempts);
      setPinMessage(Number.isFinite(attempts) ? `PIN incorrecto. Quedan ${attempts} intento${attempts === 1 ? "" : "s"}.` : "PIN incorrecto.");
      setPinKind("error");
      setPin("");
    } catch (error) {
      setPinMessage(messageFor(error, "No fue posible validar el PIN."));
      setPinKind("error");
    } finally {
      pinSubmittingRef.current = false;
      setPinSubmitting(false);
    }
  };

  const requestRecovery = async () => {
    if (recoveryLoadingRef.current) return;
    recoveryLoadingRef.current = true;
    setRecoveryLoading(true);
    setRecoveryMessage("Enviando…");
    setRecoveryKind("");
    try {
      await authApi.requestRecovery();
      setRecoveryMessage("Enlace enviado.");
      setRecoveryKind("success");
    } catch (error) {
      setRecoveryMessage(messageFor(error, "No fue posible enviar el enlace."));
      setRecoveryKind("error");
    } finally {
      recoveryLoadingRef.current = false;
      setRecoveryLoading(false);
    }
  };

  const createRoom = async () => {
    if (roomSubmittingRef.current || (capacity.data?.available ?? 0) <= 0) return;
    roomSubmittingRef.current = true;
    setRoomSubmitting(true);
    try {
      const result = await roomsApi.create();
      setCreatedRoomCode(result.code || "");
      await capacity.refetch();
    } catch (error) {
      setRoomMessage(messageFor(error, "No fue posible crear la sala."));
      setRoomKind("error");
      await capacity.refetch();
    } finally {
      roomSubmittingRef.current = false;
      setRoomSubmitting(false);
    }
  };

  const joinRoom = async () => {
    if (roomSubmittingRef.current) return;
    if (!isCompleteRoomCode(roomCode)) {
      setRoomMessage("Código no válido.");
      setRoomKind("error");
      return;
    }
    roomSubmittingRef.current = true;
    setRoomSubmitting(true);
    setRoomMessage("");
    setRoomKind("");
    try {
      await roomsApi.join(roomCode);
      navigate(roomPath(roomCode));
    } catch (error) {
      setRoomMessage(messageFor(error, "No fue posible entrar a la sala."));
      setRoomKind("error");
    } finally {
      roomSubmittingRef.current = false;
      setRoomSubmitting(false);
    }
  };

  const enterCreatedRoom = () => {
    if (createdRoomCode) navigate(roomPath(createdRoomCode));
  };

  return <>
    <div className="app-shell hopper-home">
      <main className="app-main" id="app-main">
        <section className="auth-screen screen" id="auth-screen" aria-labelledby="auth-title">
          <div className="home-layout">
            <div className="home-intro">
              <img className="home-mark" src="/assets/favicon.svg" alt="" width="88" height="88" />
              <h1 id="auth-title">Pasa cosas. Rápido.</h1>
              <p className="auth-copy">Un espacio temporal para mover texto y archivos entre dispositivos.</p>
              <LegalLinks includeGuide />
              {(pwa.installVisible || pwa.updateVisible) && <div className="home-app-actions">
                {pwa.installVisible && <button className="secondary-button" id="install-button" type="button" onClick={() => { void pwa.install(); }}>Instalar Hopper</button>}
                {pwa.updateVisible && <button className="secondary-button" id="update-button" type="button" onClick={pwa.update}>Actualizar Hopper</button>}
              </div>}
            </div>
            <div className="home-access">
              <RoomAccess available={capacity.data?.available ?? null} maximum={capacity.data?.maximum ?? null} code={roomCode} submitting={roomSubmitting} message={roomMessage || (capacity.isError ? "No se pudo consultar la disponibilidad de las salas." : "")} messageKind={roomMessage ? roomKind : capacity.isError ? "error" : ""} onCodeChange={(value) => { setRoomCode(value); setRoomMessage(""); setRoomKind(""); }} onCreate={() => { void createRoom(); }} onJoin={() => { void joinRoom(); }} />
              <section className="home-access-card private-access" aria-labelledby="private-title"><h2 id="private-title"><LockIcon />Acceso privado</h2>
                {sessionStore.hasPersonal() && !locked ? <Link className="secondary-button private-continue" to="/space">Abrir Transferencias</Link> :
                  <PinForm pin={pin} loading={pinSubmitting} locked={locked} disabled={!configured && !visual} message={pinMessage} messageKind={pinKind} recoveryMessage={recoveryMessage} recoveryKind={recoveryKind} recoveryLoading={recoveryLoading} onPinChange={(value) => { setPin(value); setPinMessage(""); setPinKind(""); }} onSubmit={(value) => { void submitPin(value); }} onRecovery={() => { void requestRecovery(); }} />}
              </section>
            </div>
          </div>
        </section>
      </main>
      <RoomCreatedDialog code={createdRoomCode} onClose={() => setCreatedRoomCode("")} onEnter={enterCreatedRoom} />
    </div>
    <AppFooter />
  </>;
}
