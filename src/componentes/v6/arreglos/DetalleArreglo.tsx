import { type Href, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { cambiarEstadoSolicitud, type DetalleArrendador } from '../../../api/mantenimiento';
import { useAccionSolicitud } from '../../../consultas/mantenimiento';
import { textoHace } from '../../../inquilino/miPanel';
import {
  cobroVigente,
  conSeguimiento,
  loQueSigue,
  MAXIMO_SEGUIMIENTOS,
  textoDias,
  textoReabierto,
  textoVisita,
  faltaSuRespuesta,
} from '../../../mantenimiento/detalle';
import { dibujoDeArreglo, tituloDeArreglo } from '../../../mantenimiento/presentacion';
import {
  type AccionEstado,
  accionesDeEstado,
  textoConfirmacion,
  TEXTO_YA_RESUELTA,
} from '../../../mantenimiento/reglas';
import { conMayuscula, primerNombre } from '../../../pagos/presentacion';
import { v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { confirmarAccion, MensajeAccion } from '../../contratos/AccionesContrato';
import { AdjuntoSolicitud } from './AdjuntoArreglo';
import { AvisoEmergencia } from '../AvisoEmergencia';
import { Boton } from '../Boton';
import { CabeceraLugar } from '../Cabeceras';
import { Contacto } from '../Contacto';
import { Enlace } from '../Acciones';
import { AvisoV6, Pasos, type PasoV6 } from '../Listas';
import { otraDelArreglo } from './CargaArreglo';
import { enDosLineas } from './FilaDeArreglo';
import { LoQueHaPasado } from './LoQueHaPasado';
import { QuienPaga } from './QuienPaga';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';

interface Props {
  arreglo: DetalleArrendador;
  /** Vuelve a pedir el arreglo (para tener las URL de sus archivos frescas). */
  refrescar: () => Promise<DetalleArrendador | null | undefined>;
  onVolver: () => void;
}

const ocupado = (fase: string) => fase === 'enviando' || fase === 'verificando';
const ESTADO = {
  PENDIENTE: '',
  EN_PROCESO: 'Ya lo estás arreglando',
  RESUELTO: 'Terminado',
} as const;

/** Los botones que permite el estado y lo que pasó con el envío (éxito, error, verificación). */
function useAcciones(arreglo: DetalleArrendador, ir: (pantalla: string) => void) {
  const iniciar = useAccionSolicitud(arreglo.id, 'iniciarSolicitud');
  const resolver = useAccionSolicitud(arreglo.id, 'resolverSolicitud');
  const trabajando = ocupado(iniciar.fase) || ocupado(resolver.fase);
  const acciones = accionesDeEstado(arreglo.estado);
  const donde = `${arreglo.unidad.nombre}, ${arreglo.unidad.inmueble.direccion}.`;

  function pedir(accion: AccionEstado) {
    // Con lo de la etapa 4, terminarlo pregunta además cómo quedó.
    if (accion === 'resolver' && conSeguimiento(arreglo)) {
      ir('como-quedo');
      return;
    }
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
  const nombre = conMayuscula(otraDelArreglo(arreglo));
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
        {conSeguimiento(arreglo) ? (
          <Enlace
            testID="cambiar-visita"
            titulo={arreglo.visita_en ? 'Cambiar la visita' : 'Poner la visita'}
            onPress={() => ir('datos')}
          />
        ) : null}
      </>
    ),
  };
}

/** Un arreglo (v6, pantalla 33): la foto que mandaron, lo que contaron y qué hacer. */
export function DetalleArreglo({ arreglo, refrescar, onVolver }: Props) {
  const { inquilino, unidad } = arreglo;
  const router = useRouter();
  const ir = (pantalla: string) =>
    router.push({
      pathname: `/mantenimiento/[id]/${pantalla}`,
      params: { id: arreglo.id },
    } as unknown as Href);
  const { pie, enContenido } = useAcciones(arreglo, ir);
  const completo = conSeguimiento(arreglo);
  const otra = otraDelArreglo(arreglo);
  const nombre = inquilino.nombre ?? 'tu inquilino';
  const urgente = arreglo.urgencia === 'ALTO' && arreglo.estado !== 'RESUELTO';
  const cuando = [ESTADO[arreglo.estado], textoHace(arreglo.creado_en)].filter(Boolean).join(', ');
  const titulo = enDosLineas(tituloDeArreglo(arreglo));
  const cabecera = {
    tema: 'durazno',
    dibujo: dibujoDeArreglo(arreglo.descripcion),
    descripcion: 'Foto del arreglo',
    ceja: {
      fuerte: urgente ? 'Urgente' : undefined,
      texto: urgente ? cuando : conMayuscula(cuando),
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
          {completo && faltaSuRespuesta(arreglo) ? (
            <Apoyo>{`${conMayuscula(otra)} todavía no ha dicho si quedó bien.`}</Apoyo>
          ) : null}
          {enContenido}
        </Grupo>
      ) : null}
      <SigueDanado arreglo={arreglo} otra={otra} />
      <QuienPaga arreglo={arreglo} rol="arrendador" otra={otra} />
      <DatosDelArreglo arreglo={arreglo} />
      <Grupo testID="protagonista-solicitud">
        {/* Lo que ya se lee completo arriba no se repite. */}
        {titulo === arreglo.descripcion.trim() ? null : (
          <View style={estilos.burbuja}>
            <Cuerpo>{arreglo.descripcion}</Cuerpo>
          </View>
        )}
        {/* Quién lo pidió o lo anotó, y cuándo, ya está en «Lo que ha pasado». */}
        {completo ? null : (
          <Apoyo>
            {inquilino.nombre
              ? `${primerNombre(inquilino.nombre)} lo reportó el ${formatearFechaLarga(arreglo.creado_en)}.`
              : `Lo reportaron el ${formatearFechaLarga(arreglo.creado_en)}.`}
          </Apoyo>
        )}
      </Grupo>
      {urgente ? <AvisoEmergencia /> : null}
      {arreglo.adjunto_tipo !== 'IMAGEN' ? <AdjuntoSolicitud {...adjunto} /> : null}
      {completo ? (
        <>
          <LoQueHaPasado arreglo={arreglo} rol="arrendador" otra={otra} refrescar={refrescar} />
          {(arreglo.seguimientos ?? []).length < MAXIMO_SEGUIMIENTOS ? (
            <Boton
              testID="agregar-al-arreglo"
              variante="secundario"
              icono="mas"
              titulo="Agregar una nota, foto o factura"
              onPress={() => ir('agregar')}
            />
          ) : null}
        </>
      ) : null}
      <Contacto nombre={nombre} telefono={inquilino.telefono} />
      {completo &&
      (arreglo.costo_centavos ?? 0) > 0 &&
      !cobroVigente(arreglo) &&
      arreglo.contrato_id ? (
        <Enlace
          testID="proponer-cobro"
          titulo={`Proponerle a ${otra} pagar una parte`}
          onPress={() => ir('proponer')}
        />
      ) : null}
      {completo && arreglo.estado === 'RESUELTO' ? (
        <Enlace
          testID="cambiar-datos"
          titulo="Cambiar los datos del arreglo"
          onPress={() => ir('datos')}
        />
      ) : null}
    </Pantalla>
  );
}

