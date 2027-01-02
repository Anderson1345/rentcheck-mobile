// Lo que la persona iba a hacer en el portal cuando se le pidió la cuenta (R33). Vive solo en memoria y se borra al cerrar la
// sesión. Cómo se usa: seguir.ts.

export type ParaQue = 'guardar' | 'preguntar' | 'avisar' | 'reportar' | 'decir' | 'entrar';

export interface Pendiente {
  para: ParaQue;
  /** La pantalla pública donde estaba. Sin datos personales: es una dirección. */
  ruta: string;
  /** El primer nombre de quien publicó, para decirlo al pedir la cuenta. */
  quien?: string;
  /** Lo que llevaba escrito. */
  datos?: unknown;
}

let pendiente: Pendiente | null = null;

export const leerPendiente = (): Pendiente | null => pendiente;
export const ponerPendiente = (nuevo: Pendiente): void => void (pendiente = nuevo);
export const olvidarPendiente = (): void => void (pendiente = null);

/** Cómo lo dice el registro. */
export function textoParaLaCuenta({ para, quien }: Pick<Pendiente, 'para' | 'quien'>): { titulo: string; bajada: string } {
  const Quien = quien ?? 'Quien arrienda';
  switch (para) {
    case 'preguntar':
      return {
        titulo: 'Para preguntar, crea tu cuenta',
        bajada: `${Quien} necesita saber quién le escribe. No pedimos tu cédula`,
      };
    case 'guardar':
      return { titulo: 'Para guardarlo, crea tu cuenta', bajada: 'Así lo encuentras después. No pedimos tu cédula' };
    case 'avisar':
      return { titulo: 'Para avisarte, crea tu cuenta', bajada: 'Te avisamos apenas salga uno así. No pedimos tu cédula' };
    case 'reportar':
      return { titulo: 'Para reportar, crea tu cuenta', bajada: `${Quien} no sabrá que fuiste tú` };
    case 'decir':
      return { titulo: 'Para decirlo con tus palabras, crea tu cuenta', bajada: 'Sigues justo donde ibas. No pedimos tu cédula' };
    default:
      return { titulo: 'Crea tu cuenta', bajada: 'Sigues justo donde ibas. No pedimos tu cédula' };
  }
}
