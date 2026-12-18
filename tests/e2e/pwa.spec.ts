import { expect, test, type Page } from "@playwright/test";

test("las rutas limpias tienen fallback SPA al abrirse directamente", async ({ request }) => {
  for (const path of ["/", "/space", "/admin", "/room/AB-1234", "/recover", "/share", "/reglas", "/privacidad", "/terminos"]) {
    const response = await request.get(path, { headers: { Accept: "text/html" } });
    expect(response.status(), path).toBe(200);
    expect(await response.text(), path).toContain('id="root"');
  }
});



test("las rutas desconocidas muestran el 404 de la SPA sin romper el fallback", async ({ page, request }) => {
  const response = await request.get("/ruta-que-no-existe", { headers: { Accept: "text/html" } });
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain('id="root"');

  await page.goto("/ruta-que-no-existe");
  await expect(page).toHaveURL(/\/ruta-que-no-existe$/);
  await expect(page.getByRole("heading", { name: "Esto no está en Hopper." })).toBeVisible();
  await expect(page.getByText("RUTA NO ENCONTRADA")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,nofollow");
  await expect(page.locator(".not-found-actions").getByRole("link", { name: "Volver a Hopper", exact: true })).toHaveAttribute("href", "/");
});

test("la ruta 404 explícita usa el mismo fallback de la SPA", async ({ page, request }) => {
  const response = await request.get("/404", { headers: { Accept: "text/html" } });
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain('id="root"');

  await page.goto("/404");
  await expect(page).toHaveURL(/\/404$/);
  await expect(page.getByRole("heading", { name: "Esto no está en Hopper." })).toBeVisible();
  await expect(page.getByText("RUTA NO ENCONTRADA")).toBeVisible();
});



test("el build publica un identificador verificable y sin caché", async ({ request }) => {
  const response = await request.get("/version.json");
  expect(response.ok()).toBe(true);
  expect(response.headers()["cache-control"] || "").toContain("no-store");
  const version = await response.json() as { app?: string; buildId?: string };
  expect(version.app).toBe("Hopper");
  expect(version.buildId).toMatch(/^[a-f0-9]{24}$/);
});

test("el manifest declara navegación limpia y Share Target POST", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBe(true);
  const manifest = await response.json() as {
    id?: string; start_url?: string; scope?: string; display?: string;
    share_target?: { action?: string; method?: string; enctype?: string; params?: { files?: Array<{ name?: string }> } };
  };
  expect(manifest.id).toBe("/");
  expect(manifest.start_url).toBe("/");
  expect(manifest.scope).toBe("/");
  expect(manifest.display).toBe("standalone");
  expect(manifest.share_target?.action).toBe("/share");
  expect(manifest.share_target?.method).toBe("POST");
  expect(manifest.share_target?.enctype).toBe("multipart/form-data");
  expect(manifest.share_target?.params?.files?.[0]?.name).toBe("files");
});

type Attachment = { name: string; mime: string; contents: string; field?: string };

async function postShare(page: Page, attachments: Attachment[], fields: Record<string, string> = {}) {
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  return page.evaluate(async ({ attachments, fields }) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    for (const file of attachments) form.append(file.field || "files", new File([file.contents], file.name, { type: file.mime }));
    const response = await fetch("/share", { method: "POST", body: form, headers: { Accept: "text/html" } });
    return response.url;
  }, { attachments, fields });
}

