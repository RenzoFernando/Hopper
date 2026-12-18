import { Link } from "react-router-dom";

export function LegalLinks({ newTab = false }: { newTab?: boolean }) {
  const target = newTab ? "_blank" : undefined;
  return <nav className="legal-links" aria-label="Información legal">
    <Link to="/privacidad" target={target} rel={newTab ? "noopener noreferrer" : undefined}>Privacidad</Link>
    <Link to="/terminos" target={target} rel={newTab ? "noopener noreferrer" : undefined}>Términos de uso</Link>
  </nav>;
}

export function AppFooter({ showLegal = false }: { showLegal?: boolean } = {}) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="project-footer">
      <p>
        <a href="https://github.com/RenzoFernando/Hopper" target="_blank" rel="noopener noreferrer">
          <strong>Hopper</strong>
        </a>
        <span> — Transferencia temporal de texto y archivos</span>
      </p>
      <p>© {currentYear} — Renzo Fernando Mosquera Daza</p>
      {showLegal && <LegalLinks />}
    </footer>
  );
}
