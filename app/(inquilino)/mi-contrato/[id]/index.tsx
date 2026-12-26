import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import type { ContratoInquilinoDetalle } from '@/api/inquilino';
import { EnCursoInquilino } from '@/componentes/inquilino/AccionesInquilino';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraLugar, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Contacto } from '@/componentes/v6/Contacto';
import { textoFotos } from '@/componentes/v6/contratos/FotosPorZona';
import { Plazo } from '@/componentes/v6/contratos/Plazo';
import { Copiable } from '@/componentes/v6/inquilino/Copiable';
import { estaCerrado, nombreOArrendador } from '@/componentes/v6/inquilino/formato';
import { FilaSaldo } from '@/componentes/v6/existente/SaldoDeAntes';
import { Fila, Pasos } from '@/componentes/v6/Listas';
import { dibujoDeUnidad, type TipoUnidad } from '@/componentes/v6/lugares';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo, Monto, Seccion } from '@/componentes/v6/Textos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useContratoInquilino, useRefrescarSiNoEncontrado } from '@/consultas/inquilino';
import { accionesInquilino } from '@/contratos/acciones';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { primerNombre } from '@/pagos/presentacion';
import { yaExistia } from '@/existente/reglas';
import { v6 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '@/utilidades/fechas';

const TITULO_CERRADO: Partial<Record<ContratoInquilinoDetalle['estado'], string>> = {
  VENCIDO: 'Tu contrato terminó',
  TERMINADO_ANTICIPADAMENTE: 'Tu contrato terminó antes',
  CANCELADO: 'Tu contrato se canceló',
};

// El contrato del inquilino (v6, pantalla 77): cuánto paga, cuánto falta, sus documentos y cómo avisar que se va.
// Todas las condiciones (partes, depósito, subidas) se leen en «Leer o enviar el contrato». `pdf_contrato_url` es
// obsoleto y `fotos_devolucion` no se usa.
export default function MiContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const volver = useVolver('/mi-panel');
  const consulta = useContratoInquilino(id);
  const { data: contrato, isPending, error, refetch } = consulta;
  useRefrescarAlEnfocar(consulta);
  const noEncontrado = useRefrescarSiNoEncontrado(error);
  // Dirección y unidad salen de la lista de contratos (el detalle solo trae el id de la unidad).
  const { lista } = useContratoSeleccionado();
  const resumen = lista.data?.find((c) => c.id === id) ?? null;
  const [refrescando, setRefrescando] = useState(false);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await refetch();
    } finally {
      setRefrescando(false);
    }
  }

  // Un 404 manda sobre cualquier dato en caché: el contrato ya no es del inquilino.
  if (noEncontrado || contrato === undefined) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Tu contrato" onVolver={volver} />}>
        {noEncontrado ? (
          <ContratoNoEncontrado />
        ) : isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="tu contrato" error={error} onReintentar={() => void refetch()} />
        )}
      </Pantalla>
    );
  }

  const cerrado = estaCerrado(contrato.estado);
  const arrendador = contrato.arrendador;
  return (
    <Pantalla
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraLugar
          tema={cerrado ? 'gris' : 'ambarSuave'}
          titulo={TITULO_CERRADO[contrato.estado] ?? 'Tu contrato'}
          bajada={
            resumen ? `${resumen.unidad.nombre}, ${resumen.inmueble.direccion}` : undefined
          }
          uri={contrato.unidad?.foto_principal_url}
          dibujo={dibujoDeUnidad(resumen?.unidad.tipo as TipoUnidad | undefined)}
          descripcion="Foto de tu vivienda"
          renovar={async () => (await refetch()).data?.unidad?.foto_principal_url ?? null}
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos />
      <EnCursoInquilino contrato={contrato} />
      {cerrado ? (
        <Cuerpo>Está guardado y ya no cambia. Sus documentos siguen aquí.</Cuerpo>
      ) : (
        <ComoVa contrato={contrato} />
      )}
      {arrendador ? (
        <Grupo testID="tu-arrendador">
          <Seccion>Tu arrendador</Seccion>
          <Cuerpo>{arrendador.nombre}</Cuerpo>
          <Contacto nombre={arrendador.nombre} telefono={arrendador.telefono} />
        </Grupo>
      ) : null}
      {contrato.datos_recaudo ? (
        <Grupo>
          <Seccion>Dónde se paga</Seccion>
          <Copiable
            testID="datos-recaudo"
            texto={contrato.datos_recaudo}
            boton="Copiar los datos"
            accessibilityLabel="Copiar datos de recaudo"
            copiado="Datos copiados"
            error="No pudimos copiar los datos."
          />
        </Grupo>
      ) : null}
      <Filas contrato={contrato} />
    </Pantalla>
  );
}

