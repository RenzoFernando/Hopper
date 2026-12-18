import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { TransferWorkspaceOptions } from "../../features/transfers/types";
import { useTransferWorkspace } from "../../features/transfers/useTransferWorkspace";
import { useNow } from "../../hooks/useNow";
import { useToasts, type ToastController } from "../../hooks/useToasts";
import type { HopperItem } from "../../schemas/item";
import type { Room } from "../../schemas/room";
import { ToastRegion } from "../ui/ToastRegion";
import { Composer } from "./Composer";
import { ItemList } from "./ItemList";
import { MarkdownPreview } from "./MarkdownPreview";
import { DownloadIcon, FolderIcon, RefreshIcon } from "./icons";

type SyncVariant = "" | "busy" | "offline" | "ok";
type Props = TransferWorkspaceOptions & { heading?: ReactNode; roomMode?: boolean; roomLimits?: Pick<Room, "maxBytes" | "maxItems"> | null; showRoomSync?: boolean; toastController?: ToastController };

export function TransferWorkspace(props: Props) {
  const localToasts = useToasts();
  const { toasts, showToast, startToast, updateToast } = props.toastController ?? localToasts;
  const [sync, setSync] = useState<{ label: string; variant: SyncVariant }>({ label: "Sincronizado", variant: "" });
  const internalSync = useCallback((label: string, variant: SyncVariant) => {
    setSync((current) => current.label === label && current.variant === variant
      ? current
      : { label, variant });
  }, []);
  const syncCallback = props.onSyncChange ?? internalSync;
  const downloadNotice = useMemo(() => ({ startToast, updateToast }), [startToast, updateToast]);
  const workspace = useTransferWorkspace({ ...props, onSyncChange: syncCallback }, showToast, downloadNotice);
  const { addFiles } = workspace;
  const now = useNow();
  const previewRef = useRef<HTMLDialogElement>(null);
  const deleteRef = useRef<HTMLDialogElement>(null);
  const directoryRef = useRef<HTMLDialogElement>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [composeMode, setComposeMode] = useState<"text" | "files">("text");
  const [bulkDeleteTargets, setBulkDeleteTargets] = useState<HopperItem[]>([]);

  const addPastedFiles = useCallback((files: File[]) => {
    const count = addFiles(files);
    if (!count) return;
    setComposeMode("files");
    showToast(count === 1 ? "Archivo pegado." : `${count} archivos pegados.`, "success");
  }, [addFiles, showToast]);

  useEffect(() => {
    if (workspace.preview && !previewRef.current?.open) previewRef.current?.showModal();
    if (!workspace.preview && previewRef.current?.open) previewRef.current.close();
  }, [workspace.preview]);

  useEffect(() => {
    const hasDeleteTarget = Boolean(workspace.deleteTarget) || bulkDeleteTargets.length > 0;
    if (hasDeleteTarget && !deleteRef.current?.open) deleteRef.current?.showModal();
    if (!hasDeleteTarget && deleteRef.current?.open) deleteRef.current.close();
  }, [bulkDeleteTargets, workspace.deleteTarget]);

  useEffect(() => {
    if (workspace.downloadDirectoryItems !== null && !directoryRef.current?.open) directoryRef.current?.showModal();
    if (workspace.downloadDirectoryItems === null && directoryRef.current?.open) directoryRef.current.close();
  }, [workspace.downloadDirectoryItems]);

  useEffect(() => {
    const available = new Set(workspace.items.map((item) => item.id));
    setSelectedItemIds((current) => {
      const next = current.filter((id) => available.has(id));
      return next.length === current.length && next.every((id, index) => id === current[index]) ? current : next;
    });
  }, [workspace.items]);

  useEffect(() => {
    if (!props.enabled || workspace.sending) return;
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target;
      if (event.defaultPrevented || target instanceof Element && target.closest("input, textarea, [contenteditable], dialog")) return;
      const files = Array.from(event.clipboardData?.files || []);
      if (files.length > 0) addPastedFiles(files);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [addPastedFiles, props.enabled, workspace.sending]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await workspace.refresh();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "No fue posible actualizar Hopper.", "error");
    } finally {
      setRefreshing(false);
    }
  };

  const closePreview = () => { workspace.setPreview(null); setPreviewError(""); };
  const closeDelete = () => {
    workspace.setDeleteTarget(null);
    setBulkDeleteTargets([]);
  };
  const requestSingleDelete = (item: HopperItem) => {
    setBulkDeleteTargets([]);
    workspace.setDeleteTarget(item);
  };
  const requestBulkDelete = (items: HopperItem[]) => {
    workspace.setDeleteTarget(null);
    setBulkDeleteTargets(items);
  };
  const confirmDelete = async () => {
    const single = workspace.deleteTarget;
    const bulk = bulkDeleteTargets;
    closeDelete();
    if (bulk.length > 0) {
      await workspace.deleteItems(bulk);
      const deletedIds = new Set(bulk.map((item) => item.id));
      setSelectedItemIds((current) => current.filter((id) => !deletedIds.has(id)));
      return;
    }
    if (single) await workspace.deleteItem(single);
  };

  const preview = workspace.preview;
  const previewClass = preview ? `is-${preview.kind}` : "";
  const deleteCount = bulkDeleteTargets.length;

  return <>
    <div className="workspace-inner">
      {props.heading}
      <Composer text={workspace.text} ttlMinutes={workspace.ttlMinutes} ttlOptions={workspace.ttlOptions} maxFileBytes={workspace.maxFileBytes} selectedFiles={workspace.selectedFiles} sending={workspace.sending} dragging={workspace.dragging} roomMode={Boolean(props.roomMode)} roomLimits={props.roomLimits} mode={composeMode} onModeChange={setComposeMode} onTextChange={workspace.setText} onTtlChange={workspace.setTtlMinutes} onAddFiles={(files) => { setComposeMode("files"); addFiles(files); }} onPasteFiles={addPastedFiles} onSendText={() => { void workspace.sendText(); }} onSendFiles={() => { void workspace.sendFiles(); }} onRemove={workspace.removeFile} onCancel={workspace.cancelFile} onRetry={(key) => { void workspace.retryFile(key); }} onDragging={workspace.setDragging} />
      <ItemList items={workspace.items} now={now} loading={workspace.loading} refreshing={refreshing} batchBusy={workspace.batchBusy} syncLabel={sync.label} syncVariant={sync.variant} showSync={Boolean(props.showRoomSync)} emptyTitle={props.emptyTitle || (props.roomMode ? "La sala está vacía" : "La bandeja está vacía")} emptyCopy={props.emptyCopy || (props.roomMode ? "Envía texto o archivos y aparecerán aquí." : "Envía texto o archivos y aparecerán aquí en los demás dispositivos.")} api={workspace.api} allowTtlReset={workspace.allowTtlReset} ttlOptions={workspace.ttlOptions} selectedItemIds={selectedItemIds} downloadDirectorySupported={workspace.downloadDirectorySupported} downloadDirectoryName={workspace.downloadDirectoryName} onDisableDownloadDirectory={workspace.disableDownloadDirectory} onSelectionChange={setSelectedItemIds} onChooseDownloadDirectory={workspace.chooseDownloadDirectory} onViewDownloadDirectory={workspace.viewDownloadDirectory} onDownloadMany={workspace.downloadItems} onDeleteManyRequest={requestBulkDelete} onRefresh={refresh} onCopy={workspace.copyItem} onCopyFile={workspace.copyFileItem} onDownload={workspace.downloadItem} onPreview={workspace.previewItem} onShare={workspace.shareItem} onDeleteRequest={requestSingleDelete} onResetTtl={workspace.resetTtl} onActivity={workspace.onActivity} onError={(message) => showToast(message, "error")} />
    </div>
    <dialog className="download-directory-dialog" ref={directoryRef} aria-label="Carpeta temporal" onClose={workspace.closeDownloadDirectory}>
      <div className="dialog-header"><div><p className="eyebrow">DESCARGAS TEMPORALES</p><h2>{workspace.downloadDirectoryName}</h2></div><button className="icon-button" type="button" title="Cerrar" aria-label="Cerrar carpeta" onClick={workspace.closeDownloadDirectory}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button></div>
      <div className="directory-file-list">
        {workspace.downloadDirectoryLoading ? <p className="directory-empty">Consultando archivos…</p> : workspace.downloadDirectoryItems?.length ? workspace.downloadDirectoryItems.map((file) => <div className="directory-file" key={file.id}><FolderIcon /><span title={file.name}>{file.name}</span><small>{file.managed ? file.expiresAt ? `Hasta ${new Date(file.expiresAt).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}` : "Anclado" : "Archivo local"}</small></div>) : <p className="directory-empty">La carpeta está vacía.</p>}
      </div>
      <div className="directory-file-actions"><button type="button" className="bulk-button" onClick={() => { void workspace.viewDownloadDirectory(); }}><RefreshIcon /> Actualizar</button></div>
    </dialog>
    <dialog className="preview-dialog" id="preview-dialog" aria-labelledby="preview-title" onClose={closePreview} ref={previewRef} onClick={(event) => { if (event.target === event.currentTarget) closePreview(); }}><div className="dialog-header"><div><p className="eyebrow">VISTA PREVIA</p><h2 id="preview-title">{preview?.item.name || "Archivo"}</h2></div><button className="icon-button" id="preview-close" type="button" aria-label="Cerrar vista previa" onClick={closePreview}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button></div><div className={`preview-body ${previewClass}`.trim()}>
      {preview?.kind === "image" && <img id="preview-image" src={preview.url} onError={() => setPreviewError("No se pudo mostrar la imagen. Puedes descargar el archivo original.")} alt={`Vista previa de ${preview.item.name || "imagen"}`} />}
      {preview?.kind === "video" && <video className="video-preview" src={preview.url} controls playsInline preload="metadata" aria-label={`Reproductor de ${preview.item.name || "video"}`} onError={() => setPreviewError("No se pudo reproducir el video. Puedes descargar el archivo original.")} />}
      {preview?.kind === "pdf" && <iframe className="pdf-preview" src={preview.url} title={`Vista previa de ${preview.item.name || "PDF"}`} />}
      {preview?.kind === "markdown" && <MarkdownPreview source={preview.text} />}
      {preview?.kind === "text" && <pre className="text-file-preview"><code>{preview.text}</code></pre>}
    </div>{previewError && <p className="preview-error" role="alert">{previewError}</p>}{preview && <div className="preview-actions"><button className="secondary-button" type="button" onClick={() => { void workspace.downloadItem(preview.item); }}><DownloadIcon />Descargar archivo</button></div>}</dialog>
    <dialog className="confirm-dialog" id="delete-dialog" ref={deleteRef} onClose={closeDelete}><form method="dialog" onSubmit={(event) => { const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null; if (submitter?.value === "confirm") { event.preventDefault(); void confirmDelete(); } }}><p className="eyebrow">ELIMINAR AHORA</p><h2>{deleteCount > 0 ? `¿Eliminar ${deleteCount} elementos?` : "¿Eliminar este elemento?"}</h2><p id="delete-copy">{deleteCount > 0 ? "Los elementos seleccionados se eliminarán inmediatamente y dejarán de estar disponibles en todos los dispositivos." : workspace.deleteTarget?.type === "file" ? `“${workspace.deleteTarget.name}” se eliminará inmediatamente y dejará de estar disponible en todos los dispositivos.` : "El texto se eliminará inmediatamente y dejará de estar disponible en todos los dispositivos."}</p><div className="dialog-actions"><button className="secondary-button" value="cancel">Cancelar</button><button className="danger-button" id="delete-confirm" value="confirm">Eliminar</button></div></form></dialog>
    <ToastRegion toasts={toasts} />
  </>;
}
