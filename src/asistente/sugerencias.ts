import type { RolSesion } from '../sesion/tipos';

/** Preguntas sugeridas mientras la conversación está vacía. Tocar una la envía. */
export const SUGERENCIAS_ASISTENTE: Record<RolSesion, readonly string[]> = {
  arrendador: ['¿Quién me debe?', '¿Qué pagos tengo por validar?', '¿Qué contratos vencen pronto?'],
  inquilino: ['¿Cuánto debo?', '¿Cuándo es mi próximo pago?', 'Muéstrame mi último recibo'],
};
