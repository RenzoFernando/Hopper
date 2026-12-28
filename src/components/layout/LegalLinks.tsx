import { DocumentLink } from "./DocumentLinks";

export function LegalLinks({ newTab = false, includeGuide = false }: { newTab?: boolean; includeGuide?: boolean }) {
  const target = newTab ? "_blank" : undefined;
  const rel = newTab ? "noopener noreferrer" : undefined;
  return <nav className="legal-links" aria-label={includeGuide ? "Ayuda e información legal" : "Información legal"}>
    <DocumentLink to="/privacidad" target={target} rel={rel}>Privacidad</DocumentLink>
    <DocumentLink to="/terminos" target={target} rel={rel}>Términos de uso</DocumentLink>
    {includeGuide && <DocumentLink to="/reglas" target={target} rel={rel}>Manual de usuario</DocumentLink>}
  </nav>;
}