/** Ya se había terminado y quien vive ahí dice que no quedó: con sus palabras, sin decir de quién es la culpa. */
function SigueDanado({ arreglo, otra }: { arreglo: DetalleArrendador; otra: string }) {
  if (arreglo.respuesta_inquilino !== 'SIGUE_DANADO' || arreglo.estado === 'RESUELTO') return null;
  return (
    <AvisoV6
      testID="sigue-danado"
      tono="ambar"
      dibujo="herramientas"
      titulo={`${conMayuscula(otra)} dice que sigue dañado`}
      texto={loQueSigue(arreglo)?.texto ?? undefined}
    />
  );
}

function DatosDelArreglo({ arreglo }: { arreglo: DetalleArrendador }) {
  const visita =
    arreglo.estado === 'RESUELTO' ? null : textoVisita(arreglo.visita_en, arreglo.visita_franja);
  const quien = [arreglo.lo_arreglo_nombre, arreglo.lo_arreglo_telefono].filter(Boolean).join(', ');
  const listo = arreglo.estado === 'RESUELTO';
  const costo = arreglo.costo_centavos ?? null;
  const dias = arreglo.dias_que_tomo ?? null;
  const veces = arreglo.veces_reabierta ?? 0;
  const datos: PasoV6[] = [
    ...(visita ? [{ dibujo: 'calendario', cuando: 'Van a ir', que: visita } as const] : []),
    ...(quien
      ? [
          {
            dibujo: 'herramientas',
            cuando: listo ? 'Lo arregló' : 'Lo arregla',
            que: quien,
          } as const,
        ]
      : []),
    ...(costo !== null
      ? [{ dibujo: 'monedas', cuando: 'Costó', que: centavosAPesosTexto(costo) } as const]
      : []),
    ...(dias !== null ? [{ dibujo: 'reloj', cuando: 'Tomó', que: textoDias(dias) } as const] : []),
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
  if (datos.length === 0) return null;
  return (
    <Grupo testID="datos-del-arreglo">
      <Pasos sueltos pasos={datos} />
      {quien ? <Apoyo>El nombre y el celular de quien arregla solo los ves tú.</Apoyo> : null}
    </Grupo>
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
