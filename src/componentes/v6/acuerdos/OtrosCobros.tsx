// «Otros cobros y acuerdos», la misma para los dos roles: la parte de cada arreglo, el saldo de antes y lo que se va a
// descontar. Todo va aparte del arriendo de cada mes; cuánto falta lo dice el servidor.
import { useRouter } from 'expo-router';

import { textoCuotas, textoEstado } from '../../../acuerdos/textos';
import type { EstadoCuenta, OtroCobro } from '../../../api/contratos';
import type { RolDePago } from '../../../api/pagos';
import { useAcuerdos } from '../../../consultas/acuerdos';
import { useEstadoCuenta } from '../../../consultas/contratos';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useEstadoCuentaInquilino } from '../../../consultas/inquilino';
import { cuentaDeDescuentos } from '../../../mantenimiento/descuentos';
import { tituloDeCobro } from '../../../pagos/aparte';
import { rutaPagarAparte } from '../../../pagos/errorConDestino';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { rutaCobroDeArreglo } from '../arreglos/QuienPaga';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { CuentaPorMeses } from '../CuentaPorMeses';
import { ErrorConReintento } from '../ErrorConReintento';
import { EstadoVacio } from '../EstadoVacio';
import { Esqueleto } from '../Esqueleto';
import { resumenDeSaldo } from '../existente/SaldoDeAntes';
import { Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';
import { Apoyo, Seccion } from '../Textos';
import { rutaAcuerdo, rutaProponerAcuerdo } from './rutas';

export function useCuentaDe(rol: RolDePago, contratoId: string) {
  const suya = useEstadoCuenta(contratoId, rol === 'arrendador');
  const mia = useEstadoCuentaInquilino(contratoId, rol === 'inquilino');
  return rol === 'arrendador' ? suya : mia;
}

export function OtrosCobros({ arriendo }: { arriendo: Arriendo }) {
  const { rol, contratoId, otra, lugar } = arriendo;
  const volver = useVolver(rutaArriendo(arriendo, 'estado-cuenta'));
  const consulta = useCuentaDe(rol, contratoId);
  useRefrescarAlEnfocar(consulta);
  const cuenta = consulta.data;
  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo="Otros cobros y acuerdos"
          bajada={rol === 'arrendador' ? `${otra}, ${lugar}` : lugar}
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos={cuenta !== undefined} />
      {cuenta === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento
            que="los otros cobros"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )
      ) : (
        <Contenido arriendo={arriendo} cuenta={cuenta} />
      )}
    </Pantalla>
  );
}