async function mockSharedRooms(page: Page, failedPuts = 0) {
  const room = {
    id: "11111111-1111-4111-8111-111111111111", status: "active", version: 1,
    createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 600_000).toISOString(),
    maxBytes: 512 * 1024 ** 2, maxFileBytes: 256 * 1024 ** 2, maxItems: 25, usedBytes: 0, itemCount: 0
  };
  const rooms = { created: 0, joined: 0 };
  const uploads = new Map<string, { name: string; mimeType: string; size: number }>();
  const bytes = new Map<string, string>();
  const items = new Map();
  await page.route("https://storage.test/**", async route => {
    const request = route.request();
    if (request.method() === "PUT") {
      if (failedPuts > 0) {
        failedPuts -= 1;
        return route.fulfill({ status: 503, headers: { "Access-Control-Allow-Origin": "*" } });
      }
      bytes.set(new URL(request.url()).pathname.slice(1), request.postData() || "");
    }
    await route.fulfill({ status: 200, headers: { "Access-Control-Allow-Origin": "*" } });
  });
  await page.route("**/api/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const json = (body: object, status = 200) => route.fulfill({ status, json: body, headers: { "Access-Control-Allow-Origin": "*" } });
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204 });
    if (path === "/api/security/status") return json({ ok: true, locked: false, remainingAttempts: 5 });
    if (path === "/api/rooms/capacity") return json({ ok: true, active: 0, maximum: 3, available: 3 });
    if (path === "/api/rooms") {
      rooms.created += 1;
      return json({ ok: true, room, code: "AB-1234", token: "room-token", expiresIn: 600 }, 201);
    }
    if (path === "/api/rooms/join") {
      rooms.joined += 1;
      expect(request.postDataJSON()).toEqual({ code: "AB-1234" });
      return json({ ok: true, room, token: "room-token", expiresIn: 600 });
    }
    if (path === "/api/room/status" || path === "/api/room/activity") return json({ ok: true, room });
    if (path === "/api/room/items") return json({ ok: true, room, items: [...items.values()] });
    if (path === "/api/room/uploads/init") {
      const id = crypto.randomUUID();
      const meta = request.postDataJSON() as { name: string; mimeType: string; size: number };
      uploads.set(id, meta);
      return json({ ok: true, upload: { id, uploadUrl: "https://storage.test/" + id, ...meta } }, 201);
    }
    if (path.endsWith("/complete")) {
      const id = path.split("/").at(-2) || "";
      const meta = uploads.get(id);
      if (!meta || bytes.get(id)?.length !== meta.size) return json({ ok: false, code: "upload-not-found" }, 404);
      const item = { ...meta, id, status: "ready", type: "file", createdAt: room.createdAt, expiresAt: room.expiresAt, ttlMinutes: 10 };
      items.set(id, item);
      return json({ ok: true, item });
    }
    return json({ ok: false }, 404);
  });
  return { rooms, published: () => [...items].map(([id, item]) => [item.name, bytes.get(id)]) };
}

for (const action of ["crear", "entrar"] as const) test("Share Target publica audio, imagen y video al " + action + " en una sala", async ({ page }) => {
  const mock = await mockSharedRooms(page);
  await page.goto("/");
  const files = [
    { name: "Nota.m4a", mime: "audio/mp4", contents: "audio-bytes" },
    { name: "Foto.png", mime: "image/png", contents: "image-bytes" },
    { name: "Video.mp4", mime: "video/mp4", contents: "video-bytes", field: "attachment" }
  ];
  const destination = await postShare(page, files, { title: "Nota.m4a" });
  expect(destination).toContain("/share?received=1&id=");
  await page.goto(destination);
  await page.reload();
  await expect(page.locator("#share-summary .share-item")).toHaveCount(3);
  if (action === "crear") await page.getByRole("button", { name: "Crear sala y enviar" }).click();
  else {
    const field = page.getByLabel("Código de sala");
    await field.evaluate((input) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", "Sala AB-1234\nhttps://hopper-transfer.pages.dev/room/AB-1234");
      input.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
    });
    await expect(field).toHaveValue("AB-1234");
    await page.getByRole("button", { name: "Entrar y enviar" }).click();
  }
  await expect(page).toHaveURL((url) => url.pathname === "/room/AB-1234");
  await expect(page.locator("#item-list .item-card")).toHaveCount(3);
  expect(mock.published()).toEqual(expect.arrayContaining(files.map(file => [file.name, file.contents])));
  expect(mock.rooms).toEqual(action === "crear" ? { created: 1, joined: 0 } : { created: 0, joined: 1 });
});

