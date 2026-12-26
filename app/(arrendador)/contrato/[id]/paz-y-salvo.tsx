import { type Href, useLocalSearchParams, useRouter } from 'expo-router';

import type { ContratoDetalle } from '@/api/contratos';
import { obtenerPazYSalvo } from '@/api/recibos';
import { Aviso } from '@/componentes/Aviso';
import { CargaContrato, confirmarAccion } from '@/componentes/contratos/AccionesContrato';
import { ListaPazYSalvo } from '@/componentes/recibos/PazYSalvo';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { Fila, Pasos } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { IrAResolver } from '@/componentes/v6/decidir/PazCompleto';
import { AnulacionDeQuienArrienda } from '@/componentes/v6/papeles/AnularPaz';
import { useEstadoCuenta } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useEmitirPazYSalvo, usePazYSalvo } from '@/consultas/recibos';
import { admitePazYSalvo } from '@/contratos/pazYSalvo';
import { resumenPeriodosUnidad } from '@/inmuebles/periodosUnidad';
import { primerNombre, textoDebe } from '@/pagos/presentacion';

/** Lo que dice el aviso antes de crearlo: qué certifica y qué no. */
export const AVISO_EMITIR_PAZ_Y_SALVO =
  'Certifica que el inquilino está al día en cánones hasta hoy. No cubre servicios públicos, administración, daños ni depósito.';

// El paz y salvo de un contrato (v6, pantalla 42). Si el estado de cuenta dice que debe, el botón lleva a lo que
// debe; si está al día, lo crea; si no se sabe, también se ofrece y decide el servidor, que explica cada motivo.
export default function PazYSalvoContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato id={id} titulo="Paz y salvo">
      {(contrato) => <PazYSalvo contrato={contrato} />}
    </CargaContrato>
  );
}

function PazYSalvo({ contrato: c }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const volver = useVolver('/contratos-arrendador');
  const cuenta = useEstadoCuenta(c.id);
  const lista = usePazYSalvo(c.id);
  const emision = useEmitirPazYSalvo(c.id);
  useRefrescarAlEnfocar(cuenta);

  const nombre = primerNombre(c.inquilino.nombre);
  const admite = admitePazYSalvo(c.estado);
  const resumen = cuenta.data ? resumenPeriodosUnidad(cuenta.data.periodos) : undefined;
  const meses = resumen?.vencidos.length ?? 0;
  const debe = admite && meses > 0;
  const enRevision = resumen?.proximo?.estado === 'EN_REVISION';
  // Lo que se debe aparte de los meses tampoco deja crearlo.
  const debeAparte =
    (cuenta.data?.saldo_anterior?.pendiente ?? 0) > 0 ||
    (cuenta.data?.otros_cobros ?? []).some((o) => o.pendiente > 0);
  const alDia =
    admite &&
    resumen !== undefined &&
    !debe &&
    !enRevision &&
    !debeAparte &&
    !cuenta.data?.acuerdo_vigente;

  function pedir() {
    if (emision.fase !== 'inactivo') return;
    confirmarAccion('Crear paz y salvo', AVISO_EMITIR_PAZ_Y_SALVO, 'Crear', () => {
      void emision.emitir();
    });
  }

  let boton = null;
  if (debe) {
    boton = (
      <Boton
        titulo="Ver lo que debe"
        onPress={() =>
          router.push({ pathname: '/contrato/[id]/estado-cuenta', params: { id: c.id } })
        }
      />
    );
  } else if (admite && emision.fase === 'incierto') {
    boton = <Boton titulo="Verificar" onPress={() => void emision.verificar()} />;
  } else if (admite) {
    boton = (
      <Boton
        titulo="Crear paz y salvo"
        tituloCargando={emision.fase === 'verificando' ? 'Verificando…' : 'Creando…'}
        cargando={emision.fase === 'enviando' || emision.fase === 'verificando'}
        onPress={pedir}
      />
    );
  }

  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema={debe ? 'rojoSuave' : alDia ? 'menta' : 'cielo'}
          titulo={debe ? 'Todavía no se puede' : alDia ? `${nombre} está al día` : 'Paz y salvo'}
          bajada={
            debe
              ? `${nombre} ${textoDebe(meses).toLowerCase()}`
              : alDia
                ? 'Ya puedes darle el paz y salvo'
                : `${nombre}, ${c.unidad.nombre}`
          }
          dibujo="medalla"
          onVolver={volver}
        />
      }
      pie={boton}
    >
      {emision.emitido ? (
        <Aviso
          tono="exito"
          mensaje={
            emision.emitido.nuevo
              ? `Paz y salvo ${emision.emitido.etiqueta} creado`
              : 'Ya creaste el paz y salvo de hoy'
          }
        />
      ) : null}
      {emision.error ? (
        <Grupo>
          <Aviso mensaje={emision.error.mensaje} />
          <IrAResolver variante="secundario" contratoId={c.id} motivo={emision.error.motivo} />
        </Grupo>
      ) : null}
      <Cuerpo>El paz y salvo es el papel que dice que ya no te deben nada.</Cuerpo>
      {admite ? (
        <Fila
          testID="paz-completo"
          dibujo="medalla"
          titulo="Uno completo"
          detalle="Arriendo, servicios, cómo quedó el lugar y las llaves"
          onPress={() =>
            router.push({
              pathname: '/contrato/[id]/paz-completo',
              params: { id: c.id },
            } as unknown as Href)
          }
        />
      ) : null}
      <Grupo testID="seccion-paz-y-salvo">
        <ListaPazYSalvo
          consulta={lista}
          obtener={(documentoId) => obtenerPazYSalvo(c.id, documentoId)}
          bajoCada={(documento) => (
            <AnulacionDeQuienArrienda contratoId={c.id} otra={nombre} documento={documento} />
          )}
        />
      </Grupo>
      <Grupo>
        <Seccion>Cómo funciona</Seccion>
        <Pasos
          pasos={[
            { dibujo: 'monedas', cuando: 'Primero', que: 'Los pagos quedan al día' },
            {
              dibujo: 'contrato',
              cuando: 'Después',
              que: admite ? 'Tú lo creas con un botón' : 'Lo creas con el contrato activo o terminado',
            },
            { dibujo: 'celular', cuando: 'Al final', que: 'Cualquiera puede comprobarlo' },
          ]}
        />
      </Grupo>
    </Pantalla>
  );
}
