import type { NombreDibujo } from '../componentes/v6/dibujos';
import type { RolSesion } from '../sesion/tipos';

/** Ejemplos para editar: sin nombres, montos ni direcciones de nadie. */
export const ejemploDeContrato = (unidad = 'apto 101') =>
  `Arrienda ${unidad} a Nombre Apellido por 1.200.000 desde el 1 del próximo mes, por un año, paga el 5 por transferencia`;
const EJEMPLO_DE_DANO = 'Se dañó la llave del lavaplatos y gotea todo el día';

export interface Sugerencia {
  titulo: string;
  nota: string;
  dibujo: NombreDibujo;
  /** Con ejemplo, tocarla lo escribe en el campo para editarlo; sin él, se envía el título. */
  ejemplo?: string;
}

/** Lo que se ofrece mientras la conversación está vacía. */
export const SUGERENCIAS_ASISTENTE: Record<RolSesion, readonly Sugerencia[]> = {
  arrendador: [
    {
      titulo: 'Escribir un contrato en una frase',
      nota: 'Te ponemos un ejemplo para cambiar',
      dibujo: 'contrato',
      ejemplo: ejemploDeContrato(),
    },
    { titulo: 'Prepara los cobros', nota: 'A quién escribirle y cuánto debe', dibujo: 'billetes' },
    { titulo: '¿Cómo me fue este año?', nota: 'Lo recibido, mes a mes', dibujo: 'grafica' },
    { titulo: '¿Qué unidades tengo libres?', nota: 'Las que puedes arrendar', dibujo: 'letrero' },
  ],
  inquilino: [
    {
      titulo: 'Reportar un daño',
      nota: 'Te ponemos un ejemplo para cambiar',
      dibujo: 'herramientas',
      ejemplo: EJEMPLO_DE_DANO,
    },
    { titulo: '¿Cuándo es mi próximo pago?', nota: 'Fecha límite y valor', dibujo: 'calendario' },
    { titulo: '¿Con cuánto tiempo aviso que me voy?', nota: 'Según tu contrato y la ley', dibujo: 'sobre' },
  ],
};