test("un POST sin archivo se puede recuperar en Compartir con el selector", async ({ page }) => {
  const mock = await mockSharedRooms(page);
  await page.goto("/");
  const destination = await postShare(page, [], { title: "Nota.m4a", url: "content://recorder/nota" });
  expect(destination).toContain("shareError=empty");
  await page.goto(destination);
  await expect(page.locator("#share-message")).toContainText("sin adjuntar el archivo");
  await expect(page.locator("#share-create-room")).toBeDisabled();
  await page.locator("#share-file-input").setInputFiles({ name: "Nota.m4a", mimeType: "audio/mp4", buffer: Buffer.from("nota recuperada") });
  await expect(page.locator("#share-summary")).toContainText("Nota.m4a");
  await page.getByRole("button", { name: "Crear sala y enviar" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/room/AB-1234");
  expect(mock.published()).toEqual([["Nota.m4a", "nota recuperada"]]);
});

test("una subida fallida mantiene el archivo y reintenta en la sala que se creó", async ({ page }) => {
  const mock = await mockSharedRooms(page, 2);
  await page.goto("/");
  const destination = await postShare(page, [{ name: "Nota.m4a", mime: "audio/mp4", contents: "archivo pendiente" }]);
  await page.goto(destination);
  await page.getByRole("button", { name: "Crear sala y enviar" }).click();
  await expect(page.locator("#share-message")).toContainText("503");
  await expect(page.locator("#share-summary")).toContainText("Nota.m4a");
  await page.reload();
  await expect(page.locator("#share-summary")).toContainText("Nota.m4a");
  await page.locator("#share-send").click();
  await expect(page).toHaveURL((url) => url.pathname === "/room/AB-1234");
  expect(mock.rooms.created).toBe(1);
  expect(mock.published()).toEqual([["Nota.m4a", "archivo pendiente"]]);
});

test("completar un envío no elimina otro archivo compartido después", async ({ page, context }) => {
  await mockSharedRooms(page);
  await page.goto("/");
  const first = await postShare(page, [{ name: "Primero.m4a", mime: "audio/mp4", contents: "primero" }]);
  const second = await postShare(page, [{ name: "Segundo.png", mime: "image/png", contents: "segundo" }]);
  expect(first).not.toBe(second);
  const secondWindow = await context.newPage();
  await page.goto(first);
  await expect(page.locator("#share-summary")).toContainText("Primero.m4a");
  await page.getByRole("button", { name: "Crear sala y enviar" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/room/AB-1234");
  await secondWindow.goto(second);
  await expect(secondWindow.locator("#share-summary")).toContainText("Segundo.png");
  await expect(secondWindow.locator("#share-summary")).not.toContainText("Primero.m4a");
});

test("la SPA conserva su shell de navegación sin conexión", async ({ page, context }) => {
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204 });
    if (path === "/api/security/status") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, locked: false, remainingAttempts: 5 }) });
    if (path === "/api/rooms/capacity") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, active: 0, maximum: 3, available: 3 }) });
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ ok: false }) });
  });

  await page.goto("/");
  await expect.poll(() => page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return false;
    await navigator.serviceWorker.ready;
    return Boolean(navigator.serviceWorker.controller);
  }), { timeout: 10_000 }).toBe(true);

  await context.setOffline(true);
  try {
    await page.goto("/ruta-offline");
    await expect(page.getByRole("heading", { name: "Esto no está en Hopper." })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
test("las guías SEO se sirven con URL limpia, un H1 y metadatos propios", async ({ request }) => {
  const pages = [
    ["/transferir-archivos", "Transferir archivos entre dispositivos | Hopper"],
    ["/compartir-texto", "Compartir texto entre dispositivos rápido | Hopper"],
    ["/salas-temporales", "Salas temporales para compartir archivos | Hopper"],
    ["/seguridad", "Seguridad y privacidad de transferencias | Hopper"]
  ] as const;

  for (const [path, title] of pages) {
    const response = await request.get(path, { headers: { Accept: "text/html" } });
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    expect(html, path).toContain(`<title>${title}</title>`);
    expect((html.match(/<h1\b/g) || []).length, path).toBe(1);
    expect(html, path).toContain('"@type":"FAQPage"');
    expect(html, path).toContain('data-share');
    expect(html, path).toContain('seo-mobile-cta');
    expect(html, path).not.toContain('LocalBusiness');
  }
});

test("las rutas privadas no conservan los metadatos de la portada", async ({ page }) => {
  await page.goto("/recover");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,nofollow");
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('meta[property="og:url"]')).toHaveCount(0);
  const privateSchemaText = await page.locator('script[data-hopper-home-schema]').evaluate((script) => script.textContent ?? "");
  expect(privateSchemaText.trim()).toBe("");

  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /index,follow/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://hopper-transfer.pages.dev/");
  const publicSchemaText = await page.locator('script[data-hopper-home-schema]').evaluate((script) => script.textContent ?? "");
  const publicSchema = JSON.parse(publicSchemaText) as { "@graph"?: Array<{ "@type"?: string }> };
  expect(publicSchema["@graph"]).toEqual(expect.arrayContaining([expect.objectContaining({ "@type": "WebSite" })]));
});

test("robots, sitemap y llms exponen solo las rutas públicas previstas", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.ok()).toBe(true);
  const robotsText = await robots.text();
  expect(robotsText).toContain("Allow: /");
  expect(robotsText).not.toContain("Disallow:");
  expect(robotsText).toContain("Sitemap: https://hopper-transfer.pages.dev/sitemap.xml");

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  const sitemapText = await sitemap.text();
  expect(sitemapText).toContain("https://hopper-transfer.pages.dev/transferir-archivos");
  expect(sitemapText).toContain("https://hopper-transfer.pages.dev/compartir-texto");
  expect(sitemapText).toContain("https://hopper-transfer.pages.dev/salas-temporales");
  expect(sitemapText).toContain("https://hopper-transfer.pages.dev/seguridad");
  expect(sitemapText).not.toContain("/admin");
  expect(sitemapText).not.toContain("/room");

  const llms = await request.get("/llms.txt");
  expect(llms.ok()).toBe(true);
  expect(await llms.text()).toContain("# Hopper");
});
