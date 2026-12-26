// El saldo de antes: lo que se debía cuando el arriendo entró a RentCheck. Va aparte de los meses. La cuenta la trae el
// servidor; aquí no se suma. Es la misma pieza para los dos roles; cada pantalla pone lo que esa persona puede hacer.
import type { ReactNode } from 'react';

import { agregarVersionSaldo, type SaldoAnteriorDetalle } from '../../../api/existente';
import type { PagoRespuesta, RolDePago } from '../../../api/pagos';
import { cuandoFue } from '../../../pagos/desacuerdo';
import { aspectoDePago, esSaldoAnterior, textoMedio } from '../../../pagos/situacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { CabeceraCifra } from '../Cabeceras';
import { Fila } from '../Listas';
import { type AccionDeAclarar, Aclarar } from '../pagos/Aclarar';
import { Grupo, Pantalla } from '../Pantalla';
import { Seccion } from '../Textos';
import { Tira } from '../Tira';

export const SALDO_EN_ACUERDO = 'Se paga con las cuotas del acuerdo';

/** «Faltan $400.000», «Ya está pagado», «No coinciden»: lo que dice la fila que lleva aquí. */
export function resumenDeSaldo(
  saldo: { pendiente: number; en_desacuerdo: boolean },
  /** Lo cubre un acuerdo vigente: no se paga aparte. */
  enAcuerdo = false,
): { detalle: string; tono?: 'rojo' } {
  if (saldo.en_desacuerdo) return { detalle: 'No coinciden. Falta aclararlo' };
  if (enAcuerdo && saldo.pendiente > 0) return { detalle: SALDO_EN_ACUERDO };
  return saldo.pendiente > 0
    ? { detalle: `Faltan ${centavosAPesosTexto(saldo.pendiente)}` }
    : { detalle: 'Ya está pagado' };
}

/** El saldo de antes en una franja: va aparte de los meses. */
export function TiraSaldo({
  saldo,
  enAcuerdo,
  onPress,
}: {
  saldo: { pendiente: number; en_desacuerdo: boolean } | null | undefined;
  enAcuerdo?: boolean;
  onPress: () => void;
}) {
  if (!saldo) return null;
  return (
    <Tira
      testID="saldo-de-antes"
      dibujo="carpeta"
      titulo="Saldo de antes"
      dato={resumenDeSaldo(saldo, enAcuerdo).detalle}
      onPress={onPress}
    />
  );
}

interface Props {
  rol: RolDePago;
  contratoId: string;
  saldo: SaldoAnteriorDetalle;
  /** Primer nombre de la otra persona. */
  otra: string;
  /** Los pagos del contrato; aquí se ven solo los del saldo. */
  pagos: readonly PagoRespuesta[];
  acciones: readonly AccionDeAclarar[];
  onAbrirPago: (id: string) => void;
  onVolver: () => void;
  refrescando: boolean;
  onRefrescar: () => void;
  /** Sin él, se paga con las cuotas de un acuerdo. */
  pie?: ReactNode;
  enAcuerdo?: boolean;
  children?: ReactNode;
}

export function SaldoDeAntes({
  rol,
  contratoId,
  saldo,
  otra,
  pagos,
  acciones,
  onAbrirPago,
  onVolver,
  refrescando,
  onRefrescar,
  pie,
  enAcuerdo = false,
  children,
}: Props) {
  const abonos = pagos.filter(esSaldoAnterior);
  const { desacuerdo } = saldo;
  return (
    <Pantalla
      testID="pantalla-saldo"
      refrescando={refrescando}
      onRefrescar={onRefrescar}
      cabecera={
        <CabeceraCifra
          frase={saldo.pendiente > 0 ? 'Del saldo de antes faltan' : 'El saldo de antes está en'}
          cifra={centavosAPesosTexto(saldo.pendiente)}
          explicacion={`Eran ${centavosAPesosTexto(saldo.inicial)}. ${
            saldo.pagado > 0 ? `Van abonados ${centavosAPesosTexto(saldo.pagado)}` : 'Aún no hay abonos'
          }. ${enAcuerdo ? SALDO_EN_ACUERDO : 'Va aparte de los meses'}.`}
          onVolver={onVolver}
        />
      }
      pie={enAcuerdo ? undefined : pie}
    >
      <AvisoSinConexion hayDatos />
      {desacuerdo ? (
        <Aclarar
          desacuerdo={desacuerdo}
          rol={rol}
          otra={otra}
          cuando={{ INQUILINO: cuandoFue(desacuerdo.abierto_en) }}
          mientrasTanto="El saldo sigue como está mientras lo aclaran."
          acciones={acciones}
          onAgregar={(texto, foto) => agregarVersionSaldo(rol, contratoId, texto, foto)}
        />
      ) : null}
      {abonos.length > 0 ? (
        <Grupo testID="abonos-saldo">
          <Seccion>Abonos</Seccion>
          {abonos.map((p) => {
            const aspecto = aspectoDePago(p);
            return (
              <Fila
                key={p.id}
                testID={`abono-${p.id}`}
                dibujo={aspecto.dibujo}
                titulo={centavosAPesosTexto(p.monto_centavos)}
                detalle={[
                  aspecto[rol],
                  textoMedio(p.medio),
                  `del ${formatearFechaLarga(p.fecha_reportada)}`,
                ]
                  .filter(Boolean)
                  .join(', ')}
                tono={aspecto.tono}
                onPress={() => onAbrirPago(p.id)}
              />
            );
          })}
        </Grupo>
      ) : null}
      {children}
    </Pantalla>
  );
}
