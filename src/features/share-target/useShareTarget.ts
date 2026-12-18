import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { authApi } from "../../api/auth";
import { sessionStore } from "../../api/client";
import { itemsApi, roomItemsApi } from "../../api/items";
import { roomsApi } from "../../api/rooms";
import { appConfig } from "../../lib/config";
import { PERSONAL_TTL_OPTIONS, ROOM_TTL_MINUTES } from "../../lib/retention";
import { formatBytes } from "../../lib/format";
import { roomPath } from "../../lib/navigation";
import { beginTransfer } from "../../lib/transfer-activity";
import { isCompleteRoomCode, normalizeRoomCode } from "../../lib/room-code";
import { clearSharedPayload, readSharedPayload, receiveSharedPayload, sharedText, writeSharedPayload, type PendingShareDelivery, type SharedPayload, type ShareDestination } from "../../lib/share-target-storage";
import type { TransferApi } from "../transfers/types";

const PERSONAL_TTLS = [...PERSONAL_TTL_OPTIONS];

type MessageKind = "" | "success" | "error";
type DestinationOption = { value: ShareDestination; label: string };
type ActiveDelivery = { destination: ShareDestination; roomId: string; roomCode: string; textId: string; fileIds: Map<number, string>; preparedIds: Map<number, string> };

type ShareTransferApi = Pick<TransferApi, "listItems" | "createText" | "initializeUpload" | "uploadToSignedUrl" | "completeUpload" | "cancelUpload"> & {
  maxFileBytes?: number;
};

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function roomLabel() {
  const session = sessionStore.getRoom();
  if (!session?.roomId) return "Sala activa";
  return sessionStore.getRoomCodes()[session.roomId]?.code || "Sala activa";
}

function restoreIds(ids?: Record<string, string>) {
  const fileIds = new Map<number, string>();
  for (const [index, id] of Object.entries(ids || {})) {
    const numericIndex = Number(index);
    if (Number.isInteger(numericIndex) && numericIndex >= 0 && id) fileIds.set(numericIndex, String(id));
  }
  return fileIds;
}

function restoreDelivery(payload: SharedPayload | null): ActiveDelivery | null {
  const saved = payload?.delivery;
  if (!saved) return null;
  return { destination: saved.destination, roomId: saved.roomId || "", roomCode: saved.roomCode || "", textId: String(saved.textId || ""), fileIds: restoreIds(saved.fileIds), preparedIds: restoreIds(saved.preparedIds) };
}

function serializedDelivery(delivery: ActiveDelivery): PendingShareDelivery {
  return {
    destination: delivery.destination,
    ...(delivery.roomId ? { roomId: delivery.roomId, roomCode: delivery.roomCode } : {}),
    textId: delivery.textId,
    fileIds: Object.fromEntries(delivery.fileIds),
    preparedIds: Object.fromEntries(delivery.preparedIds)
  };
}

async function confirmWithRetry(api: ShareTransferApi, id: string, ttlMinutes: number) {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      return await api.completeUpload(id, ttlMinutes);
    } catch (error) {
      lastError = error;
      const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code || "") : "";
      if (!["upload-not-found", "upload-size-mismatch", "storage-error", "network-error"].includes(code) || attempt === 3) throw error;
      await new Promise((resolve) => window.setTimeout(resolve, 700 * (attempt + 1)));
    }
  }
  throw lastError;
}

async function putWithRetry(api: ShareTransferApi, file: File, uploadUrl: string, onProgress: (progress: number) => void, mimeType: string) {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await api.uploadToSignedUrl(file, uploadUrl, onProgress, mimeType);
      return;
    } catch (error) {
      lastError = error;
      const status = error && typeof error === "object" && "status" in error ? Number((error as { status?: unknown }).status || 0) : 0;
      const retryable = status === 0 || status === 408 || status === 425 || status === 429 || status >= 500;
      if (!retryable || attempt === 1) throw error;
      await new Promise((resolve) => window.setTimeout(resolve, 900));
    }
  }
  throw lastError;
}

