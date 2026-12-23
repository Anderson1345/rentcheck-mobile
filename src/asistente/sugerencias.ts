import type { RolSesion } from '../sesion/tipos';

/** Ejemplos para editar: sin nombres, montos ni direcciones de nadie. */
export const ejemploDeContrato = (unidad = 'apto 101') =>
  `Arrienda ${unidad} a Nombre Apellido por 1.200.000 desde el 1 del próximo mes, por un año, paga el 5 por transferencia`;

/** Preguntas sugeridas mientras la conversación está vacía. Tocar una la envía. */
export const SUGERENCIAS_ASISTENTE: Record<RolSesion, readonly string[]> = {
  arrendador: ['¿Quién me debe?', '¿Qué pagos tengo por validar?', '¿Qué contratos vencen pronto?'],
  inquilino: ['¿Cuánto debo?', '¿Cuándo es mi próximo pago?', 'Muéstrame mi último recibo'],
};
