import { useLayoutEffect, useMemo, useRef } from "react";
import type { TransferApi } from "../../features/transfers/types";
import type { HopperItem } from "../../schemas/item";
import { ItemCard } from "./ItemCard";
import { DeleteIcon, DownloadIcon, EmptyIcon, FolderIcon, RefreshIcon } from "./icons";

type Props = {
  items: HopperItem[];
  now: number;
  loading: boolean;
  refreshing: boolean;
  batchBusy: boolean;
  syncLabel?: string;
  syncVariant?: string;
  showSync?: boolean;
  emptyTitle: string;
  emptyCopy: string;
  api: TransferApi;
  allowTtlReset: boolean;
  ttlOptions: number[];
  selectedItemIds: string[];
  downloadDirectorySupported: boolean;
  downloadDirectoryName: string;
  onSelectionChange: (ids: string[]) => void;
  onChooseDownloadDirectory: () => Promise<void>;
  onViewDownloadDirectory: () => Promise<void>;
  onDisableDownloadDirectory: () => Promise<void>;
  onDownloadMany: (items: HopperItem[]) => Promise<void>;
  onDeleteManyRequest: (items: HopperItem[]) => void;
  onRefresh: () => Promise<void>;
  onCopy: (item: HopperItem) => Promise<void>;
  onCopyFile: (item: HopperItem) => Promise<void>;
  onDownload: (item: HopperItem) => Promise<void>;
  onPreview: (item: HopperItem) => Promise<void>;
  onShare: (item: HopperItem) => Promise<void>;
  onDeleteRequest: (item: HopperItem) => void;
  onResetTtl: (item: HopperItem, minutes: number) => Promise<void>;
  onActivity: () => void;
  onError: (message: string) => void;
};

