// Un recibo de un servicio: cuánto, cómo va, su foto y su comprobante. Las direcciones firmadas viven solo en memoria.
import type { ReactNode } from 'react';

import type { FacturaServicio, Rol } from '../../../api/servicios';
import { textoServicio, tipoDeArchivo } from '../../../servicios/textos';
import { v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { CajaComprobante } from '../pagos/CajaComprobante';
import { Dato } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Monto, Seccion } from '../Textos';

/** «lo dijiste tú», «lo dijo Andrés». */
export const quienDijo = (de: 'ARRENDADOR' | 'INQUILINO' | null, rol: Rol, otra: string) =>
  de === null ? null : (de === 'ARRENDADOR') === (rol === 'arrendador') ? 'tú' : otra;

const ESTADO: Record<FacturaServicio['estado'], { texto: string; color: string }> = {
  PAGADO: { texto: 'Ya se le pagó a la empresa', color: v6.colores.verde },
  POR_CONFIRMAR: { texto: 'Falta confirmar que se pagó', color: v6.colores.azul },
  FALTA: { texto: 'Falta pagarle a la empresa', color: v6.colores.rojo },
};

export function TarjetaRecibo({
  factura: f,
  rol,
  otra,
  renovar,
  children,
}: {
  factura: FacturaServicio;
  rol: Rol;
  otra: string;
  /** Vuelve a pedir el recibo: sus direcciones caducan. */
  renovar: () => Promise<FacturaServicio | null>;
  children?: ReactNode;
}) {
  const estado = f.anulada_en
    ? { texto: 'Anulado', color: v6.colores.apoyo }
    : (ESTADO[f.estado] ?? { texto: 'Por verificar', color: v6.colores.apoyo });
  const pagoDicho = quienDijo(f.pago_anotado_por, rol, otra);
  const archivo = (campo: 'foto_url' | 'comprobante_url', descripcion: string, que: string) =>
    f[campo] === null ? null : (
      <CajaComprobante
        pagoId={f.id}
        tipo={tipoDeArchivo(f[campo])}
        url={f[campo]}
        descripcion={descripcion}
        que={que}
        obtenerFresco={async () => {
          const url = (await renovar())?.[campo] ?? null;
          return { comprobante_url: url, comprobante_tipo: tipoDeArchivo(url) };
        }}
      />
    );
  return (
    <Grupo testID={`recibo-${f.id}`}>
      <Seccion color={estado.color}>{estado.texto}</Seccion>
      <Monto>{centavosAPesosTexto(f.valor_centavos)}</Monto>
      {f.compartida ? <Apoyo>Es el total del recibo que se reparte.</Apoyo> : null}
      {f.deuda_anterior_centavos > 0 ? (
        <Dato
          nombre="Deuda de antes, va aparte"
          valor={centavosAPesosTexto(f.deuda_anterior_centavos)}
        />
      ) : null}
      {f.vence ? <Dato nombre="Se paga hasta" valor={formatearFechaLarga(f.vence)} /> : null}
      {f.pagada_en ? (
        <Dato
          nombre={pagoDicho ? `Se pagó, según ${pagoDicho === 'tú' ? 'dijiste' : pagoDicho}` : 'Se pagó'}
          valor={formatearFechaLarga(f.pagada_en)}
        />
      ) : null}
      <Dato
        nombre="Lo subió"
        valor={`${quienDijo(f.subida_por, rol, otra) === 'tú' ? 'Tú' : otra}, el ${formatearFechaLarga(f.subida_en)}`}
      />
      {f.numero_cuenta ? <Dato nombre="Número de cuenta" valor={f.numero_cuenta} /> : null}
      {f.numero_factura ? <Dato nombre="Número de la factura" valor={f.numero_factura} /> : null}
      {archivo('foto_url', `Recibo ${textoServicio(f.servicio).de}`, 'Recibo')}
      {archivo('comprobante_url', 'Comprobante del pago', 'Comprobante')}
      {children}
    </Grupo>
  );
}
