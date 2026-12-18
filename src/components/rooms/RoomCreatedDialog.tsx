import { useEffect, useRef, useState } from "react";
import { copyTextToClipboard } from "../../lib/clipboard";
import { roomUrl } from "../../lib/navigation";
import { renderQr } from "../../lib/qrcode";

type Props = { code: string; onClose: () => void; onEnter: () => void };

export function RoomCreatedDialog({ code, onClose, onEnter }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const codeRef = useRef<HTMLElement>(null);
  const [copyLabel, setCopyLabel] = useState("Copiar código");

  useEffect(() => {
    if (code) {
      if (!dialogRef.current?.open) dialogRef.current?.showModal();
      if (canvasRef.current) renderQr(canvasRef.current, roomUrl(code), 260);
    } else if (dialogRef.current?.open) dialogRef.current.close();
  }, [code]);

  const copyCode = async () => {
    try {
      await copyTextToClipboard(code);
      setCopyLabel("Copiado");
      window.setTimeout(() => setCopyLabel("Copiar código"), 1200);
    } catch {
      const selection = window.getSelection();
      if (!selection || !codeRef.current) return;
      const range = document.createRange();
      range.selectNodeContents(codeRef.current);
      selection.removeAllRanges();
      selection.addRange(range);
      setCopyLabel("Código seleccionado");
      window.setTimeout(() => setCopyLabel("Copiar código"), 1800);
    }
  };

  return <dialog className="qr-dialog room-created-dialog" id="room-created-dialog" ref={dialogRef} onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="dialog-header"><div><p className="eyebrow">SALA</p><h2>Código de la sala</h2></div><button className="icon-button" id="room-created-close" type="button" aria-label="Cerrar" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button></div>
    <canvas ref={canvasRef} id="room-created-qr" width="260" height="260" aria-label="QR de la sala" />
    <strong className="qr-code" id="room-created-code" ref={codeRef}>{code || "—"}</strong>
    <div className="room-created-actions"><button className="secondary-button" id="room-created-copy" type="button" onClick={() => { void copyCode(); }}>{copyLabel}</button><button className="primary-button" id="room-created-enter" type="button" onClick={onEnter}>Entrar a la sala</button></div>
  </dialog>;
}
