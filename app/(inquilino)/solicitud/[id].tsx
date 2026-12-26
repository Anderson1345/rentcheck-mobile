import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import {
  type DetalleInquilino,
  responderArreglo,
  type SolicitudInquilino,
} from '@/api/mantenimiento';
import { Aviso } from '@/componentes/Aviso';
import { Enlace } from '@/componentes/v6/Acciones';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AdjuntoSolicitud } from '@/componentes/v6/arreglos/AdjuntoArreglo';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { useNombreDeQuienArrienda } from '@/componentes/v6/arreglos/CargaArreglo';
import { enDosLineas } from '@/componentes/v6/arreglos/FilaDeArreglo';
import { LoQueHaPasado } from '@/componentes/v6/arreglos/LoQueHaPasado';
import { QuienPaga } from '@/componentes/v6/arreglos/QuienPaga';
import { Boton } from '@/componentes/v6/Boton';
import { Burbuja } from '@/componentes/v6/Burbuja';
import { CabeceraLugar, CabeceraMomento, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { diaYMes } from '@/componentes/v6/inquilino/formato';
import { Pasos, type PasoV6 } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo, Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { esNoEncontrado, useContratoInquilino } from '@/consultas/inquilino';
import { useMiSolicitud } from '@/consultas/mantenimiento';
import { useEnvio } from '@/consultas/useEnvio';
import {
  cobroVigente,
  comoEmpezo,
  conSeguimiento,
  faltaSuRespuesta,
  MAXIMO_SEGUIMIENTOS,
  textoDias,
  textoReabierto,
  textoVisita,
} from '@/mantenimiento/detalle';
import { dibujoDeArreglo, tituloDeArreglo } from '@/mantenimiento/presentacion';
import { conMayuscula } from '@/pagos/presentacion';

/** Qué ha pasado y qué falta. Las fechas que el servidor no da no se inventan. */
function pasosDe(s: SolicitudInquilino): PasoV6[] {
  const visita = textoVisita(s.visita_en, s.visita_franja);
  return [
    {
      dibujo: 'sobre',
      cuando: `El ${diaYMes(comoEmpezo(s).cuando)}`,
      que: !comoEmpezo(s).pedido
        ? 'Lo anotaron'
        : s.anotada_por === 'ARRENDADOR'
          ? 'Lo pediste'
          : 'Lo enviaste',
    },
    ...(visita && s.estado !== 'RESUELTO'
      ? [{ dibujo: 'calendario', cuando: 'Van a ir', que: visita } as const]
      : []),
    {
      dibujo: 'herramientas',
      cuando: s.estado === 'PENDIENTE' ? 'Aún no empieza' : 'Después',
      que: s.estado === 'RESUELTO' ? 'Lo arreglaron' : 'Tu arrendador lo arregla',
      apagado: s.estado === 'PENDIENTE',
    },
    {
      dibujo: 'medalla',
      cuando: s.estado === 'RESUELTO' ? 'Terminado' : 'Te avisamos',
      que: 'Queda listo',
      apagado: s.estado !== 'RESUELTO',
    },
  ];
}

/** Ya terminado: cuándo se pidió, cuándo quedó y cuánto tomó. */
function datosDeCierre(s: SolicitudInquilino): PasoV6[] {
  const dias = s.dias_que_tomo ?? null;
  const veces = s.veces_reabierta ?? 0;
  return [
    {
      dibujo: 'calendario',
      cuando: comoEmpezo(s).pedido ? 'Se pidió' : 'Se anotó',
      que: `El ${diaYMes(comoEmpezo(s).cuando)}`,
    },
    ...(s.resuelta_en
      ? [
          {
            dibujo: 'calendario_ok',
            cuando: 'Quedó listo',
            que: `El ${diaYMes(s.resuelta_en)}`,
          } as const,
        ]
      : []),
    ...(dias !== null
      ? [{ dibujo: 'reloj', cuando: 'Se demoró', que: textoDias(dias) } as const]
      : []),
    ...(veces > 0
      ? [
          {
            dibujo: 'calendario_x',
            cuando: 'Ya se había arreglado',
            que: textoReabierto(veces),
          } as const,
        ]
      : []),
  ];
}

const URGENCIA = {
  ALTO: 'Lo pediste urgente',
  MEDIO: 'Lo pediste para pronto',
  BAJO: 'Puede esperar',
};

// Un arreglo pedido (v6, pantalla 86; nombre propio: dos grupos de rutas no pueden compartir URL). Cuando dicen que ya
// quedó, aquí se responde si es así. Nunca muestra cuánto costó ni la factura, salvo que propongan pagar.
// El adjunto vuelve a pedir la solicitud antes de mostrarse o abrirse: su URL firmada caduca.
export default function DetalleSolicitudInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const volver = useVolver('/solicitudes');
  const consulta = useMiSolicitud(id);
  const [refrescando, setRefrescando] = useState(false);
  const router = useRouter();
  const envio = useEnvio('inquilino');
  const contratoId = consulta.data?.contrato_id ?? null;
  const otra = useNombreDeQuienArrienda(contratoId);
  const contrato = useContratoInquilino(contratoId ?? '', contratoId !== null).data;

  async function arrastrar() {
    setRefrescando(true);
    try {
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  }

  const solicitud = consulta.data;
  if (solicitud === undefined) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Arreglo" onVolver={volver} />}>
        {consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : esNoEncontrado(consulta.error) ? (
          <EstadoVacio
            dibujo="herramientas"
            titulo="No encontramos este arreglo"
            detalle="Puede que ya no exista o que no tengas acceso."
          />
        ) : (
          <ErrorConReintento
            que="el arreglo"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )}
      </Pantalla>
    );
  }

  const cabecera = {
    tema: 'durazno',
    dibujo: dibujoDeArreglo(solicitud.descripcion),
    descripcion: 'Foto del arreglo',
    titulo: enDosLineas(tituloDeArreglo(solicitud)),
    onVolver: volver,
  } as const;
  // Con throwOnError un fallo de red llega a quien abre el archivo como «No pudimos abrir…».
  const refrescar = async (): Promise<DetalleInquilino | undefined> =>
    (await consulta.refetch({ throwOnError: true })).data;
  const ir = (pantalla: string) =>
    router.push({ pathname: `/solicitud/[id]/${pantalla}`, params: { id } } as unknown as Href);
  const completo = conSeguimiento(solicitud);
  const listo = solicitud.estado === 'RESUELTO';
  const porResponder = completo && faltaSuRespuesta(solicitud);
  const vigente = contrato?.estado === 'ACTIVO';
  const adjunto = {
    solicitudId: solicitud.id,
    tipo: solicitud.adjunto_tipo,
    url: solicitud.adjunto_url,
    obtenerFresco: refrescar,
  };
  return (
    <Pantalla
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        porResponder ? (
          <CabeceraMomento
            tema="menta"
            dibujo={cabecera.dibujo}
            titulo="¿Quedó bien?"
            bajada={`${cabecera.titulo}. ${conMayuscula(otra)} dice que ya está listo`}
            onVolver={volver}
          />
        ) : solicitud.adjunto_tipo === 'IMAGEN' ? (
          <AdjuntoSolicitud {...adjunto} cabecera={cabecera} />
        ) : (
          <CabeceraLugar {...cabecera} uri={null} />
        )
      }
      pie={
        porResponder ? (
          <>
            {envio.error ? <Aviso mensaje={envio.error} /> : null}
            <Boton
              testID="quedo-bien"
              titulo="Sí, quedó bien"
              cargando={envio.enviando}
              onPress={() => void envio.enviar(() => responderArreglo(id, 'QUEDO_BIEN'))}
            />
            {vigente ? (
              <Boton
                testID="sigue-danado"
                variante="secundario"
                titulo="Sigue dañado"
                deshabilitado={envio.enviando}
                onPress={() => ir('sigue')}
              />
            ) : null}
          </>
        ) : undefined
      }
    >
      <QuienPaga arreglo={solicitud} rol="inquilino" otra={otra} />
      <Grupo testID="como-va">
        {completo && listo ? (
          <Pasos sueltos pasos={datosDeCierre(solicitud)} />
        ) : (
          <>
            <Seccion>Cómo va</Seccion>
            <Pasos pasos={pasosDe(solicitud)} />
          </>
        )}
        {porResponder ? (
          <Apoyo>Si quedó bien, se cierra. Si después se daña otra vez, pides uno nuevo.</Apoyo>
        ) : null}
      </Grupo>
      <Grupo testID="protagonista-solicitud">
        <Seccion>
          {solicitud.anotada_por === 'ARRENDADOR' ? 'Lo que se anotó' : 'Lo que escribiste'}
        </Seccion>
        <Burbuja>
          <Cuerpo>{solicitud.descripcion}</Cuerpo>
        </Burbuja>
        {solicitud.anotada_por === 'ARRENDADOR' ? null : (
          <Apoyo>{URGENCIA[solicitud.urgencia]}</Apoyo>
        )}
      </Grupo>
      {solicitud.adjunto_tipo !== 'IMAGEN' || porResponder ? (
        <AdjuntoSolicitud {...adjunto} />
      ) : null}
      {completo ? (
        <>
          <LoQueHaPasado arreglo={solicitud} rol="inquilino" otra={otra} refrescar={refrescar} />
          {(solicitud.seguimientos ?? []).length < MAXIMO_SEGUIMIENTOS ? (
            <Boton
              testID="agregar-al-arreglo"
              variante="secundario"
              icono="mas"
              titulo="Agregar una nota, foto o factura"
              onPress={() => ir('agregar')}
            />
          ) : null}
          {vigente && !cobroVigente(solicitud) ? (
            <Enlace
              testID="pedir-descuento"
              titulo="Lo pagué yo: pedir que me lo descuenten"
              onPress={() => ir('descuento')}
            />
          ) : null}
        </>
      ) : null}
    </Pantalla>
  );
}
