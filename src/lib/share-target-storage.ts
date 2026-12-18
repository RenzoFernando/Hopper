const SHARE_DB = "hopper-share-target-v1";
const STORE_NAME = "payloads";
const LEGACY_KEY = "pending";
const LATEST_KEY = "latest";
const RETENTION_MS = 60 * 60 * 1000;

export type ShareDestination = "personal" | "room";

export type PendingShareDelivery = {
  destination: ShareDestination;
  roomId?: string;
  roomCode?: string;
  textId: string;
  fileIds: Record<string, string>;
  preparedIds?: Record<string, string>;
};

export type SharedPayload = {
  id?: string;
  title: string;
  text: string;
  url: string;
  files: File[];
  createdAt: number;
  delivery?: PendingShareDelivery;
};

type StoredSharedFile = {
  blob: Blob;
  name: string;
  type: string;
  lastModified: number;
};

type StoredSharedPayload = Omit<SharedPayload, "files"> & { files: Array<File | Blob | StoredSharedFile> };

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(SHARE_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function requestValue<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function mutateShares(operation: (store: IDBObjectStore) => void) {
  return openDb().then(async (db) => {
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error ?? new Error("No se pudo guardar el envío compartido."));
        operation(transaction.objectStore(STORE_NAME));
      });
    } finally {
      db.close();
    }
  });
}

function storedFile(file: File): StoredSharedFile {
  return { blob: file, name: file.name, type: file.type, lastModified: file.lastModified };
}

function normalizeFile(value: unknown, index: number) {
  if (value instanceof File) return value;
  if (value instanceof Blob) return new File([value], `archivo-compartido-${index + 1}`, { type: value.type });
  if (!value || typeof value !== "object") return null;
  const source = value as Partial<StoredSharedFile>;
  if (!(source.blob instanceof Blob)) return null;
  return new File([source.blob], String(source.name || `archivo-compartido-${index + 1}`), {
    type: String(source.type || source.blob.type || "application/octet-stream"),
    lastModified: Number(source.lastModified) || Date.now()
  });
}

function isExpired(value: { createdAt?: unknown }) {
  const createdAt = Number(value.createdAt);
  return !Number.isFinite(createdAt) || createdAt < Date.now() - RETENTION_MS;
}

function normalizePayload(value: unknown): SharedPayload | null {
  if (!value || typeof value !== "object" || isExpired(value)) return null;
  const source = value as Partial<StoredSharedPayload>;
  const files = Array.isArray(source.files)
    ? source.files.map(normalizeFile).filter((file): file is File => Boolean(file))
    : [];
  const delivery = source.delivery;
  return {
    ...(source.id ? { id: source.id } : {}),
    title: String(source.title || ""),
    text: String(source.text || ""),
    url: String(source.url || ""),
    files,
    createdAt: Number(source.createdAt),
    ...(delivery?.destination === "personal" || delivery?.destination === "room" ? { delivery } : {})
  };
}

export function sharedText(payload: Pick<SharedPayload, "title" | "text" | "url" | "files">) {
  // Android suele adjuntar el nombre como título junto al archivo. Es metadato, no otro envío.
  const title = payload.files.length ? "" : payload.title.trim();
  const ignoreDeviceUri = (value: string) => /^(content|file):\/\//i.test(value.trim()) ? "" : value.trim();
  return [...new Set([title, ignoreDeviceUri(payload.text), ignoreDeviceUri(payload.url)].filter(Boolean))].join("\n");
}

export async function receiveSharedPayload(payload: Omit<SharedPayload, "id" | "createdAt">) {
  const id = crypto.randomUUID();
  const stored: StoredSharedPayload = { ...payload, id, files: payload.files.map(storedFile), createdAt: Date.now() };
  await mutateShares((store) => {
    store.put(stored, id);
    store.put(id, LATEST_KEY);
    const scan = store.openCursor();
    scan.onsuccess = () => {
      const cursor = scan.result;
      if (!cursor) return;
      if (cursor.value && typeof cursor.value === "object" && isExpired(cursor.value)) cursor.delete();
      cursor.continue();
    };
  });
  return { ...payload, id, createdAt: stored.createdAt } satisfies SharedPayload;
}

export async function readSharedPayload(id?: string) {
  const db = await openDb();
  try {
    if (id) return normalizePayload(await requestValue(db.transaction(STORE_NAME).objectStore(STORE_NAME).get(id)));
    const latest = await requestValue(db.transaction(STORE_NAME).objectStore(STORE_NAME).get(LATEST_KEY));
    const record = await requestValue(db.transaction(STORE_NAME).objectStore(STORE_NAME).get(latest || LEGACY_KEY));
    return normalizePayload(record);
  } finally {
    db.close();
  }
}

export function writeSharedPayload(value: SharedPayload) {
  const stored: StoredSharedPayload = { ...value, files: value.files.map(storedFile) };
  return mutateShares((store) => {
    const key = value.id || LEGACY_KEY;
    const current = store.get(key);
    current.onsuccess = () => {
      if (current.result?.createdAt === value.createdAt) store.put(stored, key);
    };
  });
}

export function clearSharedPayload(value: SharedPayload) {
  return mutateShares((store) => {
    const key = value.id || LEGACY_KEY;
    const current = store.get(key);
    current.onsuccess = () => {
      if (current.result?.createdAt === value.createdAt) store.delete(key);
    };
  });
}
