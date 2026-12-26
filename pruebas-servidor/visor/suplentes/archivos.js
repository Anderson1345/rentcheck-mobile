// Los archivos del navegador son direcciones blob: o data:. Subir y bajar van por fetch.
const guardados = new Map();
export const cacheDirectory = 'memoria:/cache/';
export const documentDirectory = 'memoria:/documentos/';
export const FileSystemUploadType = { BINARY_CONTENT: 0, MULTIPART: 1 };
export const EncodingType = { UTF8: 'utf8', Base64: 'base64' };
const leer = async (uri) => guardados.get(uri) ?? (await (await fetch(uri)).blob());
export const getInfoAsync = async (uri) => {
  if (uri.startsWith('memoria:') && !guardados.has(uri)) return { exists: false, uri };
  return { exists: true, size: (await leer(uri)).size, uri };
};
export const uploadAsync = async (url, uri, o = {}) => {
  const formulario = new FormData();
  for (const [k, v] of Object.entries(o.parameters ?? {})) formulario.append(k, v);
  const contenido = await leer(uri);
  formulario.append(o.fieldName ?? 'file', new Blob([contenido], { type: o.mimeType ?? contenido.type }), 'archivo');
  const r = await fetch(url, { method: o.httpMethod ?? 'POST', headers: o.headers, body: formulario });
  return { status: r.status, body: await r.text(), headers: {} };
};
export const createUploadTask = (url, uri, o) => ({
  uploadAsync: () => uploadAsync(url, uri, o),
  cancelAsync: async () => undefined,
});
export const downloadAsync = async (url, destino, o = {}) => {
  const r = await fetch(url, { headers: o.headers });
  guardados.set(destino, await r.blob());
  return { status: r.status, uri: destino, headers: {} };
};
export const createDownloadResumable = (url, destino, o) => ({
  downloadAsync: () => downloadAsync(url, destino, o),
  cancelAsync: async () => undefined,
});
export const readAsStringAsync = async (uri) => (await leer(uri)).text();
export const writeAsStringAsync = async (uri, texto) => void guardados.set(uri, new Blob([texto]));
export const copyAsync = async ({ from, to }) => void guardados.set(to, await leer(from));
export const makeDirectoryAsync = async () => undefined;
export const deleteAsync = async (uri) => void guardados.delete(uri);
