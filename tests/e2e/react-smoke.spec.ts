import { expect, test, type Page, type Route } from "@playwright/test";

const nowIso = "2026-09-10T04:00:00.000Z";
const laterIso = "2099-09-10T04:05:00.000Z";
const roomId = "11111111-1111-4111-8111-111111111111";
const itemId = "22222222-2222-4222-8222-222222222222";
const uploadId = "33333333-3333-4333-8333-333333333333";

function room(code = "AB-1234") {
  return {
    id: roomId,
    status: "active",
    version: 1,
    createdAt: nowIso,
    expiresAt: laterIso,
    closedAt: null,
    maxBytes: 536870912,
    maxFileBytes: 268435456,
    maxItems: 25,
    usedBytes: 0,
    itemCount: 0,
    lastActivityAt: nowIso,
    code
  };
}

function textItem(content = "Texto desde React") {
  return {
    id: itemId,
    type: "text",
    status: "ready",
    content,
    createdAt: nowIso,
    expiresAt: laterIso,
    ttlMinutes: 5
  };
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "authorization,content-type"
};

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: corsHeaders,
    body: JSON.stringify(body)
  });
}

async function installApiMock(page: Page) {
  let personalItems: Array<Record<string, unknown>> = [];
  let roomItems: Array<Record<string, unknown>> = [];

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    if (method === "OPTIONS") {
      return route.fulfill({ status: 204, headers: corsHeaders });
    }

    if (path === "/api/security/status") return json(route, { ok: true, locked: false, remainingAttempts: 5 });
    if (path === "/api/rooms/capacity") return json(route, { ok: true, active: 0, maximum: 3, available: 3 });
    if (path === "/api/auth/login" && method === "POST") return json(route, { ok: true, status: "authorized", remainingAttempts: 5, token: "personal-token", expiresIn: 3600 });
    if (path === "/api/recovery/request" && method === "POST") return json(route, { ok: true, status: "sent" });

    if (path === "/api/items" && method === "GET") return json(route, { ok: true, items: personalItems, serverTime: nowIso });
    if (path === "/api/items/text" && method === "POST") {
      const payload = request.postDataJSON() as { content?: string };
      const item = textItem(payload.content || "");
      personalItems = [item, ...personalItems];
      return json(route, { ok: true, item }, 201);
    }
    if (path === "/api/uploads/init" && method === "POST") return json(route, { ok: true, upload: { id: uploadId, uploadUrl: "https://storage.test/upload", name: "prueba.txt", size: 5, mimeType: "text/plain" } }, 201);
    if (path === `/api/uploads/${uploadId}/complete` && method === "POST") {
      const item = { ...textItem(""), id: uploadId, type: "file" as const, name: "prueba.txt", size: 5, mimeType: "text/plain", previewable: false, audio: false };
      personalItems = [item, ...personalItems];
      return json(route, { ok: true, item });
    }
    if (path === `/api/uploads/${uploadId}/cancel`) return json(route, { ok: true });

    if (path === "/api/rooms" && method === "POST") return json(route, { ok: true, room: room(), code: "AB-1234", token: "room-token", expiresIn: 3600 }, 201);
    if (path === "/api/rooms/join" && method === "POST") return json(route, { ok: true, room: room(), token: "room-token", expiresIn: 3600 });
    if (path === "/api/room/status") return json(route, { ok: true, room: room(), serverTime: nowIso });
    if (path === "/api/room/activity" && method === "POST") return json(route, { ok: true, room: room() });
    if (path === "/api/room/items" && method === "GET") return json(route, { ok: true, items: roomItems, room: room(), serverTime: nowIso });
    if (path === "/api/room/items/text" && method === "POST") {
      const payload = request.postDataJSON() as { content?: string };
      const item = { ...textItem(payload.content || ""), ttlMinutes: 10 };
      roomItems = [item, ...roomItems];
      return json(route, { ok: true, item }, 201);
    }

    if (path === "/api/admin/usage") return json(route, {
      ok: true,
      storage: { estimatedBytes: 1024, activeBytes: 1024, orphanBytes: 0, referenceBytes: 10737418240, freeEstimatedBytes: 10737417216, warningBytes: 8589934592, internalLimitBytes: 9663676416, warning: false, blocked: false },
      today: { uploadsCount: 1, uploadBytes: 1024, deletedBytes: 0, failedUploads: 0, cleanupFailures: 0 },
      last7Days: { uploadsCount: 1, uploadBytes: 1024, deletedBytes: 0, failedUploads: 0, cleanupFailures: 0 },
      rooms: { active: 1, maximum: 3 },
      limits: { maxFileBytes: 536870912, storageReferenceBytes: 10737418240, storageWarningBytes: 8589934592, storageInternalLimitBytes: 9663676416, maxRooms: 3, roomMaxTtlMinutes: 10, roomLifetimeMinutes: 10, roomInactivityMinutes: 5, roomMaxFileBytes: 268435456, roomMaxBytes: 536870912, roomMaxItems: 25, activeItems: 1, pendingUploads: 0, cleanupFailures: 0, orphanItems: 0, missingItems: 0 }
    });
    if (path === "/api/admin/health") return json(route, { ok: true, health: { worker: { ok: true }, d1: { ok: true, latencyMs: 1 }, b2: { ok: true, error: null }, b2Signing: { ok: true }, resend: { ok: true, configured: true }, cleanup: { ok: true, lastCleanupAt: nowIso, failures: 0 }, reconcile: { lastReconcileAt: nowIso, orphanCount: 0, orphanBytes: 0, missingCount: 0 } } });
    if (path === "/api/admin/rooms") return json(route, { ok: true, rooms: [room()] });
    if (path === "/api/admin/cleanup" && method === "POST") return json(route, { ok: true, items: { deleted: 0 } });
    if (path === "/api/admin/reconcile-storage" && method === "POST") return json(route, { ok: true, orphanDeleted: 0 });
    if (path === "/api/admin/statistics" && method === "DELETE") return json(route, { ok: true });
    if (path === "/api/admin/pin" && method === "POST") return json(route, { ok: true, status: "updated" });
    if (path === "/api/admin/reset-system" && method === "POST") return json(route, { ok: true, status: "reset" });
    if (path === `/api/admin/rooms/${roomId}/session` && method === "POST") return json(route, { ok: true, room: room(), token: "room-token", expiresIn: 3600 });

    if (path === "/api/recovery/verify" && method === "POST") return json(route, { ok: true, status: "valid" });
    if (path === "/api/recovery/reset" && method === "POST") return json(route, { ok: true, status: "updated" });

    return json(route, { ok: false, code: "unmocked", message: `${method} ${path}` }, 500);
  });

  await page.route("https://storage.test/**", (route) => {
    if (route.request().method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: corsHeaders });
    }
    return route.fulfill({ status: 200, headers: corsHeaders, body: "" });
  });
}

