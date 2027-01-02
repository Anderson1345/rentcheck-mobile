// Lo que en el teléfono hacen los módulos nativos de archivos, fotos y compartir: aquí, sobre la carpeta de esta máquina y
// con la misma red de las demás peticiones. Los archivos se suben de verdad.
import { carpeta } from './direccion';
import { red } from './red';

declare const deNode: { FormData: typeof FormData; Blob: typeof Blob };
declare const Buffer: { from(b: Uint8Array): { toString(): string } };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('node:fs') as {
  existsSync(r: string): boolean;
  statSync(r: string): { size: number };
  readFileSync(r: string): Uint8Array;
  writeFileSync(r: string, c: unknown): void;
  copyFileSync(a: string, b: string): void;
  mkdirSync(r: string, o: object): void;
  rmSync(r: string, o: object): void;
};

export type Ejemplo =
  | 'sala.jpg'
  | 'cocina.jpg'
  | 'bano.jpg'
  | 'factura.jpg'
  | 'comprobante.jpg'
  | 'foto.png'
  | 'papel.pdf'
  | 'falsa.jpg';

const enDisco = (uri: string) => decodeURIComponent(uri.replace(/^file:\/\//, ''));
export const uriDe = (nombre: Ejemplo) => `file://${carpeta()}/${nombre}`;
const tipoDe = (nombre: string) =>
  nombre.endsWith('.pdf') ? 'application/pdf' : nombre.endsWith('.png') ? 'image/png' : 'image/jpeg';
/** Un archivo listo para las funciones de src/api. */
export const archivo = <T extends string = 'image/jpeg'>(nombre: Ejemplo = 'sala.jpg') => ({
  uri: uriDe(nombre),
  name: nombre,
  type: tipoDe(nombre) as T,
});

interface Subida {
  /** 0: el cuerpo es el archivo, tal cual (src/api/multipart.ts). */
  uploadType?: number;
  httpMethod?: string;
  fieldName?: string;
  mimeType?: string;
  headers?: Record<string, string>;
  parameters?: Record<string, string>;
}
async function subir(url: string, uri: string, o: Subida, avisar?: (p: object) => void) {
  const contenido = fs.readFileSync(enDisco(uri));
  if (o.uploadType === 0) {
    const r = await red.pedir(url, { method: o.httpMethod, headers: o.headers, body: contenido as unknown as BodyInit });
    return { status: r.status, body: await r.text(), headers: {} };
  }
  const formulario = new deNode.FormData();
  for (const [k, v] of Object.entries(o.parameters ?? {})) formulario.append(k, v);
  // El teléfono manda el nombre que tiene el archivo en el disco, no el que dice la app.
  formulario.append(
    o.fieldName ?? 'file',
    new deNode.Blob([contenido as unknown as BlobPart], { type: o.mimeType }),
    uri.split('/').at(-1) as string,
  );
  avisar?.({ totalBytesSent: contenido.length, totalBytesExpectedToSend: contenido.length });
  const r = await red.pedir(url, { method: o.httpMethod ?? 'POST', headers: o.headers, body: formulario });
  return { status: r.status, body: await r.text(), headers: {} };
}
async function bajar(url: string, destino: string, o: { headers?: Record<string, string> } = {}) {
  const r = await red.pedir(url, { headers: o.headers });
  fs.mkdirSync(enDisco(destino).replace(/\/[^/]*$/, ''), { recursive: true });
  fs.writeFileSync(enDisco(destino), new Uint8Array(await r.arrayBuffer()));
  return { status: r.status, uri: destino, headers: {} };
}

export const sistemaDeArchivos = () => ({
  cacheDirectory: `file://${carpeta()}/cache/`,
  documentDirectory: `file://${carpeta()}/documentos/`,
  FileSystemUploadType: { BINARY_CONTENT: 0, MULTIPART: 1 },
  EncodingType: { UTF8: 'utf8', Base64: 'base64' },
  getInfoAsync: async (uri: string) =>
    fs.existsSync(enDisco(uri))
      ? { exists: true, size: fs.statSync(enDisco(uri)).size, uri }
      : { exists: false, uri },
  uploadAsync: subir,
  createUploadTask: (url: string, uri: string, o: Subida, avisar?: (p: object) => void) => ({
    uploadAsync: () => subir(url, uri, o, avisar),
    cancelAsync: async () => undefined,
  }),
  downloadAsync: bajar,
  createDownloadResumable: (url: string, destino: string, o: object) => {
    let cancelada = false;
    return {
      downloadAsync: async () => {
        const r = await bajar(url, destino, o);
        return cancelada ? undefined : r;
      },
      cancelAsync: async () => void (cancelada = true),
    };
  },
  readAsStringAsync: async (uri: string) => Buffer.from(fs.readFileSync(enDisco(uri))).toString(),
  writeAsStringAsync: async (uri: string, texto: string) => {
    fs.mkdirSync(enDisco(uri).replace(/\/[^/]*$/, ''), { recursive: true });
    fs.writeFileSync(enDisco(uri), texto);
  },
  copyAsync: async ({ from, to }: { from: string; to: string }) => fs.copyFileSync(enDisco(from), enDisco(to)),
  makeDirectoryAsync: async (uri: string) => fs.mkdirSync(enDisco(uri), { recursive: true }),
  deleteAsync: async (uri: string) => fs.rmSync(enDisco(uri), { force: true, recursive: true }),
});

/** Lo que usa la app del módulo nuevo de archivos: leer, escribir y borrar en la memoria del teléfono. */
export const archivosNuevos = () => ({
  Paths: { cache: `file://${carpeta()}/cache` },
  File: class {
    readonly uri: string;
    constructor(...partes: string[]) {
      this.uri = partes.join('/');
    }
    get exists() {
      return fs.existsSync(enDisco(this.uri));
    }
    bytes = async () => new Uint8Array(fs.readFileSync(enDisco(this.uri)));
    write(contenido: Uint8Array) {
      fs.mkdirSync(enDisco(this.uri).replace(/\/[^/]*$/, ''), { recursive: true });
      fs.writeFileSync(enDisco(this.uri), contenido);
    }
    delete = () => fs.rmSync(enDisco(this.uri), { force: true });
  },
});

/** Lo que la persona compartió, con su contenido: la app lo borra del teléfono al terminar. */
export const compartidos: { nombre: string; tipo?: string; contenido: Uint8Array }[] = [];
export const compartir = () => ({
  isAvailableAsync: async () => true,
  shareAsync: async (uri: string, o: { mimeType?: string } = {}) =>
    void compartidos.push({
      nombre: uri.split('/').at(-1) as string,
      tipo: o.mimeType,
      contenido: fs.readFileSync(enDisco(uri)),
    }),
});

/** Lo que va a escoger la persona la próxima vez que se abra la cámara, la galería o los archivos. */
const porElegir: Ejemplo[] = [];
export const elegir = (...nombres: Ejemplo[]) => void porElegir.push(...nombres);
const elegido = () => {
  const nombre = porElegir.shift();
  if (!nombre) return { canceled: true, assets: null };
  const uri = uriDe(nombre);
  return {
    canceled: false,
    assets: [
      { uri, name: nombre, fileName: nombre, mimeType: tipoDe(nombre), width: 1200, height: 900,
        fileSize: fs.statSync(enDisco(uri)).size, size: fs.statSync(enDisco(uri)).size, type: 'image' },
    ],
  };
};
const permiso = async () => ({ granted: true, canAskAgain: true, status: 'granted' });
export const selectorDeFotos = () => ({
  requestCameraPermissionsAsync: permiso,
  requestMediaLibraryPermissionsAsync: permiso,
  launchCameraAsync: async () => elegido(),
  launchImageLibraryAsync: async () => elegido(),
});
export const selectorDeArchivos = () => ({ getDocumentAsync: async () => elegido() });

const imagen = (uri: string) => ({ uri, width: 1200, height: 900, saveAsync: async () => ({ uri, width: 1200, height: 900 }) });
export const reductor = () => ({
  SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
  ImageManipulator: {
    manipulate: (origen: string | { uri: string }) => {
      const uri = typeof origen === 'string' ? origen : origen.uri;
      const contexto = { resize: () => contexto, renderAsync: async () => imagen(uri) };
      return contexto;
    },
  },
});
