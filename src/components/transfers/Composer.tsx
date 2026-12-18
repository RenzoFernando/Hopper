import type { ClipboardEvent, DragEvent, KeyboardEvent } from "react";
import { useRef, useState } from "react";
import { readTransferClipboard } from "../../lib/clipboard";
import { formatBytes, ttlLabel } from "../../lib/format";
import type { SelectedFileEntry } from "../../features/transfers/types";
import type { Room } from "../../schemas/room";
import { TransferQueue } from "./TransferQueue";
import { ClipboardIcon, ClockIcon, FileIcon, FolderIcon, SendIcon, TextIcon, UploadIcon } from "./icons";

type Props = {
  text: string;
  ttlMinutes: number;
  ttlOptions: number[];
  maxFileBytes: number;
  selectedFiles: SelectedFileEntry[];
  sending: boolean;
  dragging: boolean;
  roomMode?: boolean;
  roomLimits?: Pick<Room, "maxBytes" | "maxItems"> | null | undefined;
  mode: "text" | "files";
  onModeChange: (mode: "text" | "files") => void;
  onTextChange: (value: string) => void;
  onTtlChange: (value: number) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onPasteFiles: (files: File[]) => void;
  onSendText: () => void;
  onSendFiles: () => void;
  onRemove: (key: string) => void;
  onCancel: (key: string) => void;
  onRetry: (key: string) => void;
  onDragging: (value: boolean) => void;
};

