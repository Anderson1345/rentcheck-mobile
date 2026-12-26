// Quién tiene ventana en Pagos, en qué orden y cómo va. No decide quién debe ni pide nada: sale de lo que ya respondió
// el servidor en tres listas (los contratos, los morosos del Panel, también de contratos ya cerrados, y los pagos por
// revisar). El mes a mes completo de una persona está en sus pagos, al tocarla.
import type { ContratoResumen } from '../../../api/contratos';
import type { PagoRespuesta } from '../../../api/pagos';
import type { PanelArrendador } from '../../../api/panel';
import { type EstadoDePiso, primerNombre, textoDebe } from '../../../pagos/presentacion';
import type { VentanaDeFachada } from '../Escena';

export interface Piso {
  contratoId: string;
  nombre: string;
  unidad: string;
  /** Debe algo: siempre queda a la vista. */
  debe: boolean;
  /** null: todavía no se sabe cómo va. */
  estado: EstadoDePiso | null;
}

type PagoPorRevisar = Pick<PagoRespuesta, 'contrato_id' | 'contrato'>;

const POR_REVISAR: EstadoDePiso = { texto: 'Por revisar', tono: 'azul' };
const AL_DIA: EstadoDePiso = { texto: 'Al día', tono: null };

export function pisosDePagos(
  contratos: readonly ContratoResumen[],
  panel: Pick<PanelArrendador, 'mora' | 'morosos'> | undefined,
  porRevisar: readonly PagoPorRevisar[] | undefined,
): { atentos: Piso[]; alDia: Piso[] } {
  const morosos = panel?.morosos ?? [];
  const deudores = morosos.map((m): Piso => ({
    contratoId: m.contrato_id,
    nombre: m.inquilino?.nombre || m.unidad.nombre,
    unidad: m.inquilino?.nombre ? m.unidad.nombre : m.inmueble.direccion,
    debe: true,
    estado: { texto: textoDebe(m.periodos), tono: 'rojo' },
  }));
  const deben = new Set(deudores.map((d) => d.contratoId));
  const conPago = new Set((porRevisar ?? []).map((p) => p.contrato_id));
  // El Panel trae hasta 50: si hay más, de quien no está en la lista habla el estado guardado de su contrato.
  const listaRecortada = panel !== undefined && panel.mora.contratos > morosos.length;
  const activos = contratos
    .filter((c) => c.estado === 'ACTIVO' && !deben.has(c.id))
    .map((c): Piso => {
      const debe = listaRecortada && c.estado_pago === 'EN_MORA';
      return {
        contratoId: c.id,
        nombre: c.inquilino.nombre,
        unidad: c.unidad.nombre,
        debe,
        estado: debe
          ? { texto: 'Debe', tono: 'rojo' }
          : conPago.has(c.id)
            ? POR_REVISAR
            : panel && porRevisar
              ? AL_DIA
              : null,
      };
    });
  // Un pago por revisar de un contrato que ya terminó también espera.
  const conocidos = new Set([...deben, ...activos.map((p) => p.contratoId)]);
  const sueltos = new Map<string, Piso>();
  for (const p of porRevisar ?? []) {
    if (conocidos.has(p.contrato_id)) continue;
    sueltos.set(p.contrato_id, {
      contratoId: p.contrato_id,
      nombre: p.contrato.inquilino.nombre,
      unidad: p.contrato.unidad.nombre,
      debe: false,
      estado: POR_REVISAR,
    });
  }
  return {
    atentos: [
      ...deudores,
      ...activos.filter((p) => p.debe),
      ...activos.filter((p) => !p.debe && conPago.has(p.contratoId)),
      ...sueltos.values(),
    ],
    alDia: activos.filter((p) => !p.debe && !conPago.has(p.contratoId)),
  };
}

const dosPalabras = (nombre: string) => nombre.trim().split(/\s+/).slice(0, 2).join(' ');

/** Una ventana por persona, con su primer nombre; si se repite, con su apellido, y si aun así se repite, con su unidad. */
export function ventanasDePisos(pisos: readonly Piso[]): VentanaDeFachada[] {
  const cuantos = (de: (p: Piso) => string, p: Piso) => pisos.filter((x) => de(x) === de(p)).length;
  const corto = (p: Piso) => primerNombre(p.nombre);
  return pisos.map((p) => {
    // Sin nombre de persona se dice la unidad completa.
    const nombre = /\d/.test(p.nombre)
      ? p.nombre
      : cuantos(corto, p) === 1
        ? corto(p)
        : cuantos((x) => dosPalabras(x.nombre), p) === 1
          ? dosPalabras(p.nombre)
          : `${corto(p)}, ${p.unidad}`;
    return {
      clave: p.contratoId,
      nombre,
      clase:
        p.estado === null
          ? 'futuro'
          : p.estado.tono === 'rojo'
            ? 'debe'
            : p.estado.tono === 'azul'
              ? 'revision'
              : 'pago',
      estado: p.estado?.texto,
      etiqueta: [p.nombre, p.unidad, p.estado?.texto].filter(Boolean).join(', '),
    };
  });
}
