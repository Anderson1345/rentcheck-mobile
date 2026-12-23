import { AvisoEmergencia } from '../AvisoEmergencia';
import { Ceja } from '../Ceja';
import { Titular } from '../Titular';
import { distintivoArreglo, estadoYFecha } from './textos';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { cambiarEstadoSolicitud, type SolicitudArrendador } from '@/api/mantenimiento';
import { useAccionSolicitud } from '@/consultas/mantenimiento';
import {
  type AccionEstado,
  accionesDeEstado,
  textoConfirmacion,
  TEXTO_YA_RESUELTA,
} from '@/mantenimiento/reglas';
import { espaciado } from '@/tema';
import { Aviso } from '@/componentes/Aviso';
import { Boton } from '../Boton';
import { confirmarAccion, MensajeAccion } from '@/componentes/contratos/AccionesContrato';
import { estilosPaso } from '../formulario/Controles';
import { PantallaV5 } from '../PantallaV5';
import { type AdjuntoFresco, AdjuntoSolicitud } from './AdjuntoArreglo';

interface Props {
  solicitud: SolicitudArrendador;
  /** Vuelve a pedir la solicitud (para tener la URL del adjunto fresca). */
  refrescar: () => Promise<AdjuntoFresco | null | undefined>;
}

const ocupado = (fase: string) => fase === 'enviando' || fase === 'verificando';

/**
 * El cambio de estado: los botones que permite el estado y lo que pasó con el envío (éxito, error,
 * verificación). Va en la barra fija; con la solicitud resuelta no hay barra.
 */
function useAcciones(solicitud: SolicitudArrendador) {
  const iniciar = useAccionSolicitud(solicitud.id, 'iniciarSolicitud');
  const resolver = useAccionSolicitud(solicitud.id, 'resolverSolicitud');
  const trabajando = ocupado(iniciar.fase) || ocupado(resolver.fase);
  const acciones = accionesDeEstado(solicitud.estado);
  const resumen = `${solicitud.unidad.nombre} · ${solicitud.unidad.inmueble.direccion}.`;

  function pedir(accion: AccionEstado) {
    const texto = textoConfirmacion(accion);
    confirmarAccion(texto.titulo, `${resumen} ${texto.mensaje}`, texto.confirmar, () => {
      if (accion === 'iniciar') {
        void iniciar.iniciar(() => cambiarEstadoSolicitud(solicitud.id, 'EN_PROCESO'));
      } else {
        void resolver.iniciar(() => cambiarEstadoSolicitud(solicitud.id, 'RESUELTO'));
      }
    });
  }

  // Fuera de los botones: un 409 refresca la solicitud y el mensaje debe seguir a la vista.
  const mensajes = (
    <>
      {iniciar.fase === 'exito' ? (
        <Aviso tono="exito" mensaje="Solicitud marcada en proceso." />
      ) : null}
      {resolver.fase === 'exito' ? (
        <Aviso tono="exito" mensaje="Solicitud marcada como resuelta." />
      ) : null}
      <MensajeAccion
        fase={iniciar.fase}
        error={iniciar.error}
        onVerificar={() => void iniciar.verificar()}
      />
      <MensajeAccion
        fase={resolver.fase}
        error={resolver.error}
        onVerificar={() => void resolver.verificar()}
      />
    </>
  );

  const barra =
    acciones.length === 0 ? null : (
      <View style={estilos.grupo}>
        {mensajes}
        {acciones.map(({ accion, titulo }) => {
          const actual = accion === 'iniciar' ? iniciar : resolver;
          return (
            <Boton
              key={accion}
              titulo={titulo}
              tituloCargando="Enviando…"
              cargando={ocupado(actual.fase)}
              deshabilitado={trabajando && !ocupado(actual.fase)}
              variante={accion === 'resolver' ? 'tinta' : 'linea'}
              onPress={() => pedir(accion)}
            />
          );
        })}
      </View>
    );

  // Resuelta: no hay barra; el texto y lo que pasó con el último envío van en el contenido.
  const enContenido =
    acciones.length === 0 ? (
      <View style={estilos.grupo}>
        <Text style={estilosPaso.titulo}>{TEXTO_YA_RESUELTA}</Text>
        {mensajes}
      </View>
    ) : null;

  return { barra, enContenido };
}

export function DetalleSolicitudArrendador({ solicitud, refrescar }: Props) {
  const { inquilino, unidad } = solicitud;
  const { barra, enContenido } = useAcciones(solicitud);
  const telefono = inquilino.telefono;
  const adjunto = (
    <AdjuntoSolicitud
      solicitudId={solicitud.id}
      tipo={solicitud.adjunto_tipo}
      url={solicitud.adjunto_url}
      obtenerFresco={refrescar}
    />
  );
  return (
    <PantallaV5
      titulo="Solicitud"
      ceja={`${unidad.nombre} · ${unidad.inmueble.direccion}`}
      respaldo="/mantenimiento"
      pie={barra}
    >
      {solicitud.adjunto_tipo === 'IMAGEN' ? adjunto : null}
      <View testID="protagonista-solicitud" style={estilos.grupo}>
        <Titular nivel="seccion">{solicitud.descripcion}</Titular>
        <Ceja>{estadoYFecha(solicitud.estado, solicitud.creado_en)}</Ceja>
        {distintivoArreglo(solicitud.urgencia) ? (
          <Ceja>{distintivoArreglo(solicitud.urgencia)}</Ceja>
        ) : null}
      </View>
      {solicitud.urgencia === 'ALTO' ? <AvisoEmergencia /> : null}
      {enContenido}
      <View style={estilos.grupo}>
        <Ceja>Inquilino</Ceja>
        <Text style={estilosPaso.titulo}>{inquilino.nombre ?? 'Inquilino sin datos'}</Text>
        {telefono ? (
          <Boton
            titulo="Llamar"
            variante="linea"
            onPress={() => void Linking.openURL(`tel:${telefono}`).catch(() => undefined)}
          />
        ) : null}
      </View>
      {solicitud.adjunto_tipo !== 'IMAGEN' ? adjunto : null}
    </PantallaV5>
  );
}

const estilos = StyleSheet.create({ grupo: { gap: espaciado.xs } });
