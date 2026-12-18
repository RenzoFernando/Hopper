import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { sessionStore } from "../api/client";
import { roomsApi } from "../api/rooms";
import { AppFooter } from "../components/layout/AppFooter";
import { AppHeader } from "../components/layout/AppHeader";
import { BoltIcon, ClockIcon, FileIcon, LockIcon, RulesIcon } from "../components/transfers/icons";
import { ROOM_INACTIVITY_MINUTES, ROOM_TTL_MINUTES } from "../lib/retention";

export function RulesContent() {
  const { data } = useQuery({ queryKey: ["room-capacity"], queryFn: roomsApi.capacity, enabled: sessionStore.hasConfiguredWorker(), staleTime: 10_000 });
  const availability = data
    ? `Hay ${data.available} de ${data.maximum} plazas disponibles. Si se ocupan todas, espera a que se libere una.`
    : "En Inicio puedes consultar las plazas disponibles antes de crear una sala.";
  const closure = data
    ? `Las salas nuevas duran hasta ${data.lifetimeMinutes ?? ROOM_TTL_MINUTES} minutos y se cierran tras ${data.inactivityMinutes ?? ROOM_INACTIVITY_MINUTES} minutos sin actividad. Los límites vigentes al crear la sala se mantienen durante esa sesión.`
    : "Cada sala tiene un tiempo máximo y también se cierra tras un período de inactividad. Al entrar verás el tiempo restante.";

  return <>
    <section className="rule-row">
      <h2><RulesIcon />Salas públicas</h2>
      <dl><dt>Acceso por código</dt><dd>Crea una sala o entra con su código. Las personas con acceso pueden ver, enviar, descargar y eliminar contenido de la sala. Comparte el código solo con quienes quieras invitar.</dd>
        <dt>Disponibilidad</dt><dd>{availability}</dd></dl>
    </section>
    <section className="rule-row">
      <h2><ClockIcon />Duración y caducidad</h2>
      <dl><dt>Cierre de salas</dt><dd>{closure} Al cerrarse, el código y los envíos dejan de estar disponibles.</dd>
        <dt>Caducidad de los envíos</dt><dd>En una sala, cada envío dura hasta {ROOM_TTL_MINUTES} minutos o hasta que cierre la sala, lo que ocurra primero. En Transferencias, abre los tres puntos y elige <strong>Editar caducidad</strong>. Puedes anclar el envío o elegir una duración para desanclarlo y empezar una nueva cuenta regresiva.</dd></dl>
    </section>
    <section className="rule-row">
      <h2><FileIcon />Enviar y recibir</h2>
      <dl><dt>Publicación</dt><dd>Adjunta los archivos y pulsa <strong>Enviar archivos</strong> cuando estén preparados. En Android puedes elegir Hopper desde el menú Compartir y seleccionar el destino. Para recibir el envío, abre esa misma sala o bandeja privada en el otro dispositivo.</dd>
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
        <Link className="rules-back" to={personal ? "/space" : "/"}>{personal ? "Volver a Transferencias" : "Volver al inicio"}</Link>
      </main>
    </div>
    <AppFooter />
  </>;
}
