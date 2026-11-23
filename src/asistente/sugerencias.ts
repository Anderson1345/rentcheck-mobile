import type { RolSesion } from '../sesion/tipos';

/** Texto fijo bajo el título de la pantalla del asistente. */
export const TEXTO_FIJO_ASISTENTE =
  'Consulta tus datos y te orienta. No hace cambios ni aprueba pagos. En temas legales orienta; no reemplaza a un abogado.';

/** Preguntas sugeridas mientras la conversación está vacía. Tocar una la envía. */
export const SUGERENCIAS_ASISTENTE: Record<RolSesion, readonly string[]> = {
  arrendador: ['¿Quién me debe?', '¿Qué pagos tengo por validar?', '¿Qué contratos vencen pronto?'],
  inquilino: ['¿Cuánto debo?', '¿Cuándo es mi próximo pago?', 'Muéstrame mi último recibo'],
};