async function runWithConcurrency<T>(values: T[], limit: number, worker: (value: T) => Promise<void>) {
  let index = 0;
  const errors: unknown[] = [];
  const runners = Array.from({ length: Math.min(Math.max(1, Number(limit) || 1), values.length) }, async () => {
    while (index < values.length) {
      const current = index;
      index += 1;
      const value = values[current];
      if (value === undefined) continue;
      try {
        await worker(value);
      } catch (error) {
        errors[current] = error;
      }
    }
  });
  await Promise.all(runners);
  const failure = errors.find(Boolean);
  if (failure) throw failure;
}

async function verifyDelivered(api: ShareTransferApi, ids: string[]) {
  const expected = new Set(ids.filter(Boolean));
  if (expected.size === 0) throw new Error("Hopper no devolvió elementos para verificar.");
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const result = await api.listItems();
      const visible = new Set(result.items.map((item) => item.id));
      if ([...expected].every((id) => visible.has(id))) return;
      lastError = new Error("El contenido todavía no aparece en el destino.");
    } catch (error) {
      lastError = error;
    }
    if (attempt < 4) await new Promise((resolve) => window.setTimeout(resolve, 350 * (attempt + 1)));
  }

  throw lastError instanceof Error ? lastError : new Error("No fue posible comprobar el contenido enviado.");
}

