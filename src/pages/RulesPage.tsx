import { useQuery } from "@tanstack/react-query";
import { sessionStore } from "../api/client";
import { roomsApi } from "../api/rooms";
import { AppFooter } from "../components/layout/AppFooter";
import { AppHeader } from "../components/layout/AppHeader";
import { DocumentBackLink } from "../components/layout/DocumentLinks";
import { LegalLinks } from "../components/layout/LegalLinks";
import { BoltIcon, ClockIcon, FileIcon, LockIcon, RulesIcon } from "../components/transfers/icons";
import { formatBytes } from "../lib/format";
import { ROOM_INACTIVITY_MINUTES, ROOM_TTL_MINUTES } from "../lib/retention";
import type { Room } from "../schemas/room";

export function RulesContent({ room }: { room?: Room | undefined } = {}) {
  const { data } = useQuery({ queryKey: ["room-capacity"], queryFn: roomsApi.capacity, enabled: !room && sessionStore.hasConfiguredWorker(), staleTime: 10_000 });
  const limits = room ?? data;
  const availability = data
    ? `Hay ${data.available} de ${data.maximum} plazas disponibles. Si se ocupan todas, espera a que se libere una.` : "";
  const lifetime = room ? Math.round((Date.parse(room.expiresAt) - Date.parse(room.createdAt)) / 60_000) : data?.lifetimeMinutes;
  const inactivity = limits?.inactivityMinutes ?? ROOM_INACTIVITY_MINUTES;
  const closure = lifetime && lifetime > 0
    ? `${room ? "Esta sala dura" : "Las salas nuevas duran"} hasta ${lifetime} min y se ${room ? "cierra" : "cierran"} tras ${inactivity} min sin actividad.`
    : "Cada sala tiene una duración máxima y puede cerrarse antes por inactividad. Al entrar verás el tiempo restante.";

  return <>
    <section className="rule-row">
      <h2><RulesIcon />Salas públicas</h2>
      <dl><dt>Acceso por código</dt><dd>Las salas son temporales y se entra con un código. Las personas con acceso pueden ver, enviar, descargar y eliminar contenido. Comparte el código solo con quienes quieras invitar.</dd>
        {availability && !room && <><dt>Disponibilidad</dt><dd>{availability}</dd></>}
        <dt>{room ? "Límites de esta sala" : "Límites de las salas nuevas"}</dt>
        <dd>{limits?.maxFileBytes && limits.maxBytes && limits.maxItems
          ? <><strong>{formatBytes(limits.maxFileBytes)} por archivo</strong>, <strong>{formatBytes(limits.maxBytes)} en total</strong> y <strong>{limits.maxItems} elementos</strong> simultáneos entre todos los participantes. Los textos y los archivos ocupan un lugar en ese límite, incluso mientras se prepara una carga.</>
          : "La pantalla de envío muestra el tamaño por archivo, el espacio total y la cantidad máxima de elementos de tu sala."}</dd></dl>
    </section>
    <section className="rule-row">
      <h2><ClockIcon />Duración y caducidad</h2>
      <dl><dt>Cierre de salas</dt><dd>{closure} Al cerrarse, el código y los envíos dejan de estar disponibles. Los límites se fijan al crear la sala.</dd>
        <dt>Caducidad de los envíos</dt><dd>Los textos y archivos de una sala tienen una caducidad fija de hasta {ROOM_TTL_MINUTES} min. Si la sala cierra antes, caducan con ella. En Transferencias privadas, abre los tres puntos y elige <strong>Editar caducidad</strong> para cambiar el plazo, anclar un envío o desanclarlo.</dd></dl>
    </section>
    <section className="rule-row">
      <h2><FileIcon />Enviar y recibir</h2>
      <dl><dt>Publicación</dt><dd>Adjunta los archivos y pulsa <strong>Enviar archivos</strong> cuando estén preparados. En Android puedes elegir Hopper desde el menú Compartir y seleccionar el destino. Para recibir el envío, abre esa misma sala o bandeja privada en el otro dispositivo.</dd>
        <dt>Portapapeles</dt><dd>Usa <strong>Pegar</strong> en Envío para insertar texto o preparar imágenes copiadas. Cuando el navegador pida permiso, autoriza la lectura o usa la opción de pegar del teclado.</dd>
        <dt>Descarga</dt><dd>Copia o descarga el contenido antes de que venza. Las copias descargadas permanecen en el dispositivo. Si un formato no se puede reproducir en el navegador, puedes descargar el archivo original.</dd></dl>
    </section>
    <section className="rule-row">
      <h2><LockIcon />Acceso privado</h2>
      <dl><dt>PIN de administrador</dt><dd>El PIN da acceso a la bandeja privada y a Administración. Usa ese acceso solo en dispositivos de confianza y cierra sesión en equipos compartidos.</dd>
        <dt>Contenido</dt><dd>Comparte archivos que tengas permiso de distribuir y reserva las salas públicas para material que puedas compartir con todos sus participantes.</dd></dl>
    </section>
    <section className="rule-row">
      <h2><BoltIcon />Supercarga</h2>
      <dl><dt>Modo exclusivo</dt><dd>Al activarlo, se eliminan las transferencias normales y se pausan nuevos envíos y salas mientras esté activo. Descarga lo que necesites antes de activarlo o de que termine la Supercarga.</dd></dl>
    </section>
  </>;
}

export function RulesPage() {
  const personal = sessionStore.hasPersonal();
  return <>
    <div className="document-shell document-shell-white">
      <AppHeader variant={personal ? "admin" : "simple"} />
      <main className="rules-main">
        <header className="rules-heading">
          <span className="rules-mark"><RulesIcon /></span>
          <h1>Reglas de uso</h1>
          <p>Cómo funcionan las salas, los envíos temporales y el acceso privado.</p>
        </header>
        <RulesContent />
        <div className="document-links">
          <DocumentBackLink />
          <LegalLinks />
        </div>
      </main>
    </div>
    <AppFooter />
  </>;
}