function Contenido({ arriendo, cuenta }: { arriendo: Arriendo; cuenta: EstadoCuenta }) {
  const router = useRouter();
  const { rol } = arriendo;
  const cobros = cuenta.otros_cobros ?? [];
  const saldo = cuenta.saldo_anterior;
  const porVenir = cuenta.descuentos_por_venir ?? [];
  const descuentos = cuentaDeDescuentos(porVenir, cuenta, { rol, aceptado: true });
  const acuerdos = useAcuerdos(rol, arriendo.contratoId);
  const lista = acuerdos.data?.acuerdos ?? [];
  const abierto = lista.some((a) => a.estado === 'PROPUESTO' || a.estado === 'VIGENTE');
  const nada =
    cobros.length === 0 &&
    !saldo &&
    porVenir.length === 0 &&
    acuerdos.data !== undefined &&
    lista.length === 0;
  return (
    <>
      {acuerdos.isPending ? <Esqueleto filas={2} /> : null}
      {nada ? (
        <EstadoVacio
          dibujo="monedas"
          titulo="No hay cobros aparte"
          detalle="Aquí salen la parte de un arreglo que se acepte pagar y los acuerdos."
        />
      ) : null}
      {lista.length > 0 ? (
        <Grupo testID="acuerdos">
          <Seccion>Acuerdos de pago</Seccion>
          {lista.map((a) => (
            <Fila
              key={a.id}
              testID={`acuerdo-${a.id}`}
              dibujo="calendario"
              titulo={`${textoCuotas(a.cuotas.length)}, ${centavosAPesosTexto(a.total_centavos)}`}
              detalle={
                a.estado === 'VIGENTE'
                  ? a.con_cuota_vencida
                    ? 'Hay una cuota vencida'
                    : `Faltan ${centavosAPesosTexto(a.pendiente_centavos)}`
                  : textoEstado(a)
              }
              tono={a.estado === 'VIGENTE' && a.con_cuota_vencida ? 'rojo' : 'apoyo'}
              onPress={() => router.push(rutaAcuerdo(arriendo, a.id))}
            />
          ))}
        </Grupo>
      ) : null}
      {acuerdos.isLoadingError ? (
        <ErrorConReintento
          que="los acuerdos"
          error={acuerdos.error}
          onReintentar={() => void acuerdos.refetch()}
        />
      ) : null}
      {cobros.length > 0 ? (
        <Grupo testID="cobros-de-arreglos">
          <Seccion>De arreglos</Seccion>
          {cobros.map((c) => (
            <CobroAparte key={c.cobro_arreglo_id} arriendo={arriendo} cuenta={cuenta} cobro={c} />
          ))}
        </Grupo>
      ) : null}
      {porVenir.length > 0 ? (
        <Grupo testID="descuentos-por-venir">
          <Seccion>
            {rol === 'arrendador' ? 'Lo que le vas a descontar' : 'Lo que te van a descontar'}
          </Seccion>
          <CuentaPorMeses renglones={descuentos.renglones} />
          {descuentos.conArriendoDeHoy ? <Apoyo>Con el arriendo de hoy.</Apoyo> : null}
        </Grupo>
      ) : null}
      {saldo ? (
        <Fila
          testID="fila-saldo"
          dibujo="carpeta"
          titulo="Saldo de antes"
          {...resumenDeSaldo(saldo, cuenta.acuerdo_vigente?.cubre_saldo_anterior)}
          onPress={() => router.push(rutaArriendo(arriendo, 'saldo'))}
        />
      ) : null}
      {!abierto && (acuerdos.data?.se_puede_cubrir.length ?? 0) > 0 ? (
        <Boton
          testID="proponer-acuerdo"
          variante="secundario"
          titulo={rol === 'arrendador' ? 'Proponerle pagar en cuotas' : 'Pedir pagar en cuotas'}
          onPress={() => router.push(rutaProponerAcuerdo(arriendo))}
        />
      ) : null}
    </>
  );
}

function CobroAparte({
  arriendo,
  cuenta,
  cobro,
}: {
  arriendo: Arriendo;
  cuenta: EstadoCuenta;
  cobro: OtroCobro;
}) {
  const router = useRouter();
  const { rol, contratoId } = arriendo;
  const enAcuerdo =
    cuenta.acuerdo_vigente?.cobros_arreglo.includes(cobro.cobro_arreglo_id) ?? false;
  const detalle =
    cobro.pendiente === 0
      ? (cobro.perdonado ?? 0) > 0
        ? 'Se perdonó lo que faltaba'
        : 'Ya se pagó'
      : enAcuerdo
        ? 'Se paga con las cuotas del acuerdo'
        : cobro.pagado > 0
          ? `Van ${centavosAPesosTexto(cobro.pagado)}. Faltan ${centavosAPesosTexto(cobro.pendiente)}`
          : `Faltan ${centavosAPesosTexto(cobro.pendiente)}`;
  return (
    <>
      <Fila
        testID={`cobro-${cobro.cobro_arreglo_id}`}
        dibujo="herramientas"
        titulo={tituloDeCobro(cobro.titulo)}
        detalle={detalle}
        onPress={() =>
          router.push(rutaCobroDeArreglo(rol, cobro.solicitud_id, cobro.cobro_arreglo_id))
        }
      />
      {cobro.pendiente > 0 && !enAcuerdo ? (
        <Enlace
          alInicio
          testID={`pagar-${cobro.cobro_arreglo_id}`}
          titulo={rol === 'arrendador' ? 'Anotar un abono' : 'Pagar o abonar'}
          accessibilityLabel={`${rol === 'arrendador' ? 'Anotar un abono' : 'Pagar o abonar'}, ${tituloDeCobro(cobro.titulo)}`}
          onPress={() =>
            router.push(rutaPagarAparte(rol, contratoId, { cobroId: cobro.cobro_arreglo_id }))
          }
        />
      ) : null}
    </>
  );
}