/** Cuánto se paga y cuánto falta; si no ha empezado, desde y hasta cuándo. */
function ComoVa({ contrato: c }: { contrato: ContratoInquilinoDetalle }) {
  const programado = c.estado === 'PROGRAMADO';
  return (
    <>
      <View testID="cifras-contrato">
        <Cuerpo color={v6.colores.apoyo}>{programado ? 'Pagarás al mes' : 'Pagas al mes'}</Cuerpo>
        <Monto>{centavosAPesosTexto(c.canon_centavos)}</Monto>
        <Cuerpo color={v6.colores.apoyo}>{`A más tardar el ${c.dia_pago}`}</Cuerpo>
      </View>
      {programado ? (
        <Pasos
          pasos={[
            {
              dibujo: 'calendario',
              cuando: 'Empieza',
              que: `El ${formatearFechaLarga(c.fecha_inicio)}`,
            },
            { dibujo: 'bandera', cuando: 'Termina', que: `El ${formatearFechaLarga(c.fecha_fin)}` },
          ]}
        />
      ) : (
        <Plazo
          inicio={c.fecha_inicio}
          fin={c.fecha_fin}
          hoy={hoyBogota()}
          quienAlarga={nombreOArrendador(
            c.arrendador ? primerNombre(c.arrendador.nombre) : undefined,
          )}
        />
      )}
    </>
  );
}

function Filas({ contrato: c }: { contrato: ContratoInquilinoDetalle }) {
  const router = useRouter();
  const permite = accionesInquilino(c);
  const abrir = (pantalla: string) =>
    router.push({
      pathname: `/mi-contrato/[id]/${pantalla}`,
      params: { id: c.contratoId },
    } as unknown as Href);
  const fotos = c.fotos_entrega.length;
  return (
    <>
      <Grupo testID="documentos-contrato">
        <Seccion>Documentos</Seccion>
        <Fila
          dibujo="contrato"
          titulo={
            yaExistia(c) ? 'Registrado, sin contrato de RentCheck' : 'Leer o enviar el contrato'
          }
          detalle={yaExistia(c) ? 'El acuerdo que ya tenían' : 'Con todos los datos'}
          onPress={() => abrir('leer')}
        />
        <FilaSaldo saldo={c.saldo_anterior} onPress={() => abrir('saldo')} />
        {fotos > 0 ? (
          <Fila
            dibujo="camara"
            titulo="Fotos de cuando recibiste"
            detalle={textoFotos(fotos)}
            onPress={() => abrir('fotos')}
          />
        ) : null}
        <Fila
          dibujo="medalla"
          titulo="Paz y salvo"
          detalle="Dice que estás al día"
          onPress={() => abrir('paz-y-salvo')}
        />
        <Fila
          testID="historia-del-arriendo"
          dibujo="cuaderno"
          titulo="Historia del arriendo"
          detalle="Lo que ha pasado, con su fecha"
          onPress={() => abrir('historia')}
        />
      </Grupo>
      {permite.darAviso || permite.solicitarTerminacion ? (
        <Fila
          testID="me-quiero-ir"
          dibujo="caja"
          titulo="Me quiero ir"
          detalle="Avisar o pedir irte antes"
          onPress={() => abrir('irme')}
        />
      ) : null}
    </>
  );
}
