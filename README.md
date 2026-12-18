<div align="center">

# Hopper

<br>

<img src="assets/favicon.png" alt="Icono de Hopper" width="120" align="center">

<!-- HOPPER_APP_URL_START -->
<p>
  <a href="https://hopper-transfer.pages.dev/">
    <img src="https://img.shields.io/badge/VER%20APLICACI%C3%93N%20WEB-202123?style=for-the-badge" alt="Ver aplicación web">
  </a>
</p>
<!-- HOPPER_APP_URL_END -->

<strong>Transferencia temporal de texto y archivos entre dispositivos.</strong>

</div>

<br>

Hopper es una PWA para mover contenido entre dispositivos desde un espacio privado protegido por PIN o mediante salas públicas temporales. Permite compartir texto y archivos, controlar cuánto tiempo permanece disponible cada elemento, recuperar el acceso por correo y recibir contenido desde aplicaciones compatibles con Web Share Target.

## Características

- Transferir texto, código, imágenes, documentos, ZIPs, audio y otros archivos.
- Proteger Mi espacio con un PIN de cuatro dígitos y recuperación por correo.
- Elegir expiración de 5, 15 o 30 minutos, 1 hora, 6 horas, 1 día o conservar contenido indefinidamente.
- Crear salas públicas con códigos independientes. Por defecto hay tres plazas simultáneas y cada sala dura hasta 10 minutos, con cierre tras 5 minutos sin actividad.
- Admitir archivos de hasta 512 MB en Mi espacio y, por defecto, 256 MB por archivo dentro de una sala.
- Subir archivos directamente a Backblaze B2 con cola, progreso, cancelación y reintentos seguros.
- Seleccionar varios archivos y descargarlos juntos en un ZIP generado localmente.
- Ver imágenes, PDF, texto y Markdown y reproducir audio y video compatibles con el navegador.
- Elegir una carpeta de descargas para Hopper cuando el navegador admite File System Access, con descarga normal como alternativa.
- Instalar Hopper como PWA y recibir contenido mediante Web Share Target.
- Consultar la salud y el uso del servicio desde Administración y ajustar las plazas, la duración, la inactividad y las cuotas de las salas públicas.

## Tecnologías

- React + TypeScript
- Vite
- Cloudflare Pages
- Cloudflare Workers
- Cloudflare D1
- Backblaze B2
- Resend

## Autor y licencia

[Renzo Fernando Mosquera Daza](https://github.com/RenzoFernando)

© 2026 — Renzo Fernando Mosquera Daza

Licencia MIT.
