import { useEffect, useRef, type FormEvent } from "react";

type Props = {
  pin: string;
  loading: boolean;
  locked: boolean;
  disabled?: boolean;
  message: string;
  messageKind: "" | "success" | "error";
  recoveryMessage: string;
  recoveryKind: "" | "success" | "error";
  recoveryLoading: boolean;
  onPinChange: (pin: string) => void;
  onSubmit: (pin?: string) => void;
  onRecovery: () => void;
};

export function PinForm(props: Props) {
  const pinRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!props.loading && !props.locked && props.messageKind === "error" && !props.pin) pinRef.current?.focus();
  }, [props.loading, props.locked, props.messageKind, props.pin]);
  const handleSubmit = (event: FormEvent) => { event.preventDefault(); props.onSubmit(); };
  return <>
    <form className="pin-form" id="pin-form" hidden={props.locked} noValidate onSubmit={handleSubmit}>
      <label htmlFor="pin-input">PIN de administrador</label>
      <div className="home-access-row">
        <div className="pin-field">
          <input ref={pinRef} id="pin-input" name="pin" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="current-password" aria-describedby="pin-message" placeholder="••••" value={props.pin} disabled={props.loading || props.disabled} onChange={(event) => {
            const nextPin = event.target.value.replace(/\D/g, "").slice(0, 4);
            props.onPinChange(nextPin);
            if (nextPin.length === 4) props.onSubmit(nextPin);
          }} />
          <span className="pin-loader" id="pin-loader" hidden={!props.loading} aria-hidden="true" />
        </div>
      </div>
    </form>
    <p className={`form-message ${props.messageKind ? `is-${props.messageKind}` : ""}`.trim()} id="pin-message" aria-live="polite" hidden={!props.message}>{props.message}</p>
    <div className="lock-panel" id="lock-panel" hidden={!props.locked}>
      <h2>Hopper está bloqueado</h2><p>Se alcanzó el límite de intentos.</p>
      <button className="secondary-button" id="recovery-request-button" type="button" disabled={props.recoveryLoading} onClick={props.onRecovery}>Reenviar recuperación</button>
      <p className={`form-message ${props.recoveryKind ? `is-${props.recoveryKind}` : ""}`.trim()} id="recovery-request-message" aria-live="polite">{props.recoveryMessage}</p>
    </div>
  </>;
}
