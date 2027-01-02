// Un formulario con varios archivos. El cargador nativo solo sabe mandar uno: el cuerpo se arma aquí en un archivo del
// teléfono y se sube tal cual.
import { File, Paths } from 'expo-file-system';

import type { ArchivoSubida } from './cliente';

export interface ParteDeFormulario {
  campo: string;
  archivo: ArchivoSubida;
}
export interface FormularioArmado {
  uri: string;
  tipoContenido: string;
  borrar: () => void;
}

/** Junta los textos y los archivos como los espera el servidor (multipart/form-data). */
export function unirPartes(
  separador: string,
  textos: Record<string, string>,
  archivos: readonly { campo: string; nombre: string; tipo: string; bytes: Uint8Array }[],
): Uint8Array {
  const aBytes = (texto: string) => new TextEncoder().encode(texto);
  const trozos: Uint8Array[] = Object.entries(textos).map(([campo, valor]) =>
    aBytes(`--${separador}\r\nContent-Disposition: form-data; name="${campo}"\r\n\r\n${valor}\r\n`),
  );
  for (const { campo, nombre, tipo, bytes } of archivos) {
    trozos.push(
      aBytes(
        `--${separador}\r\nContent-Disposition: form-data; name="${campo}"; filename="${nombre}"\r\nContent-Type: ${tipo}\r\n\r\n`,
      ),
      bytes,
      aBytes('\r\n'),
    );
  }
  trozos.push(aBytes(`--${separador}--\r\n`));
  const todo = new Uint8Array(trozos.reduce((suma, t) => suma + t.length, 0));
  let desde = 0;
  for (const trozo of trozos) {
    todo.set(trozo, desde);
    desde += trozo.length;
  }
  return todo;
}

export async function armarFormulario(
  textos: Record<string, string>,
  partes: readonly ParteDeFormulario[],
): Promise<FormularioArmado> {
  const separador = `rentcheck${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const archivos = await Promise.all(
    partes.map(async ({ campo, archivo }) => ({
      campo,
      nombre: archivo.name,
      tipo: archivo.type,
      bytes: await new File(archivo.uri).bytes(),
    })),
  );
  const cuerpo = new File(Paths.cache, `${separador}.subida`);
  cuerpo.write(unirPartes(separador, textos, archivos));
  return {
    uri: cuerpo.uri,
    tipoContenido: `multipart/form-data; boundary=${separador}`,
    borrar: () => {
      if (cuerpo.exists) cuerpo.delete();
    },
  };
}