export function ItemList(props: Props) {
  const activeItems = useMemo(
    () => props.items.filter(
      (item) => item.expiresAt === null || Date.parse(item.expiresAt || "") > props.now
    ),
    [props.items, props.now]
  );
  const selectedSet = new Set(props.selectedItemIds);
  const selectedItems = activeItems.filter((item) => selectedSet.has(item.id));
  const allSelected = activeItems.length > 0 && selectedItems.length === activeItems.length;
  const knownIds = useRef<Set<string> | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const previousPositions = useRef(new Map<string, number>());
  const itemIds = activeItems.map((item) => item.id).join("\u0000");

  useLayoutEffect(() => {
    const container = listRef.current;
    if (!container || props.loading) return;
    const previousIds = knownIds.current;
    const nextPositions = new Map<string, number>();
    const rows = Array.from(container.querySelectorAll<HTMLElement>("[data-item-id]"));
    const newIds = rows.filter((row) => row.dataset.itemId && !previousIds?.has(row.dataset.itemId));
    const canAnimate = previousIds !== null && newIds.length > 0 &&
      typeof window.matchMedia === "function" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    for (const row of rows) {
      const id = row.dataset.itemId;
      if (!id) continue;
      // offsetTop no incluye transformaciones de animaciones aún en curso.
      const top = row.offsetTop;
      nextPositions.set(id, top);
      if (!canAnimate || typeof row.animate !== "function") continue;
      if (!previousIds?.has(id)) {
        row.animate(
          [{ opacity: 0, transform: "translateY(-18px)" }, { opacity: 1, transform: "translateY(0)" }],
          { duration: 360, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        );
      } else {
        const previous = previousPositions.current.get(id);
        const offset = previous === undefined ? 0 : previous - top;
        if (Math.abs(offset) > 1) {
          row.animate(
            [{ transform: `translateY(${offset}px)` }, { transform: "translateY(0)" }],
            { duration: 360, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
          );
        }
      }
    }
    knownIds.current = new Set(rows.map((row) => row.dataset.itemId).filter((id): id is string => Boolean(id)));
    previousPositions.current = nextPositions;
  }, [itemIds, props.loading]);

  const invoke = (operation: () => Promise<void>) => {
    void operation().catch((error: unknown) => props.onError(error instanceof Error ? error.message : "No fue posible completar la acción."));
  };

  const toggleItem = (item: HopperItem, selected: boolean) => {
    const next = new Set(props.selectedItemIds);
    if (selected) next.add(item.id);
    else next.delete(item.id);
    props.onSelectionChange([...next]);
  };

  return (
    <section className="recent-section" aria-labelledby="recent-title">
      <div className="recent-header">
        <div className="recent-heading-line"><h2 id="recent-title">Bandeja</h2><span className="item-count" id="item-count">{activeItems.length} {activeItems.length === 1 ? "envío" : "envíos"}</span></div>
        {props.showSync ? <div className="recent-tools"><span className={`sync-state ${props.syncVariant ? `is-${props.syncVariant}` : ""}`.trim()} id="sync-state" aria-live="polite">{props.syncLabel || "Sincronizado"}</span><button className={`icon-button refresh-button ${props.refreshing ? "is-spinning" : ""}`.trim()} id="refresh-button" type="button" aria-label="Actualizar" title="Actualizar" disabled={props.refreshing} onClick={() => { void props.onRefresh(); }}><RefreshIcon /></button></div> : <button className={`icon-button refresh-button ${props.refreshing ? "is-spinning" : ""}`.trim()} id="refresh-button" type="button" aria-label="Actualizar" title="Actualizar" disabled={props.refreshing} onClick={() => { void props.onRefresh(); }}><RefreshIcon /></button>}
      </div>
      <div className="items-frame">
        <div className="bulk-toolbar" aria-label="Acciones de la bandeja" hidden={activeItems.length === 0}>
        <label className="bulk-select-all"><input type="checkbox" checked={allSelected} disabled={activeItems.length === 0} onChange={(event) => props.onSelectionChange(event.target.checked ? activeItems.map((item) => item.id) : [])} /><span>{allSelected ? "Deseleccionar" : "Seleccionar todo"}</span></label>
        <div className="bulk-actions">
          {props.downloadDirectorySupported && <>
            <button type="button" className={`bulk-button ${props.downloadDirectoryName ? "is-active" : ""}`.trim()} title={props.downloadDirectoryName ? `Carpeta activa: ${props.downloadDirectoryName}` : "Seleccionar carpeta para descargas temporales"} disabled={props.batchBusy} onClick={() => { void props.onChooseDownloadDirectory(); }}><FolderIcon /><span>{props.downloadDirectoryName || "Elegir carpeta"}</span></button>
            {props.downloadDirectoryName && <button type="button" className="bulk-button" aria-label="Ver carpeta temporal" title="Ver archivos descargados en esta carpeta" disabled={props.batchBusy} onClick={() => invoke(props.onViewDownloadDirectory)}><FolderIcon /><span>Ver carpeta</span></button>}
            {props.downloadDirectoryName && <button type="button" className="bulk-button" aria-label="Volver a Descargas" title="Dejar de usar la carpeta y volver a las descargas normales" disabled={props.batchBusy} onClick={() => invoke(props.onDisableDownloadDirectory)}><DownloadIcon /><span>Usar Descargas</span></button>}
          </>}
          {activeItems.length > 0 && <button type="button" className="bulk-button" aria-label="Descargar todos los elementos" title="Descargar todos" disabled={props.batchBusy} onClick={() => invoke(() => props.onDownloadMany(activeItems))}><DownloadIcon /><span>{activeItems.length === 1 ? "Descargar elemento" : "Descargar todos"}</span></button>}
          {selectedItems.length > 0 && <button type="button" className="bulk-button" disabled={props.batchBusy} onClick={() => invoke(() => props.onDownloadMany(selectedItems))}><DownloadIcon /><span>Descargar selección ({selectedItems.length})</span></button>}
          {selectedItems.length > 0 && <button type="button" className="bulk-button is-danger" disabled={props.batchBusy} onClick={() => props.onDeleteManyRequest(selectedItems)}><DeleteIcon /><span>Eliminar selección</span></button>}
        </div>
        </div>
        <div className="loading-state" id="loading-state" hidden={!props.loading}><span className="spinner" aria-hidden="true" /><span>Cargando contenido temporal…</span></div>
        <div className="empty-state" id="empty-state" hidden={props.loading || activeItems.length > 0}><div className="empty-mark" aria-hidden="true"><EmptyIcon /></div><h3>{props.emptyTitle}</h3><p>{props.emptyCopy}</p></div>
        <div className="item-list" ref={listRef} id="item-list" aria-live="polite" hidden={props.loading || activeItems.length === 0}>
          {activeItems.map((item) => <ItemCard key={item.id} item={item} now={props.now} api={props.api} allowTtlReset={props.allowTtlReset} ttlOptions={props.ttlOptions} selected={selectedSet.has(item.id)} onSelectionChange={toggleItem} onCopy={props.onCopy} onCopyFile={props.onCopyFile} onDownload={props.onDownload} onPreview={props.onPreview} onShare={props.onShare} onDeleteRequest={props.onDeleteRequest} onResetTtl={props.onResetTtl} onActivity={props.onActivity} onError={props.onError} />)}
        </div>
      </div>
    </section>
  );
}