export function Composer(props: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [readingClipboard, setReadingClipboard] = useState(false);
  const [clipboardMessage, setClipboardMessage] = useState("");
  const { mode } = props;
  const pasteFiles = (event: ClipboardEvent<HTMLElement>) => {
    if (props.sending) return;
    const files = Array.from(event.clipboardData.files);
    const images = files.length ? files : Array.from(event.clipboardData.items).map((item) => item.getAsFile()).filter((file): file is File => file !== null);
    if (images.length) {
      event.preventDefault();
      props.onPasteFiles(images);
    }
  };
  const pasteFromClipboard = async () => {
    setReadingClipboard(true);
    setClipboardMessage("");
    try {
      const { files, text } = await readTransferClipboard();
      if (files.length) {
        props.onPasteFiles(files);
        return;
      }
      if (!text) {
        setClipboardMessage("El portapapeles no contiene texto ni imágenes.");
        return;
      }
      const field = textRef.current;
      if (!field) return;
      const start = mode === "text" ? field.selectionStart : field.value.length;
      const end = mode === "text" ? field.selectionEnd : start;
      const inserted = text.slice(0, Math.max(0, field.maxLength - field.value.length + end - start));
      props.onModeChange("text");
      props.onTextChange(field.value.slice(0, start) + inserted + field.value.slice(end));
      window.requestAnimationFrame(() => { field.focus(); field.setSelectionRange(start + inserted.length, start + inserted.length); });
    } catch {
      props.onModeChange("text");
      setClipboardMessage("El navegador no pudo leer el portapapeles. Pega en el campo de texto con Ctrl+V o con la opción Pegar del teclado.");
      window.requestAnimationFrame(() => textRef.current?.focus());
    } finally {
      setReadingClipboard(false);
    }
  };
  const onDrop = (event: DragEvent<HTMLElement>) => {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    props.onDragging(false);
    if (!props.sending) {
      props.onAddFiles(event.dataTransfer.files);
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      props.onSendText();
    }
  };
  const readyCount = props.selectedFiles.filter((entry) => entry.status === "listo").length;
  const pasteButton = <button className="secondary-button paste-button" type="button" aria-label="Pegar desde el portapapeles" disabled={props.sending || readingClipboard} onClick={() => { void pasteFromClipboard(); }}><ClipboardIcon />Pegar</button>;

  return (
    <section className={`composer-card ${props.sending ? "is-sending" : ""}`.trim()} aria-labelledby="workspace-title" onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); }} onDrop={onDrop}>
      <div className="composer-heading">
        <h2 id="workspace-title">Envío</h2>
        <div className="compose-modes" aria-label="Tipo de envío">
          <button type="button" aria-pressed={mode === "text"} onClick={() => props.onModeChange("text")} disabled={props.sending}><TextIcon />Texto</button>
          <button type="button" aria-pressed={mode === "files"} onClick={() => props.onModeChange("files")} disabled={props.sending}><FileIcon />Archivos{props.selectedFiles.length > 0 && ` (${props.selectedFiles.length})`}</button>
        </div>
        {props.roomMode ? <span className="compose-room-ttl"><ClockIcon />Hasta {props.ttlMinutes} min</span> : <label className="ttl-field ttl-field-inline" htmlFor="ttl-select"><span>Expira en</span><select id="ttl-select" name="ttl" value={props.ttlMinutes} disabled={props.sending} onChange={(event) => props.onTtlChange(Number(event.target.value))}>{props.ttlOptions.map((minutes) => <option value={minutes} key={minutes}>{ttlLabel(minutes)}</option>)}</select></label>}
      </div>
      {props.roomLimits && <p className="room-send-limits" aria-label="Límites de envío"><span><strong>{formatBytes(props.maxFileBytes)}</strong> por archivo</span><span><strong>{formatBytes(props.roomLimits.maxBytes)}</strong> en total</span><span><strong>{props.roomLimits.maxItems}</strong> elementos entre todos</span></p>}
      {clipboardMessage && <p className="clipboard-message" role="status">{clipboardMessage}</p>}
      <div className="compose-panels">
        <section className="compose-panel compose-text" aria-label="Enviar texto" hidden={mode !== "text"}>
          <label className="sr-only" htmlFor="text-input">Texto o código</label>
          <textarea ref={textRef} id="text-input" rows={3} maxLength={250000} placeholder="Escribe o pega un texto…" value={props.text} disabled={props.sending} onChange={(event) => { props.onTextChange(event.target.value); setClipboardMessage(""); }} onKeyDown={onKeyDown} onPaste={pasteFiles} />
          <div className="composer-actions">{pasteButton}<button className="primary-button send-button" id="send-button" type="button" title="Enviar texto" aria-label="Enviar texto" disabled={props.sending || !props.text.trim()} onClick={props.onSendText}><SendIcon /><span className="send-caption">{props.sending ? "Procesando…" : "Enviar texto"}</span></button></div>
        </section>
        <section className="compose-panel compose-files" aria-label="Enviar archivos" hidden={mode !== "files"}>
          <div className={`drop-zone ${props.roomMode ? "room-drop-zone" : ""} ${props.dragging ? "is-dragging" : ""} ${props.sending ? "is-disabled" : ""}`.trim()} id="drop-zone" onDragEnter={() => props.onDragging(true)} onDragLeave={() => props.onDragging(false)}>
            <input ref={inputRef} id="file-input" type="file" multiple hidden disabled={props.sending} onChange={(event) => { if (event.target.files?.length) props.onAddFiles(event.target.files); event.target.value = ""; }} />
            <div className="drop-copy"><UploadIcon /><span><strong>Arrastra archivos aquí</strong>{!props.roomLimits && <small id="drop-limit">Hasta {formatBytes(props.maxFileBytes)} por archivo</small>}</span></div>
            <button type="button" className="secondary-button" disabled={props.sending} onClick={() => inputRef.current?.click()}><FolderIcon />Elegir archivos</button>
          </div>
          <TransferQueue entries={props.selectedFiles} onRemove={props.onRemove} onCancel={props.onCancel} onRetry={props.onRetry} />
          <div className="composer-actions">{pasteButton}<button className="primary-button send-button" id="send-files-button" type="button" title="Publicar archivos preparados" aria-label="Enviar archivos" disabled={props.sending || readyCount === 0} onClick={props.onSendFiles}><SendIcon /><span className="send-caption">{props.sending ? "Procesando…" : `Enviar archivos${readyCount ? ` (${readyCount})` : ""}`}</span></button></div>
        </section>
      </div>
    </section>
  );
}
