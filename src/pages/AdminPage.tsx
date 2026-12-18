import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminApi } from "../api/admin";
import { sessionStore } from "../api/client";
import { roomsApi } from "../api/rooms";
import { AdminHealth } from "../components/admin/AdminHealth";
import { AdminLimits } from "../components/admin/AdminLimits";
import { AdminMetrics } from "../components/admin/AdminMetrics";
import { AdminActivity } from "../components/admin/AdminActivity";
import { AdminRooms } from "../components/admin/AdminRooms";
import { MaintenanceActions } from "../components/admin/MaintenanceActions";
import { AppFooter } from "../components/layout/AppFooter";
import { AppHeader, LogoutIcon } from "../components/layout/AppHeader";
import { BoltIcon, RefreshIcon } from "../components/transfers/icons";
import { ToastRegion } from "../components/ui/ToastRegion";
import { useNow } from "../hooks/useNow";
import { useToasts } from "../hooks/useToasts";
import { isVisualTestRuntime } from "../lib/runtime";
import type { Room } from "../schemas/room";

type ActionName = "cleanup" | "reconcile" | "delete-stats" | "reset";

export function AdminPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const visual = isVisualTestRuntime();
  const hasSession = visual || sessionStore.hasPersonal();
  const [busyRoom, setBusyRoom] = useState("");
  const busyRoomRef = useRef("");
  const [busyAction, setBusyAction] = useState<ActionName | "">("");
  const busyActionRef = useRef<ActionName | "">("");
  const [refreshing, setRefreshing] = useState(false);
  const refreshingRef = useRef(false);
  const { toasts, showToast } = useToasts(3800);
  const now = useNow();
  const { data: usageData, error: usageError, refetch: refetchUsage } = useQuery({ queryKey: ["admin-usage"], queryFn: adminApi.usage, enabled: hasSession && !visual, refetchInterval: 15_000, refetchOnWindowFocus: true });
  const { data: healthData, error: healthError, refetch: refetchHealth } = useQuery({ queryKey: ["admin-health"], queryFn: adminApi.health, enabled: hasSession && !visual, refetchInterval: 15_000, refetchOnWindowFocus: true });
  const { data: roomsData, error: roomsError, refetch: refetchRooms } = useQuery({ queryKey: ["admin-rooms"], queryFn: adminApi.rooms, enabled: hasSession && !visual, refetchInterval: 15_000, refetchOnWindowFocus: true });

  const goHome = useCallback(() => {
    sessionStore.clearPersonal();
    navigate("/", { replace: true });
  }, [navigate]);

  useEffect(() => {
    if (!visual && !sessionStore.hasPersonal()) goHome();
  }, [goHome, visual]);

  useEffect(() => {
    const expired = () => goHome();
    window.addEventListener("hopper:session-expired", expired);
    return () => window.removeEventListener("hopper:session-expired", expired);
  }, [goHome]);

  useEffect(() => {
    const error = usageError || healthError || roomsError;
    if (!error) return;
    showToast(error instanceof Error ? error.message : "No fue posible actualizar Administración.", "error");
  }, [healthError, roomsError, showToast, usageError]);

  const refreshAll = useCallback(async (includeHealth = true) => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);
    try {
      const tasks = [
        refetchUsage().then((result) => result.error),
        refetchRooms().then((result) => result.error)
      ];
      if (includeHealth) tasks.push(refetchHealth().then((result) => result.error));
      const errors = await Promise.all(tasks);
      const error = errors.find((value) => value);
      if (error) throw error;
    } catch (error) {
      if (error && typeof error === "object" && "status" in error && (error as { status?: number }).status === 401) { goHome(); return; }
      showToast(error instanceof Error ? error.message : "No fue posible actualizar Administración.", "error");
    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
    }
  }, [goHome, refetchHealth, refetchRooms, refetchUsage, showToast]);

  const openRoom = async (room: Room) => {
    if (busyRoomRef.current) return;
    busyRoomRef.current = room.id;
    setBusyRoom(room.id);
    try {
      await adminApi.openRoom(room.id);
      const code = sessionStore.getRoomCodes()[room.id]?.code || "";
      navigate(code ? `/room/${encodeURIComponent(code)}` : "/room");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "No fue posible abrir la sala.", "error");
    } finally {
      busyRoomRef.current = "";
      setBusyRoom("");
    }
  };

  const closeRoom = async (room: Room) => {
    if (busyRoomRef.current) return;
    busyRoomRef.current = room.id;
    setBusyRoom(room.id);
    try {
      await roomsApi.close(room.id);
      showToast("Sala cerrada.", "success");
      await refreshAll(false);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "No fue posible cerrar la sala.", "error");
    } finally {
      busyRoomRef.current = "";
      setBusyRoom("");
    }
  };

  const runAction = async (action: ActionName, currentPin = "") => {
    if (busyActionRef.current) return;
    busyActionRef.current = action;
    setBusyAction(action);
    try {
      if (action === "cleanup") {
        const result = await adminApi.cleanup();
        showToast(`Limpieza completada: ${result.items?.deleted || 0} elementos eliminados.`, "success");
        await refreshAll();
      } else if (action === "reconcile") {
        const result = await adminApi.reconcile();
        showToast(`Reconciliación: ${result.orphanDeleted || 0} versiones huérfanas eliminadas.`, "success");
        await refreshAll();
      } else if (action === "delete-stats") {
        await adminApi.deleteStatistics(currentPin);
        showToast("Estadísticas borradas.", "success");
        await refreshAll(false);
      } else {
        await adminApi.resetSystem(currentPin);
        sessionStore.clearPersonal();
        sessionStore.clearRoom();
        showToast("Sistema reiniciado. Volviendo al inicio…", "success");
        window.setTimeout(goHome, 450);
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : "No fue posible ejecutar el mantenimiento.", "error");
    } finally {
      busyActionRef.current = "";
      setBusyAction("");
    }
  };

  const changePin = async (currentPin: string, pin: string, confirmation: string) => {
    await adminApi.changePin(currentPin, pin, confirmation);
    sessionStore.clearPersonal();
    window.setTimeout(goHome, 450);
    return true;
  };

  return <>
    <div className="document-shell document-shell-white">
      <AppHeader variant="admin" />
      <main className="admin-main hopper-admin">
        <header className="admin-heading">
          <div><h1>Administración</h1><p>Salud del servicio, almacenamiento y salas públicas.</p></div>
          <div className="page-actions">
            <button className="secondary-button" type="button" id="admin-refresh-button" onClick={() => { void refreshAll(); }} disabled={refreshing}><RefreshIcon />{refreshing ? "Actualizando…" : "Actualizar panel"}</button>
            <button className="secondary-button" id="admin-logout-button" type="button" onClick={goHome}><LogoutIcon />Cerrar sesión</button>
          </div>
        </header>
        <AdminMetrics usage={usageData} />
        <AdminActivity usage={usageData} />
        <div className="admin-columns">
          <AdminHealth health={healthData?.health} />
          <AdminLimits usage={usageData} onSave={async (limits) => {
            await adminApi.updateRoomLimits(limits);
            await Promise.all([refetchUsage(), queryClient.invalidateQueries({ queryKey: ["room-capacity"] })]);
            showToast("Límites guardados.", "success");
          }} />
          <AdminRooms rooms={roomsData?.rooms ?? []} maximum={usageData?.rooms.maximum ?? null} now={now} busyRoom={busyRoom} onOpen={(room) => { void openRoom(room); }} onClose={(room) => { void closeRoom(room); }} />
          <MaintenanceActions busyAction={busyAction} onAction={(action, currentPin) => { void runAction(action, currentPin); }} onChangePin={changePin} />
          <section className="admin-panel super-entry"><div><h2><BoltIcon />Supercarga</h2><p>Hasta 10 GB para transferencias temporales.</p></div><button type="button" className="secondary-button" onClick={() => navigate("/admin/super")}>Abrir</button></section>
        </div>
      </main>
      <ToastRegion toasts={toasts} />
    </div>
    <AppFooter />
  </>;
}