export function useShareTarget(enabled = true) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const shareId = params.get("id") || undefined;
  const shareError = params.get("shareError");
  const mounted = useRef(false);
  const [receivingFiles, setReceivingFiles] = useState(false);
  const [payload, setPayload] = useState<SharedPayload | null>(null);
  const payloadRef = useRef<SharedPayload | null>(null);
  const pendingDeliveryRef = useRef<ActiveDelivery | null>(null);
  const lastRoomActivity = useRef(0);
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [sessions, setSessions] = useState(() => ({ hasPersonal: sessionStore.hasPersonal(), hasRoom: sessionStore.hasRoom(), roomLabel: roomLabel() }));
  const [destination, setDestination] = useState<ShareDestination | "">("");
  const [ttlMinutes, setTtlMinutes] = useState(appConfig.defaultTtlMinutes || 5);
  const [pin, setPin] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [pinMessage, setPinMessage] = useState("");
  const [pinKind, setPinKind] = useState<MessageKind>("");
  const [roomMessage, setRoomMessage] = useState("");
  const [roomKind, setRoomKind] = useState<MessageKind>("");
  const [message, setMessage] = useState("");
  const [messageKind, setMessageKind] = useState<MessageKind>("");
  const [progress, setProgress] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const authBusyRef = useRef(false);
  const [sendBusy, setSendBusy] = useState(false);
  const sendBusyRef = useRef(false);
  const [directSending, setDirectSending] = useState(false);
  const autoPinRef = useRef("");

  const destinations = useMemo<DestinationOption[]>(() => {
    const values: DestinationOption[] = [];
    if (sessions.hasPersonal) values.push({ value: "personal", label: "Mi espacio" });
    if (sessions.hasRoom) values.push({ value: "room", label: sessions.roomLabel });
    return values;
  }, [sessions]);

  const refreshDestinations = useCallback((preferred: ShareDestination | "" = "") => {
    const hasPersonal = sessionStore.hasPersonal();
    const hasRoom = sessionStore.hasRoom();
    setSessions({ hasPersonal, hasRoom, roomLabel: roomLabel() });
    const available: ShareDestination[] = [];
    if (hasPersonal) available.push("personal");
    if (hasRoom) available.push("room");
    setDestination((current) => {
      if (preferred && available.includes(preferred)) return preferred;
      if (current && available.includes(current)) return current;
      return available[0] || "";
    });
  }, []);

  useEffect(() => {
    if (!enabled) return;
    mounted.current = true;
    let alive = true;
    void (async () => {
      const stored = shareError ? null : await readSharedPayload(shareId).catch(() => null);
      if (!alive) return;
      payloadRef.current = stored;
      pendingDeliveryRef.current = restoreDelivery(stored);
      setPayload(stored);
      const delivery = pendingDeliveryRef.current;
      if (delivery?.roomCode) setRoomCode(delivery.roomCode);
      refreshDestinations(delivery?.destination || "");
      if (stored && (sharedText(stored) || stored.files.length)) {
        setMessage("");
        setMessageKind("");
      } else {
        setMessage(shareError === "empty" ? "Android abrió Hopper sin adjuntar el archivo. Puedes elegirlo aquí y continuar con el mismo destino."
          : shareError ? "No fue posible recibir el archivo compartido. Puedes elegirlo aquí."
          : "No hay contenido compartido pendiente.");
        setMessageKind("error");
      }
    })();

    const sessionsChanged = () => refreshDestinations();
    window.addEventListener("hopper:session-expired", sessionsChanged);
    window.addEventListener("hopper:room-session-expired", sessionsChanged);
    return () => {
      alive = false;
      mounted.current = false;
      window.removeEventListener("hopper:session-expired", sessionsChanged);
      window.removeEventListener("hopper:room-session-expired", sessionsChanged);
    };
  }, [enabled, refreshDestinations, shareError, shareId]);

  useEffect(() => {
    if (destination === "room") setTtlMinutes(ROOM_TTL_MINUTES);
    else if (!PERSONAL_TTLS.includes(ttlMinutes)) setTtlMinutes(appConfig.defaultTtlMinutes || 5);
  }, [destination, ttlMinutes]);

  const persistDelivery = useCallback(() => {
    const task = persistQueueRef.current.catch(() => undefined).then(async () => {
      const currentPayload = payloadRef.current;
      const delivery = pendingDeliveryRef.current;
      if (!currentPayload || !delivery) return;
      const nextPayload = { ...currentPayload, delivery: serializedDelivery(delivery) };
      payloadRef.current = nextPayload;
      setPayload(nextPayload);
      await writeSharedPayload(nextPayload);
    });
    persistQueueRef.current = task;
    return task;
  }, []);

  const apiFor = useCallback((target: ShareDestination): ShareTransferApi => target === "room"
    ? roomItemsApi
    : { ...itemsApi, maxFileBytes: appConfig.maxFileBytes }, []);

  const targetPath = useCallback((target: ShareDestination) => {
    if (target === "personal") return "/space";
    const session = sessionStore.getRoom();
    const code = session?.roomId ? sessionStore.getRoomCodes()[session.roomId]?.code || "" : "";
    return code ? roomPath(code) : "/room";
  }, []);

  const uploadFile = useCallback(async (api: ShareTransferApi, file: File, ttl: number, index: number, total: number, delivery: ActiveDelivery) => {
    if (api.maxFileBytes && file.size > api.maxFileBytes) throw new Error(`${file.name || "El archivo"} supera el límite de ${formatBytes(api.maxFileBytes)}.`);
    const prepared = delivery.preparedIds.get(index);
    if (prepared) {
      try {
        return (await confirmWithRetry(api, prepared, ttl)).item.id;
      } catch (error) {
        const code = error && typeof error === "object" && "code" in error ? error.code : "";
        if (code !== "upload-expired" && code !== "item-not-found") throw error;
        delivery.preparedIds.delete(index);
      }
    }
    let uploadId = "";
    let uploaded = false;
    try {
      setProgress(`${index + 1}/${total} · Preparando ${file.name || "archivo"}`);
      const initialized = await api.initializeUpload(file, ttl);
      uploadId = initialized.upload.id;
      const uploadUrl = initialized.upload.uploadUrl;
      if (!uploadId || !uploadUrl) throw new Error("Hopper no devolvió una URL de subida válida.");
      await putWithRetry(api, file, uploadUrl, (value) => {
        setProgress(`${index + 1}/${total} · ${value}% · ${file.name || "archivo"}`);
        const now = Date.now();
        if (delivery.destination === "room" && now - lastRoomActivity.current >= 30_000) {
          lastRoomActivity.current = now;
          void roomsApi.activity().catch(() => undefined);
        }
      }, initialized.upload.mimeType || file.type || "application/octet-stream");
      uploaded = true;
      delivery.preparedIds.set(index, uploadId);
      await persistDelivery();
      setProgress(`${index + 1}/${total} · 100% · Confirmando`);
      const confirmed = await confirmWithRetry(api, uploadId, ttl);
      if (!confirmed.item.id || confirmed.item.id !== uploadId) throw new Error("Hopper no confirmó correctamente el archivo compartido.");
      return confirmed.item.id;
    } catch (error) {
      if (uploadId && uploaded) {
        // La confirmación pudo completarse aunque se perdiera la respuesta en la red.
        try {
          const items = await api.listItems();
          if (items.items.some((item) => item.id === uploadId)) return uploadId;
        } catch {
          // Una lectura fallida tampoco autoriza a borrar un archivo ya subido.
        }
      } else if (uploadId) {
        void api.cancelUpload(uploadId, true).catch(() => undefined);
      }
      throw error;
    }
  }, [persistDelivery]);

  const canUseDestination = useCallback((target: ShareDestination) => target === "room" ? sessionStore.hasRoom() : sessionStore.hasPersonal(), []);

  const send = useCallback(async (override: ShareDestination | "" = "", explicitDestination = false) => {
    const currentPayload = payloadRef.current;
    if (!currentPayload || sendBusyRef.current) return false;
    const text = sharedText(currentPayload);
    const hasContent = Boolean(text || currentPayload.files.length > 0);
    if (!hasContent) return false;
    const target = override || destination;
    if (!target || !canUseDestination(target)) {
      refreshDestinations();
      setMessage("Primero inicia sesión en el destino.");
      setMessageKind("error");
      return false;
    }

    const currentRoomId = target === "room" ? sessionStore.getRoom()?.roomId : undefined;
    const currentRoomCode = currentRoomId ? sessionStore.getRoomCodes()[currentRoomId]?.code : undefined;
    const pending = pendingDeliveryRef.current;
    const changedDestination = pending && (pending.destination !== target || pending.roomId && pending.roomId !== currentRoomId);
    if (changedDestination) {
      if (!explicitDestination) {
        setMessage("El envío quedó asociado a otro destino. Entra con su código o elige otra sala para volver a enviar los archivos originales.");
        setMessageKind("error");
        return false;
      }
      pendingDeliveryRef.current = null;
    }

    const api = apiFor(target);
    const ttl = target === "room" ? ROOM_TTL_MINUTES : PERSONAL_TTLS.includes(ttlMinutes) ? ttlMinutes : appConfig.defaultTtlMinutes || 5;
    const files = currentPayload.files;
    sendBusyRef.current = true;
    const releaseTransfer = beginTransfer();
    setSendBusy(true);
    setMessage("Enviando…");
    setMessageKind("");
    let completed = false;

    try {
      if (!pendingDeliveryRef.current) pendingDeliveryRef.current = { destination: target, roomId: "", roomCode: "", textId: "", fileIds: new Map(), preparedIds: new Map() };
      const delivery = pendingDeliveryRef.current;
      delivery.roomId = currentRoomId || "";
      delivery.roomCode = currentRoomCode || "";
      await persistDelivery();

      if (text && !delivery.textId) {
        const created = await api.createText(text, ttl);
        if (!created.item.id) throw new Error("Hopper no confirmó correctamente el texto compartido.");
        delivery.textId = created.item.id;
        await persistDelivery();
      }

      const pendingFiles = files.map((file, index) => ({ file, index })).filter(({ index }) => !delivery.fileIds.has(index));
      await runWithConcurrency(pendingFiles, appConfig.uploadConcurrency, async ({ file, index }) => {
        const id = await uploadFile(api, file, ttl, index, files.length, delivery);
        delivery.fileIds.set(index, id);
        delivery.preparedIds.delete(index);
        await persistDelivery();
      });

      if (delivery.fileIds.size !== files.length) throw new Error("No todos los archivos compartidos quedaron confirmados.");
      const ids = [...(delivery.textId ? [delivery.textId] : []), ...delivery.fileIds.values()];
      setProgress("Comprobando el destino…");
      await verifyDelivered(api, ids);
      await clearSharedPayload(currentPayload);
      completed = true;
      pendingDeliveryRef.current = null;
      payloadRef.current = null;
      setPayload(null);
      setProgress("");
      setMessage("Contenido enviado y confirmado.");
      setMessageKind("success");
      if (mounted.current) navigate(targetPath(target), { replace: true });
      return true;
    } catch (error) {
      await persistDelivery().catch(() => undefined);
      setMessage(errorMessage(error, "No fue posible enviar el contenido compartido."));
      setMessageKind("error");
      return false;
    } finally {
      releaseTransfer();
      if (!completed) {
        sendBusyRef.current = false;
        setSendBusy(false);
        refreshDestinations(pendingDeliveryRef.current?.destination || target);
      }
    }
  }, [apiFor, canUseDestination, destination, navigate, persistDelivery, refreshDestinations, targetPath, ttlMinutes, uploadFile]);

  const submitPin = useCallback(async (overridePin = "") => {
    if (authBusyRef.current || sendBusyRef.current) return;
    const candidate = (overridePin || pin).replace(/\D/g, "").slice(0, 4);
    if (candidate.length !== 4) return;
    const currentPayload = payloadRef.current;
    const hasPendingContent = Boolean(currentPayload && (sharedText(currentPayload) || currentPayload.files.length > 0));
    if (!hasPendingContent) {
      setMessage("No hay contenido compartido pendiente.");
      setMessageKind("error");
      return;
    }
    authBusyRef.current = true;
    const releaseTransfer = beginTransfer();
    setAuthBusy(true);
    setPinMessage("");
    setPinKind("");
    try {
      const result = await authApi.login(candidate);
      if (result.status === "authorized") {
        setPin("");
        refreshDestinations("personal");
        setDirectSending(true);
        try {
          await send("personal", true);
        } finally {
          setDirectSending(false);
        }
        return;
      }
      if (result.status === "locked") {
        setPinMessage("Hopper está bloqueado. Usa Recuperar acceso desde la página principal.");
        setPinKind("error");
        return;
      }
      const attempts = Number(result.remainingAttempts);
      setPinMessage(Number.isFinite(attempts) ? `PIN incorrecto. Quedan ${attempts} intento${attempts === 1 ? "" : "s"}.` : "PIN incorrecto.");
      setPinKind("error");
      setPin("");
    } catch (error) {
      setPinMessage(errorMessage(error, "No fue posible validar el PIN."));
      setPinKind("error");
    } finally {
      releaseTransfer();
      authBusyRef.current = false;
      setAuthBusy(false);
    }
  }, [pin, refreshDestinations, send]);

  const submitRoom = useCallback(async () => {
    if (authBusyRef.current || sendBusyRef.current || !payloadRef.current) return;
    const normalized = normalizeRoomCode(roomCode);
    setRoomCode(normalized);
    if (!isCompleteRoomCode(normalized)) {
      setRoomMessage("Código no válido.");
      setRoomKind("error");
      return;
    }
    authBusyRef.current = true;
    const releaseTransfer = beginTransfer();
    setAuthBusy(true);
    setRoomMessage("");
    setRoomKind("");
    try {
      await roomsApi.join(normalized);
      refreshDestinations("room");
      setDirectSending(true);
      try {
        await send("room", true);
      } finally {
        setDirectSending(false);
      }
    } catch (error) {
      setRoomMessage(errorMessage(error, "No fue posible entrar a la sala."));
      setRoomKind("error");
    } finally {
      releaseTransfer();
      authBusyRef.current = false;
      setAuthBusy(false);
    }
  }, [refreshDestinations, roomCode, send]);

  const createRoomAndSend = useCallback(async () => {
    if (authBusyRef.current || sendBusyRef.current || !payloadRef.current) return;
    authBusyRef.current = true;
    const releaseTransfer = beginTransfer();
    setAuthBusy(true);
    setRoomMessage("");
    setRoomKind("");
    try {
      const result = await roomsApi.create();
      const code = normalizeRoomCode(result.code || "");
      if (code) setRoomCode(code);
      refreshDestinations("room");
      setDirectSending(true);
      try {
        await send("room", true);
      } finally {
        setDirectSending(false);
      }
    } catch (error) {
      setRoomMessage(errorMessage(error, "No fue posible crear la sala."));
      setRoomKind("error");
    } finally {
      releaseTransfer();
      authBusyRef.current = false;
      setAuthBusy(false);
    }
  }, [refreshDestinations, send]);

  const discard = useCallback(async () => {
    const currentPayload = payloadRef.current;
    if (currentPayload) await clearSharedPayload(currentPayload).catch(() => undefined);
    payloadRef.current = null;
    pendingDeliveryRef.current = null;
    setPayload(null);
    navigate("/", { replace: true });
  }, [navigate]);

  const attachFiles = async (files: File[]) => {
    if (!files.length || sendBusyRef.current || authBusyRef.current) return;
    const current = payloadRef.current;
    setReceivingFiles(true);
    try {
      if (current) {
        const next = { ...current, files: [...current.files, ...files] };
        await writeSharedPayload(next);
        payloadRef.current = next;
        setPayload(next);
      } else {
        const next = await receiveSharedPayload({ title: "", text: "", url: "", files });
        navigate("/share?received=1&id=" + next.id, { replace: true });
      }
      setMessage("");
      setMessageKind("");
    } catch (error) {
      setMessage(errorMessage(error, "No fue posible adjuntar los archivos."));
      setMessageKind("error");
    } finally {
      setReceivingFiles(false);
    }
  };

  const summary = useMemo(() => {
    if (!payload) return [] as string[];
    const values: string[] = [];
    const text = sharedText(payload);
    if (text) values.push(`Texto · ${text.length.toLocaleString("es-CO")} caracteres`);
    for (const file of payload.files) values.push(`${file.name || "Archivo compartido"} · ${formatBytes(file.size)}`);
    return values;
  }, [payload]);

  const ttlOptions = destination === "room" ? [ROOM_TTL_MINUTES] : PERSONAL_TTLS;
  const hasDestination = destinations.length > 0;
  const hasContent = summary.length > 0;

  useEffect(() => {
    if (!enabled || !hasContent || pin.length !== 4 || authBusy || sendBusy || autoPinRef.current === pin) return;
    autoPinRef.current = pin;
    void submitPin(pin);
  }, [authBusy, enabled, hasContent, pin, sendBusy, submitPin]);

  return {
    payload,
    summary,
    destinations,
    destination,
    setDestination,
    ttlMinutes,
    setTtlMinutes,
    ttlOptions,
    pin,
    setPin: (value: string) => {
      const normalized = value.replace(/\D/g, "").slice(0, 4);
      if (normalized !== autoPinRef.current) autoPinRef.current = "";
      setPin(normalized);
      setPinMessage("");
      setPinKind("");
      if (enabled && hasContent && normalized.length === 4 && !authBusyRef.current && !sendBusyRef.current) {
        autoPinRef.current = normalized;
        void submitPin(normalized);
      }
    },
    roomCode,
    setRoomCode: (value: string) => {
      setRoomCode(normalizeRoomCode(value));
      setRoomMessage("");
      setRoomKind("");
    },
    pinMessage,
    pinKind,
    roomMessage,
    roomKind,
    message,
    messageKind,
    progress,
    authBusy,
    sendBusy,
    receivingFiles,
    attachFiles,
    directSending,
    hasPersonal: sessions.hasPersonal,
    hasRoom: sessions.hasRoom,
    hasDestination,
    hasContent,
    submitPin,
    submitRoom,
    createRoomAndSend,
    send,
    discard
  };
}
