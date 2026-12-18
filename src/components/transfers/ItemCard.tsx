import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { TransferApi } from "../../features/transfers/types";
import { fileTypeInfo } from "../../lib/file-types";
import { formatBytes, formatCountdown, textPreview, ttlLabel } from "../../lib/format";
import { extractHttpUrls, splitHttpText } from "../../lib/links";
import type { HopperItem } from "../../schemas/item";
import { ClockIcon, CopyIcon, DeleteIcon, DownloadIcon, EditTimeIcon, ExternalLinkIcon, FileKindIcon, MoreIcon, PlayIcon, PinIcon, PreviewIcon, ShareIcon, TextIcon } from "./icons";

type Props = {
  item: HopperItem;
  now: number;
  api: TransferApi;
  allowTtlReset: boolean;
  ttlOptions: number[];
  selected: boolean;
  onSelectionChange: (item: HopperItem, selected: boolean) => void;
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

function ActionButton({ label, className = "is-info", onClick, children }: { label: string; className?: string; onClick: () => void; children: ReactNode }) {
  return <button type="button" className={`action-button ${className}`.trim()} onClick={onClick}>{children}<span>{label}</span></button>;
}

function ActionLink({ label, href, children }: { label: string; href: string; children: ReactNode }) {
  return <a className="action-button is-info" href={href} target="_blank" rel="noopener noreferrer">{children}<span>{label}</span></a>;
}

export function ItemCard(props: Props) {
  const { item } = props;
  const audioRef = useRef<HTMLAudioElement>(null);
  const actionsId = useId();
  const actionsRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [audioExpiresAt, setAudioExpiresAt] = useState(0);
  const [audioLoading, setAudioLoading] = useState(false);

  useEffect(() => {
    if (audioUrl) void audioRef.current?.play().catch(() => undefined);
  }, [audioUrl]);

  useEffect(() => {
    if (!audioUrl || !audioExpiresAt || audioExpiresAt > props.now) return;
    if (audioRef.current && !audioRef.current.paused) return;
    setAudioUrl("");
    setAudioExpiresAt(0);
  }, [audioExpiresAt, audioUrl, props.now]);

  const invoke = (operation: () => Promise<void>) => {
    void operation().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") return;
      props.onError(error instanceof Error ? error.message : "No fue posible completar la acción.");
    });
  };

  const loadAudio = async () => {
    setAudioLoading(true);
    try {
      const result = await props.api.getFileUrl(item.id, "stream");
      setAudioUrl(result.url);
      setAudioExpiresAt(Date.now() + Math.max(1, Number(result.expiresIn) || 300) * 1000);
      props.onActivity();
    } catch (error) {
      props.onError(error instanceof Error ? error.message : "No fue posible cargar el audio.");
    } finally {
      setAudioLoading(false);
    }
  };

  const createdDate = new Date(item.createdAt);
  const textContent = item.type === "text" ? String(item.content || "") : "";
  const textLinks = item.type === "text" ? extractHttpUrls(textContent) : [];
  const textLinkSet = new Set(textLinks);
  const previewText = item.type === "text" ? textPreview(textContent) : "";
  const previewParts = item.type === "text" ? splitHttpText(previewText) : [];
  const fileInfo = item.type === "file" ? fileTypeInfo(item.name || "", item.mimeType || "") : null;
  const detail = item.type === "text" ? `${textContent.length.toLocaleString("es-CO")} caracteres` : formatBytes(item.size || 0);
  const created = Number.isNaN(createdDate.getTime()) ? "Temporal" : createdDate.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
  const canPreview = item.type === "file" && Boolean(fileInfo?.previewKind);
  const isVideo = fileInfo?.previewKind === "video";
  const duration = formatCountdown(item.expiresAt, props.now, item.ttlMinutes);
  const expiryClass = `expiry-countdown${item.expiresAt && Date.parse(item.expiresAt) - props.now < 60_000 ? " is-urgent" : ""}`;
  const expiryContent = <>{item.expiresAt ? <ClockIcon /> : <PinIcon />}<span>{duration}</span></>;

  const placeActions = () => {
    const anchor = triggerRef.current?.getBoundingClientRect();
    const menu = actionsRef.current;
    if (!anchor || !menu?.matches(":popover-open")) return;
    const inset = 8;
    const gap = 5;
    const below = window.innerHeight - anchor.bottom - gap - inset;
    const above = anchor.top - gap - inset;
    menu.style.maxHeight = "";
    const naturalHeight = menu.offsetHeight;
    const opensAbove = naturalHeight > below && above > below;
    menu.style.maxHeight = `${Math.max(0, opensAbove ? above : below)}px`;
    menu.style.left = `${Math.max(inset, Math.min(anchor.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - inset))}px`;
    menu.style.top = `${opensAbove ? anchor.top - gap - menu.offsetHeight : anchor.bottom + gap}px`;
    menu.dataset.positioned = "";
  };

  useEffect(() => {
    if (!actionsOpen) return;
    const closeOnMove = (event: Event) => {
      const menu = actionsRef.current;
      if (menu?.matches(":popover-open") && !(event.target instanceof Node && menu.contains(event.target))) menu.hidePopover();
    };
    window.addEventListener("scroll", closeOnMove, true);
    window.addEventListener("resize", closeOnMove);
    return () => {
      window.removeEventListener("scroll", closeOnMove, true);
      window.removeEventListener("resize", closeOnMove);
    };
  }, [actionsOpen]);

  return (
    <article className={`item-card ${props.selected ? "is-selected" : ""}`.trim()} data-item-id={item.id} data-expires-at={item.expiresAt || undefined}>
      <div className="item-main">
        <label className="item-select" title={`Seleccionar ${item.type === "text" ? "texto" : item.name || "archivo"}`}><input type="checkbox" checked={props.selected} aria-label={`Seleccionar ${item.type === "text" ? "texto" : item.name || "archivo"}`} onChange={(event) => props.onSelectionChange(item, event.target.checked)} /><span aria-hidden="true" /></label>
        <div className={`item-type-mark is-${item.type === "text" ? "text" : fileInfo?.kind || "file"}`}>
          {item.type === "text" ? <TextIcon /> : <FileKindIcon kind={fileInfo?.kind || "file"} />}
        </div>
        <div className="item-copy">
          <h3 className="item-title">{item.type === "text" ? "Texto" : item.name}</h3>
          {item.type === "text" && <p className="item-preview">{previewParts.map((part, index) => part.href && textLinkSet.has(part.href) ? <a className="item-preview-link" href={part.href} target="_blank" rel="noopener noreferrer" key={`${part.href}-${index}`}>{part.text}</a> : <span key={`text-${index}`}>{part.text}</span>)}</p>}
          <div className="item-meta">{fileInfo && <span>{fileInfo.label}</span>}<span>{detail}</span><span>{created}</span></div>
        </div>
      </div>
      <div className="item-actions">
        {item.audio && <div className="audio-row">
          <button type="button" className="audio-load-button" data-action="load-audio" data-item-id={item.id} aria-label="Reproducir audio" title="Reproducir audio" hidden={Boolean(audioUrl)} disabled={audioLoading} onClick={() => { void loadAudio(); }}><PlayIcon /><span>Reproducir audio</span></button>
          <audio ref={audioRef} controls preload="metadata" hidden={!audioUrl} src={audioUrl || undefined} data-audio-item-id={item.id} data-url-expires-at={audioExpiresAt || undefined} aria-label={`Reproductor de ${item.name || "audio"}`} onPause={() => { if (audioExpiresAt && Date.now() >= audioExpiresAt) { setAudioUrl(""); setAudioExpiresAt(0); } }} onError={() => { if (audioUrl) props.onError("No se pudo reproducir el audio. Puedes reintentar o descargar el archivo."); setAudioUrl(""); setAudioExpiresAt(0); }} />
        </div>}
        {isVideo && <ActionButton label="Ver video" className="item-video-action" onClick={() => invoke(() => props.onPreview(item))}><PlayIcon /></ActionButton>}
        <div className="expiry-controls">
          <span className={expiryClass} data-expires-at={item.expiresAt || undefined} aria-label={item.expiresAt ? `Tiempo restante: ${duration}` : "Anclado"}>{expiryContent}</span>
        </div>
        {item.type === "text" ? <ActionButton label="Copiar" onClick={() => invoke(() => props.onCopy(item))}><CopyIcon /></ActionButton> : <ActionButton label="Descargar" onClick={() => invoke(() => props.onDownload(item))}><DownloadIcon /></ActionButton>}
        <button className="item-menu-trigger" type="button" ref={triggerRef} popoverTarget={actionsId} aria-label={`Más acciones para ${item.type === "text" ? "texto" : item.name || "archivo"}`} title="Más acciones"><MoreIcon /></button>
        <div className="item-menu-actions" id={actionsId} popover="auto" ref={actionsRef} aria-label="Acciones del envío" onToggle={(event) => {
          const open = event.newState === "open";
          setActionsOpen(open);
          if (open) placeActions();
        }} onBeforeToggle={(event) => {
          if (event.newState === "open") delete event.currentTarget.dataset.positioned;
        }} onClick={(event) => {
          if (event.target instanceof Element && event.target.closest("button, a")) actionsRef.current?.hidePopover();
        }}>
            {textLinks[0] && <ActionLink label="Abrir enlace" href={textLinks[0]}><ExternalLinkIcon /></ActionLink>}
            {item.type === "text" && <ActionButton label="Descargar TXT" onClick={() => invoke(() => props.onDownload(item))}><DownloadIcon /></ActionButton>}
            {canPreview && !isVideo && <ActionButton label="Ver" onClick={() => invoke(() => props.onPreview(item))}><PreviewIcon /></ActionButton>}
            {(fileInfo?.copyable || fileInfo?.previewKind === "image") && <ActionButton label={fileInfo.previewKind === "image" ? "Copiar imagen" : "Copiar contenido"} onClick={() => invoke(() => props.onCopyFile(item))}><CopyIcon /></ActionButton>}
            {typeof navigator.share === "function" && <ActionButton label="Compartir" onClick={() => invoke(() => props.onShare(item))}><ShareIcon /></ActionButton>}
            {props.allowTtlReset && <label className="menu-ttl"><span><EditTimeIcon />Editar caducidad</span><select data-item-id={item.id} aria-label="Editar tiempo de expiración" defaultValue="" onChange={(event) => {
              const value = event.target.value;
              event.target.value = "";
              if (value !== "") {
                actionsRef.current?.hidePopover();
                invoke(() => props.onResetTtl(item, Number(value)));
              }
            }}><option value="" disabled>Elegir duración</option>{props.ttlOptions.filter((minutes) => item.expiresAt || minutes > 0).map((minutes) => <option value={minutes} key={minutes}>{minutes === 0 ? "Anclar" : ttlLabel(minutes)}</option>)}</select></label>}
            <ActionButton label="Eliminar" className="is-danger" onClick={() => props.onDeleteRequest(item)}><DeleteIcon /></ActionButton>
        </div>
      </div>
    </article>
  );
}
