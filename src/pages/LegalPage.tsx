import type { ReactNode } from "react";
import { sessionStore } from "../api/client";
import { AppFooter } from "../components/layout/AppFooter";
import { AppHeader } from "../components/layout/AppHeader";
import { DocumentBackLink, DocumentLink } from "../components/layout/DocumentLinks";
import { LockIcon, RulesIcon } from "../components/transfers/icons";

const supportEmail = "renzofernando.md@gmail.com";

function ContactLink() {
  return <a href={`mailto:${supportEmail}`}>{supportEmail}</a>;
}

function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="legal-section"><h2>{title}</h2>{children}</section>;
}

function PrivacyNotice() {
  return <>
    <LegalSection title="Responsable y contacto">
      <p>Hopper es un proyecto personal de Renzo Fernando Mosquera Daza, operado desde Colombia y abierto al público. El operador gestiona el tratamiento de los datos necesarios para prestar y proteger el servicio. El canal para consultas y reclamos de privacidad es <ContactLink />.</p>
    </LegalSection>
    <LegalSection title="Qué información se trata y para qué">
      <ul>
        <li><strong>Transferencias.</strong> El texto o archivo que envías, el nombre y tamaño del archivo y los datos de la sala, publicación y caducidad se usan para recibir el contenido, ponerlo a disposición de los destinatarios y retirarlo cuando corresponda.</li>
        <li><strong>Acceso y seguridad.</strong> Hopper usa datos técnicos como la dirección IP, el país aproximado, el navegador y los intentos de acceso para proteger el servicio y aplicar límites de uso. La recuperación del PIN usa el correo de administración configurado. El mensaje de recuperación puede incluir la IP y el país de la solicitud.</li>
        <li><strong>Datos en el dispositivo.</strong> El navegador guarda la sesión y, según lo que uses, puede guardar el código de sala, los envíos pendientes de confirmar o el permiso para una carpeta de descargas. Hopper accede al portapapeles cuando usas Copiar o Pegar y el navegador lo permite.</li>
      </ul>
    </LegalSection>
    <LegalSection title="Quién puede acceder y dónde se procesa">
      <p>Quien tenga el código o QR de una sala puede acceder al contenido y copiarlo, descargarlo o eliminarlo. La bandeja privada requiere una sesión de administración. Hopper utiliza HTTPS, sesiones firmadas y enlaces de archivo con vigencia limitada. La infraestructura procesa el contenido para efectuar la transferencia, por lo que el servicio no ofrece cifrado de extremo a extremo.</p>
      <p>Cloudflare aloja la aplicación, ejecuta la API y presta la base de datos D1. Backblaze B2 almacena los archivos en un depósito privado configurado en EE. UU. Resend interviene cuando se envía un correo de recuperación. Estos proveedores pueden procesar datos fuera de Colombia.</p>
    </LegalSection>
    <LegalSection title="Disponibilidad y conservación">
      <p>El contenido deja de estar disponible al caducar, al eliminarse o, en una sala, cuando esta cierra. La limpieza del almacenamiento se realiza por separado. Los envíos anclados en la bandeja privada permanecen disponibles hasta que se eliminen o se desanclen y caduquen. Las copias descargadas siguen en los dispositivos de quienes las guardaron.</p>
      <p>La aplicación no aplica el plazo de los envíos al historial técnico de seguridad ni a los registros de recuperación. Esos registros se usan para atender incidentes y mantener el control de acceso. Los envíos pendientes guardados en el navegador se gestionan por separado.</p>
    </LegalSection>
    <LegalSection title="Tus derechos y cómo ejercerlos">
      <p>Puedes consultar los datos que Hopper trate sobre ti, pedir que se actualicen o corrijan, conocer su uso y solicitar prueba de la autorización cuando proceda. También puedes solicitar la supresión de los datos o revocar tu autorización en los casos previstos por la ley.</p>
      <p>Escribe a <ContactLink /> con tu nombre, una forma de responderte y la descripción de la consulta o reclamo. Si es indispensable, el operador podrá pedir información adicional para confirmar tu identidad. Evita incluir tu PIN, códigos de salas activas o archivos transferidos. Agotado el trámite de consulta o reclamo, puedes acudir a la Superintendencia de Industria y Comercio. <a href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981">Ley 1581 de 2012</a>.</p>
    </LegalSection>
  </>;
}

function TermsOfUse() {
  return <>
    <LegalSection title="Alcance del servicio">
      <p>Hopper es un proyecto personal con acceso público a salas temporales para transferir texto y archivos. La disponibilidad, el tamaño, la cantidad de elementos y la duración de una sala dependen de su configuración. Cada sala muestra sus límites de envío. <DocumentLink to="/reglas">Consulta las reglas de uso</DocumentLink>.</p>
      <p>La bandeja privada y la administración se reservan para las personas autorizadas. El modo Supercarga es exclusivo de Administración y, al activarse, puede eliminar las transferencias temporales y suspender el acceso a las salas.</p>
    </LegalSection>
    <LegalSection title="Responsabilidad al compartir">
      <p>Cada participante es responsable de los archivos y textos que decide compartir, del permiso para hacerlo y de las copias que descarga o redistribuye. Comparte el código solo con las personas invitadas. Si alguien obtiene el código, podrá realizar las acciones disponibles para los participantes de la sala.</p>
      <p>Usa Hopper de forma lícita y respetando la privacidad y los derechos de terceros. Evita compartir datos personales ajenos sin autorización o fundamento legal. Está prohibido usar el servicio para distribuir contenido ilícito o programas maliciosos o para interferir con el acceso de otras personas. El operador puede restringir el acceso o retirar envíos para proteger el servicio o atender una obligación legal.</p>
    </LegalSection>
    <LegalSection title="Caducidad, copias y disponibilidad">
      <p>Hopper es un medio de transferencia temporal. Guarda los originales y descarga lo que necesites antes de que cierre la sala o caduque el envío. El servicio puede interrumpirse por mantenimiento, fallos de los proveedores o límites de almacenamiento y seguridad.</p>
      <p>Los derechos y responsabilidades irrenunciables conforme a la ley aplicable prevalecen sobre estos términos.</p>
    </LegalSection>
    <LegalSection title="Consultas y privacidad">
      <p>Para preguntas sobre estos términos, escribe a <ContactLink />. El <DocumentLink to="/privacidad">aviso de privacidad</DocumentLink> describe el tratamiento de datos y el canal de atención.</p>
    </LegalSection>
  </>;
}

export function LegalPage({ kind }: { kind: "privacy" | "terms" }) {
  const privacy = kind === "privacy";
  return <>
    <div className="document-shell document-shell-white">
      <AppHeader variant={sessionStore.hasPersonal() ? "admin" : "simple"} />
      <main className="rules-main legal-main">
        <header className="rules-heading">
          <span className="rules-mark">{privacy ? <LockIcon /> : <RulesIcon />}</span>
          <h1>{privacy ? "Aviso de privacidad" : "Términos de uso"}</h1>
          <p>Versión del 17 de diciembre de 2026</p>
        </header>
        {privacy ? <PrivacyNotice /> : <TermsOfUse />}
        <nav className="document-links" aria-label="Documentos relacionados">
          <DocumentBackLink />
          {privacy && <DocumentLink to="/terminos">Términos de uso</DocumentLink>}
        </nav>
      </main>
    </div>
    <AppFooter />
  </>;
}
