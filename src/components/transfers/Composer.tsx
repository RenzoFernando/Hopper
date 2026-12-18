import type { ClipboardEvent, DragEvent, KeyboardEvent } from "react";
import { useRef } from "react";
import { formatBytes, ttlLabel } from "../../lib/format";
import type { SelectedFileEntry } from "../../features/transfers/types";
import { TransferQueue } from "./TransferQueue";
import { ClockIcon, FileIcon, FolderIcon, SendIcon, TextIcon, UploadIcon } from "./icons";

type Props = {
  text: string;
  ttlMinutes: number;
  ttlOptions: number[];
  maxFileBytes: number;
  selectedFiles: SelectedFileEntry[];
  sending: boolean;
  dragging: boolean;
  roomMode?: boolean;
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
  const { mode } = props;
  const pasteFiles = (event: ClipboardEvent<HTMLElement>) => {
    const files = Array.from(event.clipboardData.files || []);
    if (files.length > 0) props.onPasteFiles(files);
    else {
      const itemFiles = Array.from(event.clipboardData.items || []).filter((item) => item.kind === "file").map((item) => item.getAsFile()).filter((file): file is File => Boolean(file));
      if (itemFiles.length > 0) props.onPasteFiles(itemFiles);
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
      <div className="compose-panels">
        <section className="compose-panel compose-text" aria-label="Enviar texto" hidden={mode !== "text"}>
          <label className="sr-only" htmlFor="text-input">Texto o código</label>
          <textarea id="text-input" rows={3} maxLength={250000} placeholder="Escribe o pega un texto…" value={props.text} disabled={props.sending} onChange={(event) => props.onTextChange(event.target.value)} onKeyDown={onKeyDown} onPaste={pasteFiles} />
          <div className="composer-actions"><button className="primary-button send-button" id="send-button" type="button" title="Enviar texto" aria-label="Enviar texto" disabled={props.sending || !props.text.trim()} onClick={props.onSendText}><SendIcon /><span className="send-caption">{props.sending ? "Procesando…" : "Enviar texto"}</span></button></div>
        </section>
        <section className="compose-panel compose-files" aria-label="Enviar archivos" hidden={mode !== "files"}>
          <div className={`drop-zone ${props.dragging ? "is-dragging" : ""} ${props.sending ? "is-disabled" : ""}`.trim()} id="drop-zone" onDragEnter={() => props.onDragging(true)} onDragLeave={() => props.onDragging(false)}>
            <input ref={inputRef} id="file-input" type="file" multiple hidden disabled={props.sending} onChange={(event) => { if (event.target.files?.length) props.onAddFiles(event.target.files); event.target.value = ""; }} />
            <div className="drop-copy"><UploadIcon /><span><strong>Arrastra archivos aquí</strong><small id="drop-limit">Hasta {formatBytes(props.maxFileBytes)} por archivo</small></span></div>
            <button type="button" className="secondary-button" disabled={props.sending} onClick={() => inputRef.current?.click()}><FolderIcon />Elegir archivos</button>
          </div>
          <TransferQueue entries={props.selectedFiles} onRemove={props.onRemove} onCancel={props.onCancel} onRetry={props.onRetry} />
          <div className="composer-actions"><button className="primary-button send-button" id="send-files-button" type="button" title="Publicar archivos preparados" aria-label="Enviar archivos" disabled={props.sending || readyCount === 0} onClick={props.onSendFiles}><SendIcon /><span className="send-caption">{props.sending ? "Procesando…" : `Enviar archivos${readyCount ? ` (${readyCount})` : ""}`}</span></button></div>
        </section>
      </div>
    </section>
  );
}
