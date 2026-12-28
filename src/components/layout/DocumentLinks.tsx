import { Link, NavLink, useLocation, useNavigate, type NavLinkProps } from "react-router-dom";
import { BackIcon } from "../transfers/icons";

type DocumentPath = "/reglas" | "/privacidad" | "/terminos";

const returnLabels = new Map([
  ["/", "Volver al inicio"],
  ["/space", "Volver a Transferencias"],
  ["/admin", "Volver a Administración"],
  ["/admin/super", "Volver a Supercarga"],
  ["/room", "Volver a entrar a la sala"],
  ["/recover", "Volver a recuperar el acceso"],
  ["/share", "Volver al envío"],
  ["/reglas", "Volver a las reglas de uso"],
  ["/privacidad", "Volver a Privacidad"],
  ["/terminos", "Volver a Términos de uso"]
]);

export function DocumentLink({ to, ...props }: Omit<NavLinkProps, "to" | "state"> & { to: DocumentPath }) {
  const { pathname, state } = useLocation();
  return <NavLink {...props} to={to} state={pathname === to ? state : { documentFrom: pathname }} />;
}

export function DocumentBackLink() {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const from = typeof state?.documentFrom === "string" ? state.documentFrom : "";
  const label = from === pathname ? undefined : returnLabels.get(from);

  return <Link className="rules-back" to={label ? from : "/"} onClick={(event) => {
    const plainClick = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
    if (label && plainClick) {
      event.preventDefault();
      void navigate(-1);
    }
  }}><BackIcon />{label ?? "Volver al inicio"}</Link>;
}