async function seedPersonalSession(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("hopper-session-v1", JSON.stringify({ token: "personal-token", expiresAt: Date.now() + 3_600_000 }));
  });
}

test("login, texto, archivo y logout funcionan en React", async ({ page }) => {
  await installApiMock(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Desbloquear" })).toHaveCount(0);
  await page.locator("#pin-input").fill("1234");
  await expect(page).toHaveURL(/\/space$/);
  await expect(page.locator("#workspace-screen")).toBeVisible();
  await expect(page.locator("#ttl-select option")).toHaveText(["5 min", "15 min", "30 min", "1 hora", "6 horas", "12 horas", "1 día", "Anclado"]);

  await page.locator("#text-input").fill("Texto desde React");
  await page.locator("#send-button").click();
  await expect(page.locator("#item-list")).toContainText("Texto desde React");

  await page.locator("#file-input").setInputFiles({ name: "prueba.txt", mimeType: "text/plain", buffer: Buffer.from("hola") });
  await expect(page.locator(".selected-file-status")).toContainText("100% · Preparado");
  await expect(page.locator("#item-list")).not.toContainText("prueba.txt");
  await page.locator("#ttl-select").selectOption("15");
  const completionRequest = page.waitForRequest((request) => request.url().includes(`/api/uploads/${uploadId}/complete`) && request.method() === "POST");
  await page.locator("#send-files-button").click();
  expect((await completionRequest).postDataJSON()).toEqual({ ttlMinutes: 15 });
  await expect(page.locator("#item-list")).toContainText("prueba.txt");
  await expect(page.getByRole("heading", { name: "Bandeja" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Descargar TXT" })).toBeHidden();
  await page.getByLabel("Más acciones para texto").click();
  await expect(page.getByRole("button", { name: "Descargar TXT" })).toBeVisible();

  await page.locator("#logout-button").click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("#auth-screen")).toBeVisible();
});


test("los textos admiten selección y descarga como TXT", async ({ page }) => {
  await seedPersonalSession(page);
  await installApiMock(page);
  await page.goto("/space");
  await page.locator("#text-input").fill("Contenido temporal de prueba");
  await page.locator("#send-button").click();
  await expect(page.locator("#item-list")).toContainText("Contenido temporal de prueba");
  await page.locator(".bulk-select-all input").check();
  await expect(page.getByRole("button", { name: /Descargar selección \(1\)/ })).toBeVisible();
  await page.getByLabel("Más acciones para texto").click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar TXT" }).click();
  expect((await downloadPromise).suggestedFilename()).toMatch(/\.txt$/);
});

test("el compositor alterna formatos, conserva el borrador y muestra la caducidad en el menú", async ({ page }) => {
  await seedPersonalSession(page);
  await installApiMock(page);
  await page.goto("/space");
  const text = page.locator("#text-input");
  await text.fill("Control de tiempo");
  await page.getByRole("button", { name: "Archivos", exact: true }).click();
  await expect(page.getByRole("button", { name: "Elegir archivos" })).toBeVisible();
  await expect(text).toBeHidden();
  await page.getByRole("button", { name: "Texto", exact: true }).click();
  await expect(text).toHaveValue("Control de tiempo");
  await page.getByRole("button", { name: "Enviar texto" }).click();
  await expect(page.locator(".expiry-countdown svg")).toBeVisible();
  const row = page.locator(".item-card").filter({ hasText: "Control de tiempo" });
  const rowHeight = await row.evaluate((element: HTMLElement) => element.offsetHeight);
  await row.getByLabel("Más acciones para texto").click();
  await expect(row.getByText("Editar caducidad", { exact: true })).toBeVisible();
  await expect(row.getByLabel("Editar tiempo de expiración")).toBeVisible();
  expect(await row.evaluate((element: HTMLElement) => element.offsetHeight)).toBe(rowHeight);
  await page.keyboard.press("Escape");
  await expect(row.getByLabel("Editar tiempo de expiración")).toBeHidden();
  await row.locator(".expiry-countdown").click();
  await expect(row.getByLabel("Editar tiempo de expiración")).toBeHidden();
});

test("crear y entrar a una sala conserva el flujo legado", async ({ page }) => {
  await installApiMock(page);
  await page.goto("/");
  await expect(page.locator("#public-create-room")).toBeEnabled();
  await page.locator("#public-create-room").click();
  await expect(page.locator("#room-created-dialog")).toBeVisible();
  await expect(page.locator("#room-created-code")).toHaveText("AB-1234");
  await page.locator("#room-created-close").click();

  await page.locator("#public-room-code").fill("ab1234");
  await page.locator("#public-room-join").click();
  await expect(page).toHaveURL(/\/room\/AB-1234$/);
  await expect(page.locator("#workspace-screen")).toBeVisible();
  await expect(page.locator("#room-name")).toHaveText("Sala AB-1234");
  const limits = page.getByLabel("Límites de envío");
  await expect(limits).toContainText("256 MB por archivo");
  await expect(limits).toContainText("512 MB en total");
  await expect(limits).toContainText("25 elementos entre todos");
  await expect(page.locator("#ttl-select")).toHaveCount(0);
  await expect(page.locator("#room-expiry")).toContainText("Cierra en");
  await expect(page.getByText("Hasta 10 min", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Archivos", exact: true }).click();
  await expect(page.getByText("256 MB por archivo", { exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: "Texto", exact: true }).click();

  await page.locator("#text-input").fill("Texto en sala");
  await page.getByRole("button", { name: "Reglas de uso" }).click();
  const rules = page.getByRole("dialog", { name: "Reglas de uso" });
  await expect(rules).toBeVisible();
  await expect(rules).toContainText("512 MB en total");
  await expect(rules).toContainText("caducidad fija de hasta 10 min");
  await expect(rules.getByRole("link", { name: "Privacidad" })).toHaveAttribute("target", "_blank");
  await rules.getByRole("button", { name: "Volver a la sala" }).click();
  await expect(page).toHaveURL(/\/room\/AB-1234$/);
  await expect(page.locator("#text-input")).toHaveValue("Texto en sala");
  await page.locator("#send-button").click();
  await expect(page.locator("#item-list")).toContainText("Texto en sala");
});

test("el código sigue disponible si el navegador bloquea la copia", async ({ page }) => {
  await installApiMock(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new DOMException("Clipboard denied", "NotAllowedError")) } });
    document.execCommand = () => false;
  });
  await page.goto("/room/AB-1234");
  await page.getByRole("button", { name: "Copiar código", exact: true }).click();
  const fallback = page.getByRole("textbox", { name: "Copia este código" });
  await expect(fallback).toHaveValue("AB-1234");
  await expect(fallback).toBeFocused();
  await expect.poll(() => fallback.evaluate((element: HTMLInputElement) => element.selectionEnd)).toBe(7);
});

test("Privacidad, Términos y Manual regresan a la página de origen", async ({ page }) => {
  await installApiMock(page);
  await seedPersonalSession(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Privacidad", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Aviso de privacidad" })).toBeVisible();
  await expect(page.getByRole("link", { name: "renzofernando.md@gmail.com" }).first()).toHaveAttribute("href", "mailto:renzofernando.md@gmail.com");
  await page.getByRole("link", { name: "Términos de uso", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Términos de uso", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Responsabilidad al compartir" })).toBeVisible();
  await page.getByRole("link", { name: "Volver a Privacidad" }).click();
  await expect(page).toHaveURL(/\/privacidad$/);
  await page.reload();
  await page.getByRole("link", { name: "Volver al inicio", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.getByRole("link", { name: "Términos de uso", exact: true }).click();
  await page.getByRole("link", { name: "Volver al inicio", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.getByRole("link", { name: "Manual de usuario", exact: true }).click();
  await page.getByRole("link", { name: "Volver al inicio", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/space");
  await page.getByRole("link", { name: "Reglas de uso", exact: true }).click();
  await page.getByRole("link", { name: "Volver a Transferencias", exact: true }).click();
  await expect(page).toHaveURL(/\/space$/);

  await page.goto("/privacidad");
  await page.getByRole("link", { name: "Volver al inicio", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("Pegar inserta texto en el borrador y prepara imágenes sin publicarlas", async ({ page }) => {
  await seedPersonalSession(page);
  await installApiMock(page);
  await page.addInitScript(() => {
    let reads = 0;
    Object.defineProperty(navigator, "clipboard", {
      value: {
        read: async () => {
          reads += 1;
          if (reads === 1) return [new ClipboardItem({ "text/plain": new Blob(["Hopper"]) })];
          if (reads === 2) return [new ClipboardItem({ "image/png": new Blob(["image"], { type: "image/png" }) })];
          throw new DOMException("Clipboard access was denied", "NotAllowedError");
        }
      }
    });
  });
  await page.goto("/space");
  const input = page.locator("#text-input");
  await input.fill("Hola, mundo");
  await input.evaluate((element: HTMLTextAreaElement) => element.setSelectionRange(6, 11));
  const paste = page.getByRole("button", { name: "Pegar desde el portapapeles" });
  await paste.click();
  await expect(input).toHaveValue("Hola, Hopper");
  await paste.click();
  await expect(page.locator("#selected-files")).toContainText("Imagen pegada.png");
  await expect(page.locator("#item-list")).not.toContainText("Imagen pegada.png");
  await paste.click();
  await expect(input).toBeFocused();
  await expect(page.locator(".clipboard-message")).toContainText("Ctrl+V");
  await expect(input).toHaveValue("Hola, Hopper");
});

test("Administración carga datos y ejecuta mantenimiento", async ({ page }) => {
  await seedPersonalSession(page);
  await installApiMock(page);
  await page.goto("/admin");
  await expect(page.locator("#usage-storage")).not.toHaveText("—");
  await expect(page.locator("#admin-room-count")).toHaveText("1 / 3");
  await expect(page.getByRole("link", { name: "Transferencias", exact: true })).toHaveAttribute("href", "/space");
  await expect(page.locator("#admin-logout-button")).toBeVisible();

  await page.locator("#cleanup-button").click();
  await expect(page.locator("#toast-region")).toContainText("Limpieza completada");

  await page.locator("#delete-stats-button").click();
  await expect(page.locator("#admin-reauth-dialog")).toBeVisible();
  await page.locator("#admin-reauth-pin").fill("1234");
  const statisticsRequest = page.waitForRequest((request) => request.url().endsWith("/api/admin/statistics") && request.method() === "DELETE");
  await page.locator("#admin-reauth-submit").click();
  const deleteRequest = await statisticsRequest;
  expect(deleteRequest.postDataJSON()).toEqual({ currentPin: "1234", confirmation: "DELETE_STATISTICS" });
  await expect(page.locator("#admin-reauth-dialog")).toBeHidden();

  await page.locator("#change-pin-button").click();
  await expect(page.locator("#change-pin-dialog")).toBeVisible();
  await page.locator("#change-pin-current").fill("1234");
  await page.locator("#change-pin-new").fill("4321");
  await page.locator("#change-pin-confirm").fill("4321");
  const pinRequest = page.waitForRequest((request) => request.url().endsWith("/api/admin/pin") && request.method() === "POST");
  await page.locator("#change-pin-submit").click();
  const request = await pinRequest;
  expect(request.postDataJSON()).toEqual({ currentPin: "1234", pin: "4321", confirmation: "4321" });
  await expect(page).toHaveURL(/\/$/);
});


test("Administración permite cerrar la sesión directamente", async ({ page }) => {
  await seedPersonalSession(page);
  await installApiMock(page);
  await page.goto("/admin");
  await page.locator("#admin-logout-button").click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("#auth-screen")).toBeVisible();
  const session = await page.evaluate(() => localStorage.getItem("hopper-session-v1"));
  expect(session).toBeNull();
});

test("carga exclusiva no ofrece borrado si el Worker aún no tiene la ruta", async ({ page }) => {
  await seedPersonalSession(page);
  await installApiMock(page);
  await page.route("**/api/admin/super/status", (route) => json(route, { ok: false, code: "not-found", message: "Ruta no encontrada." }, 404));
  await page.goto("/admin/super");
  await expect(page.getByRole("heading", { name: "Supercarga" })).toBeVisible();
  await expect(page.getByText("La API de supercarga no está desplegada.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Vaciar y activar" })).toHaveCount(0);
  await expect(page.getByText("No disponible", { exact: true })).toBeVisible();
});

test("carga exclusiva permite ver la preparación solo con API comprobada", async ({ page }) => {
  await seedPersonalSession(page);
  await installApiMock(page);
  await page.route("**/api/admin/super/status", (route) => json(route, {
    ok: true, active: false, status: "inactive", expiresAt: null,
    limitBytes: 10 * 1024 * 1024 * 1024, files: []
  }));
  await page.goto("/admin/super");
  await expect(page.getByText("Inactiva", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Vaciar y activar" })).toBeDisabled();
  await expect(page.getByRole("option", { name: "12 horas" })).toHaveCount(1);
});

test("Supercarga comparte el checkbox visual y evita recargas completas al navegar", async ({ page }) => {
  await seedPersonalSession(page);
  await installApiMock(page);
  await page.route("**/api/admin/super/status", route => json(route, {
    ok: true, active: false, status: "inactive", expiresAt: null, limitBytes: 10_000_000_000, files: []
  }));
  await page.goto("/admin/super");
  const checkbox = page.locator(".super-confirm input[type=checkbox]");
  await expect(checkbox).toBeVisible();
  await expect(checkbox).toHaveCSS("appearance", "none");
  await checkbox.check();
  await expect(checkbox).toBeChecked();
  await expect(page.getByText("Inactiva", { exact: true })).toBeVisible();

  await page.evaluate(() => { (window as typeof window & { __hopperNavMarker?: boolean }).__hopperNavMarker = true; });
  await page.getByRole("link", { name: "Transferencias" }).click();
  await expect(page).toHaveURL(/\/space$/);
  expect(await page.evaluate(() => (window as typeof window & { __hopperNavMarker?: boolean }).__hopperNavMarker)).toBe(true);
});

test("Supercarga renueva duración y descarga sin abrir pestaña vacía", async ({ page, context }) => {
  await seedPersonalSession(page);
  await installApiMock(page);
  let expiresAt = "2099-09-10T04:05:00.000Z";
  const files = [{ id: uploadId, name: "prueba.zip", size: 1024, status: "ready", mime_type: "application/zip", created_at: nowIso }];
  await page.route("**/api/admin/super/status", route => json(route, {
    ok: true, active: true, status: "active", expiresAt,
    limitBytes: 10_000_000_000, files
  }));
  await page.route("**/api/admin/super/extend", route => {
    expect(route.request().postDataJSON().durationMinutes).toBe(720);
    expiresAt = "2099-09-10T12:05:00.000Z";
    return json(route, { ok: true, active: true, status: "active", expiresAt, limitBytes: 10_000_000_000 });
  });
  await page.route(`**/api/admin/super/uploads/${uploadId}/url`, route => json(route, { ok: true, url: "https://storage.test/archivo.zip", name: "prueba.zip" }));
  await page.goto("/admin/super");
  await expect(page.getByRole("heading", { name: "Supercarga" })).toBeVisible();
  await expect(page.getByText("10 GB en total")).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Porcentaje de capacidad ocupada" })).toHaveCount(1);
  await page.getByLabel("Nuevo tiempo").selectOption("720");
  await page.getByRole("button", { name: "Actualizar tiempo" }).click();
  await expect(page.getByText("Duración actualizada.")).toBeVisible();
  const before = context.pages().length;
  await page.getByRole("button", { name: "Descargar" }).click();
  await expect(page.locator('iframe[src="https://storage.test/archivo.zip"]')).toHaveCount(1);
  expect(context.pages().length).toBe(before);
  await page.getByLabel("PIN actual").fill("1234");
  await page.getByRole("button", { name: "Finalizar y liberar" }).first().click();
  await expect(page.getByRole("dialog", { name: "Finalizar Supercarga" })).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Supercarga inicia sesión automáticamente al completar los cuatro dígitos", async ({ page }) => {
  await installApiMock(page);
  await page.route("**/api/admin/super/status", route => json(route, {
    ok: true, active: false, status: "inactive", expiresAt: null,
    limitBytes: 10_000_000_000, files: []
  }));
  await page.goto("/admin/super");
  await expect(page.getByLabel("PIN", { exact: true })).toBeVisible();
  await page.locator("#super-login-pin").fill("1234");
  await expect(page.getByText("Inactiva", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar" })).toHaveCount(0);
});

test("recuperación verifica, limpia el hash y actualiza el PIN", async ({ page }) => {
  await installApiMock(page);
  await page.goto("/recover#token-de-prueba");
  await expect(page).toHaveURL(/\/recover$/);
  await expect(page.locator("#recovery-form")).toBeVisible();
  await page.locator("#new-pin").fill("2468");
  await page.locator("#confirm-pin").fill("2468");
  await page.locator("#recovery-submit").click();
  await expect(page.locator("#recovery-result-title")).toHaveText("PIN actualizado");
});




test("los enlaces de navegación cambian también la pantalla y los textos HTTP(S) se abren como enlaces", async ({ page }) => {
  await seedPersonalSession(page);
  await installApiMock(page);
  await page.goto("/space");
  await expect(page.locator("#workspace-screen")).toBeVisible();

  // La navegación debe conservar la SPA y terminar de montar la ruta lazy.
  await page.evaluate(() => { (window as typeof window & { __hopperNavMarker?: string }).__hopperNavMarker = "spa"; });
  await page.getByRole("link", { name: "Administración", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.locator("main.admin-main")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Administración", exact: true })).toBeVisible();
  await expect(page.locator("#workspace-screen")).toHaveCount(0);
  expect(await page.evaluate(() => (window as typeof window & { __hopperNavMarker?: string }).__hopperNavMarker)).toBe("spa");

  await page.getByRole("link", { name: "Transferencias", exact: true }).click();
  await expect(page).toHaveURL(/\/space$/);
  await expect(page.locator("#workspace-screen")).toBeVisible();
  await expect(page.locator("main.admin-main")).toHaveCount(0);

  // Repetir la transición para detectar bucles de renders del estado de sincronización.
  await page.getByRole("link", { name: "Administración", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Administración", exact: true })).toBeVisible();
  await expect(page.locator("#workspace-screen")).toHaveCount(0);
  await page.getByRole("link", { name: "Transferencias", exact: true }).click();
  await expect(page.locator("#workspace-screen")).toBeVisible();

  await page.locator("#text-input").fill("Documentación https://example.com/hopper.");
  await page.locator("#send-button").click();
  const item = page.locator("#item-list .item-card").filter({ hasText: "Documentación" }).first();
  await expect(item.getByRole("link", { name: "https://example.com/hopper" })).toHaveAttribute("href", "https://example.com/hopper");
  await item.getByLabel("Más acciones para texto").click();
  await expect(item.getByRole("link", { name: "Abrir enlace" })).toHaveAttribute("href", "https://example.com/hopper");
});


for (const resume of [false, true]) test(resume
  ? "Share Target confirma una subida preparada tras recargar sin volver a subirla"
  : "Share Target confirma y limpia el payload antes de navegar", async ({ page }) => {
  await seedPersonalSession(page);
  await installApiMock(page);
  await page.goto("/share");

  let uploadAttempts = 0;
  page.on("request", (request) => { if (request.method() === "PUT") uploadAttempts += 1; });
  await page.evaluate(async (preparedId) => {
    const request = indexedDB.open("hopper-share-target-v1", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("payloads")) request.result.createObjectStore("payloads");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("payloads", "readwrite");
      tx.objectStore("payloads").put({
        title: "Desde Android",
        text: "Texto compartido",
        url: "",
        files: [new File(["hola"], "prueba.txt", { type: "text/plain" })],
        createdAt: Date.now(),
        ...(preparedId ? { delivery: { destination: "personal", textId: "", fileIds: {}, preparedIds: { 0: preparedId } } } : {})
      }, "pending");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, resume ? uploadId : "");

  await page.reload();
  await expect(page.locator("#share-summary")).toContainText("Texto");
  await expect(page.locator("#share-summary")).toContainText("prueba.txt");
  await page.locator("#share-send").click();
  await expect(page).toHaveURL(/\/space$/);
  await expect(page.locator("#workspace-screen")).toBeVisible();
  await expect(page.locator("#item-list")).toContainText("Texto compartido");
  await expect(page.locator("#item-list")).toContainText("prueba.txt");

  const pending = await page.evaluate(async () => {
    const request = indexedDB.open("hopper-share-target-v1", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const value = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction("payloads", "readonly");
      const get = tx.objectStore("payloads").get("pending");
      get.onsuccess = () => resolve(get.result ?? null);
      get.onerror = () => reject(get.error);
    });
    db.close();
    return value;
  });
  expect(pending).toBeNull();
  expect(uploadAttempts).toBe(resume ? 0 : 1);
});

test("Share Target envía automáticamente al completar el PIN", async ({ page }) => {
  await installApiMock(page);
  await page.goto("/share");

  await page.evaluate(async () => {
    const request = indexedDB.open("hopper-share-target-v1", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("payloads")) request.result.createObjectStore("payloads");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("payloads", "readwrite");
      tx.objectStore("payloads").put({ title: "", text: "Desde compartir", url: "", files: [], createdAt: Date.now() }, "pending");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });

  await page.reload();
  await page.locator("#share-pin").fill("1234");
  await expect(page).toHaveURL(/\/space$/);
});

test("Share Target puede crear una sala y enviar sin perder el payload", async ({ page }) => {
  await installApiMock(page);
  await page.goto("/share");

  await page.evaluate(async () => {
    const request = indexedDB.open("hopper-share-target-v1", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("payloads")) request.result.createObjectStore("payloads");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("payloads", "readwrite");
      tx.objectStore("payloads").put({ title: "", text: "A sala nueva", url: "", files: [], createdAt: Date.now() }, "pending");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });

  await page.reload();
  await page.locator("#share-create-room").click();
  await expect(page).toHaveURL(/\/room\/AB-1234$/);
});


test("en móvil se ven las acciones del compositor sin desbordar la pantalla", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => { window.__HOPPER_VISUAL_TEST__ = true; });
  await page.goto("/space");
  await expect(page.getByRole("heading", { name: "Envío", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bandeja", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Archivos", exact: true }).click();
  await expect(page.getByRole("button", { name: "Enviar archivos" })).toHaveText("Enviar archivos");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("Administración expone el acceso a Supercarga", async ({page})=>{
  await page.addInitScript(() => { window.__HOPPER_VISUAL_TEST__ = true; });
  await page.goto("/admin");
  await expect(page.getByText("Supercarga",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Abrir",exact:true}).click();
  await expect(page).toHaveURL(/\/admin\/super$/);
  await expect(page.getByRole("heading",{name:"Supercarga",exact:true})).toBeVisible();
});

test("en móvil, la bandeja permite desplazarse hasta el último de siete archivos", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await seedPersonalSession(page);
  await installApiMock(page);
  const files = Array.from({ length: 7 }, (_, index) => ({
    id: `0000000${index}-2222-4222-8222-222222222222`,
    type: "file",
    status: "ready",
    name: `archivo-${index + 1}.mp4`,
    mimeType: "video/mp4",
    size: 1024 * 1024,
    createdAt: nowIso,
    expiresAt: laterIso,
    ttlMinutes: 5,
    audio: false
  }));
  await page.route("**/api/items", (route) => json(route, { ok: true, items: files, serverTime: nowIso }));
  await page.goto("/space");
  await expect(page.locator(".item-card")).toHaveCount(7);
  const viewport = await page.locator("#workspace-screen").evaluate((element) => ({
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight
  }));
  expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight);
  await page.locator("#workspace-screen").evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await expect(page.locator(".item-card").last()).toBeInViewport();
});

test("una descarga lenta informa inicio, finalización y error", async ({ page }) => {
  await seedPersonalSession(page);
  await installApiMock(page);
  const file = {
    id: "aaaaaaaa-2222-4222-8222-222222222222",
    type: "file", status: "ready", name: "grabacion.m4a", mimeType: "audio/mp4",
    size: 1024, createdAt: nowIso, expiresAt: laterIso, ttlMinutes: 5, audio: true
  };
  await page.route("**/api/items", (route) => json(route, { ok: true, items: [file], serverTime: nowIso }));
  await page.route(`**/api/items/${file.id}/url?*`, (route) => json(route, {
    ok: true, url: "https://storage.test/descarga", expiresIn: 300
  }));
  let shouldFail = false;
  await page.route("https://storage.test/descarga", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    if (shouldFail) return route.fulfill({ status: 404, body: "Not found", headers: corsHeaders });
    return route.fulfill({ status: 200, body: Buffer.alloc(1024), contentType: "audio/mp4", headers: corsHeaders });
  });
  await page.goto("/space");
  await expect(page.locator(".item-card")).toHaveCount(1);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar", exact: true }).click();
  await expect(page.locator(".download-toast-region")).toContainText("Iniciando descarga");
  expect((await download).suggestedFilename()).toBe("grabacion.m4a");
  await expect(page.locator(".download-toast-region")).toContainText("Descarga enviada al navegador");

  shouldFail = true;
  await page.getByRole("button", { name: "Descargar", exact: true }).click();
  await expect(page.locator(".download-toast-region")).toContainText("Falló la descarga de grabacion.m4a");
});
