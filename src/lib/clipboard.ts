export async function copyTextToClipboard(value: string) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.append(textarea);
    try {
      textarea.select();
      if (!document.execCommand("copy")) throw new Error("No se pudo copiar al portapapeles.");
    } finally {
      textarea.remove();
    }
  }
}

export async function readTransferClipboard() {
  const clipboard = navigator.clipboard;
  if (!clipboard) throw new Error("El navegador no ofrece acceso al portapapeles.");
  if (!clipboard?.read) {
    return { files: [], text: await clipboard.readText() };
  }

  const items = await clipboard.read();
  const files: File[] = [];
  let text = "";
  for (const item of items) {
    const imageType = item.types.includes("image/png") ? "image/png" : item.types.find((type) => type.startsWith("image/"));
    if (imageType) {
      const blob = await item.getType(imageType);
      const extension = imageType === "image/jpeg" ? "jpg" : imageType.split("/")[1] || "png";
      const suffix = files.length ? `-${files.length + 1}` : "";
      files.push(new File([blob], `Imagen pegada${suffix}.${extension}`, { type: imageType }));
    } else if (!text && item.types.includes("text/plain")) {
      text = await (await item.getType("text/plain")).text();
    }
  }
  return { files, text };
}
