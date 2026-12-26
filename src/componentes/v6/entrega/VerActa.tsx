// Un acta de entrega o de devolución, la misma para los dos roles: cómo respondió, lo que anotó en cada foto, y lo demás.
// Si es la última y le falta la respuesta a quien vive ahí, aquí mismo la revisa y la acepta.
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { type ActaEntrega, type NotaDeEntrega, rutaActaPdf } from '../../../api/entrega';
import { useActa, useActas } from '../../../consultas/entrega';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import {
  comoVaElActa,
  cualActa,
  cuantasNotas,
  porResponder,
  textoJuegos,
  textoLecturas,
  yaRespondio,
  zonasSinNota,
} from '../../../entrega/textos';
import { conMayuscula } from '../../../pagos/presentacion';
import { PortadaInmueble } from '../../inmuebles/PortadaInmueble';
import { useVolver } from '../../navegacion/useVolver';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { FotosPorZona } from '../contratos/FotosPorZona';
import { DescargarPdf } from '../DescargarPdf';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { AvisoV6, Fila, Pasos, type PasoV6 } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { ResponderActa } from './ResponderActa';

export const pantallaDeFotos = (arriendo: Pick<Arriendo, 'rol' | 'contratoId'>) =>
  rutaArriendo(arriendo, arriendo.rol === 'arrendador' ? 'inventario' : 'fotos');

export function VerActa({
  arriendo,
  actaId,
  cambio,
}: {
  arriendo: Arriendo;
  actaId: string;
  /** Se llegó aquí porque la que se iba a aceptar ya no era la última. */
  cambio: boolean;
}) {
  const { rol, contratoId } = arriendo;
  const consulta = useActa(rol, contratoId, actaId);
  useRefrescarAlEnfocar(consulta);
  const volver = useVolver(pantallaDeFotos(arriendo));
  const acta = consulta.data;
  if (acta === undefined) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Entrega" onVolver={volver} />}>
        {consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="la entrega"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )}
      </Pantalla>
    );
  }
  const renovar = () => void consulta.refetch({ cancelRefetch: false });
  return rol === 'inquilino' && porResponder(acta) ? (
    <ResponderActa
      arriendo={arriendo}
      acta={acta}
      cambio={cambio}
      renovar={renovar}
      onVolver={volver}
    />
  ) : (
    <Acta arriendo={arriendo} acta={acta} renovar={renovar} onVolver={volver} />
  );
}

