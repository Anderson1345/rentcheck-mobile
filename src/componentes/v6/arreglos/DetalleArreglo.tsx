import { StyleSheet, View } from 'react-native';

import { cambiarEstadoSolicitud, type SolicitudArrendador } from '../../../api/mantenimiento';
import { useAccionSolicitud } from '../../../consultas/mantenimiento';
import { textoHace } from '../../../inquilino/miPanel';
import { dibujoDeArreglo } from '../../../mantenimiento/presentacion';
import {
  type AccionEstado,
  accionesDeEstado,
  textoConfirmacion,
  TEXTO_YA_RESUELTA,
} from '../../../mantenimiento/reglas';
import { primerNombre } from '../../../pagos/presentacion';
import { v6 } from '../../../tema';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { confirmarAccion, MensajeAccion } from '../../contratos/AccionesContrato';
import { type AdjuntoFresco, AdjuntoSolicitud } from './AdjuntoArreglo';
import { AvisoEmergencia } from '../AvisoEmergencia';
import { Boton } from '../Boton';
import { CabeceraLugar } from '../Cabeceras';
import { Contacto } from '../Contacto';
import { enDosLineas } from './FilaDeArreglo';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';

interface Props {
  arreglo: SolicitudArrendador;
  /** Vuelve a pedir el arreglo (para tener la URL del adjunto fresca). */
  refrescar: () => Promise<AdjuntoFresco | null | undefined>;
  onVolver: () => void;
}

const ocupado = (fase: string) => fase === 'enviando' || fase === 'verificando';
const ESTADO = { PENDIENTE: '', EN_PROCESO: 'Ya lo estás arreglando', RESUELTO: 'Terminado' } as const;

/** Los botones que permite el estado y lo que pasó con el envío (éxito, error, verificación). */
function useAcciones(arreglo: SolicitudArrendador) {
  const iniciar = useAccionSolicitud(arreglo.id, 'iniciarSolicitud');
  const resolver = useAccionSolicitud(arreglo.id, 'resolverSolicitud');
  const trabajando = ocupado(iniciar.fase) || ocupado(resolver.fase);
  const acciones = accionesDeEstado(arreglo.estado);
  const donde = `${arreglo.unidad.nombre}, ${arreglo.unidad.inmueble.direccion}.`;

  function pedir(accion: AccionEstado) {
    const texto = textoConfirmacion(accion);
    confirmarAccion(texto.titulo, `${donde} ${texto.mensaje}`, texto.confirmar, () => {
      if (accion === 'iniciar') {
        void iniciar.iniciar(() => cambiarEstadoSolicitud(arreglo.id, 'EN_PROCESO'));
      } else {
        void resolver.iniciar(() => cambiarEstadoSolicitud(arreglo.id, 'RESUELTO'));
      }
    });
  }

  // Fuera de los botones: un 409 refresca el arreglo y el mensaje debe seguir a la vista.
  const mensajes = (
    <>
      {iniciar.fase === 'exito' ? (
        <Aviso tono="exito" mensaje="Listo: quedó como «Ya lo estás arreglando»." />
      ) : null}
      {resolver.fase === 'exito' ? (
        <Aviso tono="exito" mensaje="Listo: el arreglo quedó terminado." />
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
  if (acciones.length === 0) return { pie: null, enContenido: mensajes };
  const nombre = arreglo.inquilino.nombre ? primerNombre(arreglo.inquilino.nombre) : 'Tu inquilino';
  return {
    enContenido: null,
    pie: (
      <>
        {mensajes}
        {acciones.map(({ accion, titulo }) => {
          const actual = accion === 'iniciar' ? iniciar : resolver;
          return (
            <Boton
              key={accion}
              titulo={titulo}
              detalle={accion === 'resolver' ? `${nombre} lo verá terminado` : undefined}
              tituloCargando="Guardando…"
              cargando={ocupado(actual.fase)}
              deshabilitado={trabajando && !ocupado(actual.fase)}
              variante={accion === 'resolver' ? 'principal' : 'secundario'}
              onPress={() => pedir(accion)}
            />
          );
        })}
      </>
    ),
  };
}

/** Un arreglo (v6, pantalla 33): la foto que mandaron, lo que contaron y qué hacer. */
export function DetalleArreglo({ arreglo, refrescar, onVolver }: Props) {
  const { inquilino, unidad } = arreglo;
  const { pie, enContenido } = useAcciones(arreglo);
  const nombre = inquilino.nombre ?? 'tu inquilino';
  const urgente = arreglo.urgencia === 'ALTO' && arreglo.estado !== 'RESUELTO';
  const titulo = enDosLineas(arreglo.descripcion);
  const cabecera = {
    tema: 'durazno',
    dibujo: dibujoDeArreglo(arreglo.descripcion),
    descripcion: 'Foto del arreglo',
    ceja: {
      fuerte: urgente ? 'Urgente' : undefined,
      texto: [ESTADO[arreglo.estado], textoHace(arreglo.creado_en)].filter(Boolean).join(', '),
    },
    titulo,
    bajada: [
      [unidad.nombre, inquilino.nombre].filter(Boolean).join(', '),
      unidad.inmueble.direccion,
    ].join('\n'),
    onVolver,
  } as const;
  const adjunto = {
    solicitudId: arreglo.id,
    tipo: arreglo.adjunto_tipo,
    url: arreglo.adjunto_url,
    obtenerFresco: refrescar,
  };
  return (
    <Pantalla
      cabecera={
        arreglo.adjunto_tipo === 'IMAGEN' ? (
          <AdjuntoSolicitud {...adjunto} cabecera={cabecera} />
        ) : (
          <CabeceraLugar {...cabecera} uri={null} />
        )
      }
      pie={pie}
    >
      {arreglo.estado === 'RESUELTO' || enContenido ? (
        <Grupo>
          {arreglo.estado === 'RESUELTO' ? (
            <Seccion color={v6.colores.verde}>{TEXTO_YA_RESUELTA}</Seccion>
          ) : null}
          {enContenido}
        </Grupo>
      ) : null}
      <Grupo testID="protagonista-solicitud">
        {/* Lo que ya se lee completo arriba no se repite. */}
        {titulo === arreglo.descripcion.trim() ? null : (
          <View style={estilos.burbuja}>
            <Cuerpo>{arreglo.descripcion}</Cuerpo>
          </View>
        )}
        <Apoyo>
          {inquilino.nombre
            ? `${primerNombre(inquilino.nombre)} lo reportó el ${formatearFechaLarga(arreglo.creado_en)}.`
            : `Lo reportaron el ${formatearFechaLarga(arreglo.creado_en)}.`}
        </Apoyo>
      </Grupo>
      {urgente ? <AvisoEmergencia /> : null}
      {arreglo.adjunto_tipo !== 'IMAGEN' ? <AdjuntoSolicitud {...adjunto} /> : null}
      <Contacto nombre={nombre} telefono={inquilino.telefono} />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  burbuja: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 24,
    borderBottomLeftRadius: 6,
    backgroundColor: v6.colores.relleno,
  },
});