function Acta({
  arriendo,
  acta,
  renovar,
  onVolver,
}: {
  arriendo: Arriendo;
  acta: ActaEntrega;
  renovar: () => void;
  onVolver: () => void;
}) {
  const router = useRouter();
  const { rol, contratoId, otra } = arriendo;
  const respondida = yaRespondio(acta);
  const notas = cuantasNotas(acta);
  const titulo =
    acta.estado === 'ACEPTADA_CON_NOTAS' && notas > 0
      ? `${rol === 'arrendador' ? `${conMayuscula(otra)} aceptó` : 'Aceptaste'}, con ${notas} ${notas === 1 ? 'nota' : 'notas'}`
      : comoVaElActa(acta, rol, otra);
  return (
    <Pantalla
      testID="ver-acta"
      cabecera={
        <CabeceraMomento
          tema={respondida ? 'menta' : 'cielo'}
          dibujo="camara"
          titulo={titulo}
          bajada={cualActa(acta)}
          onVolver={onVolver}
        />
      }
      pie={
        rol === 'arrendador' && acta.es_la_ultima ? (
          <Boton
            testID="otra-version"
            variante="secundario"
            titulo="Cambiar algo y enviar otra"
            onPress={() =>
              router.push(rutaArriendo(arriendo, 'entrega', { momento: acta.momento }))
            }
          />
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos />
      {!acta.es_la_ultima && acta.estado !== 'EN_ARMADO' ? (
        <AvisoV6
          testID="version-anterior"
          dibujo="reloj"
          titulo="Es una versión anterior"
          texto="Se guarda como estaba. Hay una más nueva."
        />
      ) : null}
      <LoQueAnoto acta={acta} rol={rol} renovar={renovar} />
      <LoDemas acta={acta} />
      {acta.fotos.length > 0 ? (
        <Grupo>
          <Seccion>Las fotos</Seccion>
          <FotosPorZona fotos={acta.fotos} onRenovar={renovar} />
        </Grupo>
      ) : null}
      {acta.fotos_del_inquilino.length > 0 ? (
        <Grupo testID="fotos-del-inquilino">
          <Seccion>{rol === 'arrendador' ? `Las que agregó ${otra}` : 'Las que agregaste'}</Seccion>
          <FotosPorZona fotos={acta.fotos_del_inquilino} onRenovar={renovar} />
        </Grupo>
      ) : null}
      {acta.estado === 'EN_ARMADO' ? null : (
        <DescargarPdf
          testID="acta-pdf"
          titulo="Acta en PDF"
          detalle="Con fotos, notas y fechas"
          ruta={rutaActaPdf(rol, contratoId, acta.id)}
          archivo="acta-de-entrega.pdf"
        />
      )}
      <OtrasVersiones arriendo={arriendo} acta={acta} />
    </Pantalla>
  );
}

/** Foto por foto, lo que escribió. Con sus palabras y sin decir quién lo causó. */
export function LoQueAnoto({
  acta,
  rol,
  renovar,
}: {
  acta: ActaEntrega;
  rol: Arriendo['rol'];
  renovar: () => void;
}) {
  const conNota = acta.fotos.filter((f) => f.notas.length > 0);
  if (conNota.length === 0 && acta.notas_generales.length === 0) return null;
  const propia = (n: NotaDeEntrega) =>
    n.foto_propia_id
      ? rol === 'arrendador'
        ? 'Agregó una foto suya'
        : 'Agregaste una foto'
      : null;
  return (
    <Grupo testID="lo-que-anoto">
      <Seccion>{rol === 'arrendador' ? 'Lo que anotó' : 'Lo que anotaste'}</Seccion>
      {conNota.map((f) => (
        <View key={f.id} style={estilos.nota}>
          <View style={estilos.foto}>
            <PortadaInmueble
              url={f.foto_url}
              variante="cuadro"
              inmuebleId={`inventario:${f.id}`}
              descripcion={`Foto de ${f.zona}`}
              alFallarUrl={renovar}
              ampliable
            />
          </View>
          <View style={estilos.textos}>
            <Seccion>{f.zona}</Seccion>
            {f.notas.map((n) => (
              <View key={n.creada_en + n.texto}>
                <Cuerpo>{`«${n.texto}»`}</Cuerpo>
                {propia(n) ? <Apoyo>{propia(n)}</Apoyo> : null}
              </View>
            ))}
          </View>
        </View>
      ))}
      {acta.notas_generales.map((n) => (
        <Cuerpo key={n.creada_en + n.texto}>{`«${n.texto}»`}</Cuerpo>
      ))}
    </Grupo>
  );
}

export function LoDemas({ acta }: { acta: ActaEntrega }) {
  const sinNota = yaRespondio(acta) ? zonasSinNota(acta) : null;
  const lecturas = textoLecturas(acta);
  const datos: PasoV6[] = [
    ...(sinNota
      ? [{ dibujo: 'camara', cuando: conMayuscula(sinNota), que: 'Sin comentarios' } as const]
      : []),
    ...(acta.juegos_de_llaves !== null
      ? [{ dibujo: 'llave', cuando: 'Llaves', que: textoJuegos(acta.juegos_de_llaves) } as const]
      : []),
    ...(lecturas ? [{ dibujo: 'contador', cuando: 'Contadores', que: lecturas } as const] : []),
    ...(acta.observacion
      ? [{ dibujo: 'cuaderno', cuando: 'Además', que: acta.observacion } as const]
      : []),
  ];
  if (datos.length === 0) return null;
  return (
    <Grupo testID="lo-demas">
      <Seccion>Lo demás</Seccion>
      <Pasos sueltos pasos={datos} />
    </Grupo>
  );
}

function OtrasVersiones({ arriendo, acta }: { arriendo: Arriendo; acta: ActaEntrega }) {
  const router = useRouter();
  const { rol, contratoId, otra } = arriendo;
  const otras = (useActas(rol, contratoId).data ?? []).filter(
    (a) => a.momento === acta.momento && a.id !== acta.id && a.estado !== 'EN_ARMADO',
  );
  if (otras.length === 0) return null;
  return (
    <Grupo testID="otras-versiones">
      <Seccion>Otras versiones</Seccion>
      {[...otras].reverse().map((a) => (
        <Fila
          key={a.id}
          testID={`version-${a.version}`}
          dibujo="reloj"
          titulo={cualActa(a)}
          detalle={
            a.es_la_ultima || yaRespondio(a) ? comoVaElActa(a, rol, otra) : 'Quedó sin respuesta'
          }
          onPress={() => router.push(rutaArriendo(arriendo, 'acta', { actaId: a.id }))}
        />
      ))}
    </Grupo>
  );
}

const estilos = StyleSheet.create({
  nota: { flexDirection: 'row', gap: 14 },
  foto: { width: 104 },
  textos: { flex: 1, minWidth: 0, gap: 4 },
});
