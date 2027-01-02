import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import type { ConversacionArrienda } from '../../../api/conversaciones';
import { mensajeDeError } from '../../../api/errores';
import { useConversaciones, useListaDeConversaciones } from '../../../consultas/conversaciones';
import { enGrupos, type GrupoDeInteresados } from '../../../conversacion/interesados';
import { resumenDePresentacion, visitaEnPalabras } from '../../../conversacion/textos';
import { plural } from '../../../panel/presentacion';
import { RUTA_MIS_ANUNCIOS, rutaCharla, rutaMiAnuncio } from '../../../portal/rutas';
import { textoCierre, textoToca } from '../../../portal/textos';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Seccion } from '../Textos';
import { ConPortal } from '../portal/ConPortal';
import { Inicial } from './Inicial';
import { AVISA } from './renglon';
import { useAhora } from './useAhora';

/** Quienes preguntaron por un anuncio (`?anuncio=`) o por todos, en el orden en que llegaron. */
export function Interesados() {
  return (
    <ConPortal>
      <Lista />
    </ConPortal>
  );
}

function Lista() {
  const { anuncio } = useLocalSearchParams<{ anuncio?: string }>();
  const router = useRouter();
  const ahora = useAhora();
  const volver = useVolver(anuncio ? rutaMiAnuncio(anuncio) : RUTA_MIS_ANUNCIOS);
  const consulta = useConversaciones('arrendador', { anuncioId: anuncio ?? null });
  const { lista, arrastrar, refrescando, errorDeMas } = useListaDeConversaciones(consulta);
  const personas = lista as ConversacionArrienda[] | undefined;
  const cuantas = personas?.length ?? 0;
  const titulo = !cuantas
    ? 'Quién preguntó'
    : consulta.hasNextPage
      ? `Más de ${cuantas} personas preguntaron`
      : `${cuantas} ${plural(cuantas, 'persona preguntó', 'personas preguntaron')}`;
  return (
    <Pantalla
      testID="interesados"
      refrescando={refrescando}
      onRefrescar={arrastrar}
      cabecera={
        <CabeceraTitulo titulo={titulo} bajada={anuncio ? personas?.[0]?.anuncio.unidad : undefined} onVolver={volver} />
      }
    >
      <AvisoSinConexion hayDatos={personas !== undefined} />
      {personas === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="quién preguntó" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : cuantas === 0 ? (
        <EstadoVacio
          dibujo="mensajes"
          titulo="Todavía nadie ha preguntado"
          detalle="Te avisamos apenas alguien escriba."
          accion={{ titulo: 'Ver mis anuncios', onPress: () => router.push(RUTA_MIS_ANUNCIOS) }}
        />
      ) : (
        <>
          {enGrupos(personas, ahora).map((grupo) => (
            <Grupo key={grupo.clave} testID={`grupo-${grupo.clave}`}>
              <Seccion>{grupo.titulo}</Seccion>
              <View>
                {grupo.personas.map((c) => (
                  <Persona
                    key={c.id}
                    charla={c}
                    grupo={grupo.clave}
                    conLugar={!anuncio}
                    ahora={ahora}
                    onPress={() => router.push(rutaCharla('arrendador', c.id))}
                  />
                ))}
              </View>
            </Grupo>
          ))}
          {errorDeMas ? <Aviso mensaje={mensajeDeError(errorDeMas)} /> : null}
          {consulta.hasNextPage ? (
            <Boton
              titulo="Ver más personas"
              tituloCargando="Cargando…"
              variante="secundario"
              cargando={consulta.isFetchingNextPage}
              onPress={() => void consulta.fetchNextPage({ cancelRefetch: false })}
            />
          ) : null}
          <Apoyo>Van por orden de llegada. RentCheck no les pone puntaje.</Apoyo>
        </>
      )}
    </Pantalla>
  );
}

interface PropsPersona {
  charla: ConversacionArrienda;
  grupo: GrupoDeInteresados;
  /** De todos los anuncios: dice por cuál preguntó. */
  conLugar: boolean;
  ahora: number;
  onPress: () => void;
}

function Persona({ charla: c, grupo, conLugar, ahora, onPress }: PropsPersona) {
  const { nombre } = c.quien_busca;
  const porque = c.la_bloqueaste ? 'Bloqueaste a esta persona' : textoCierre(c.motivo_cierre, 'arrendador');
  const como =
    grupo === 'cerradas'
      ? porque
      : grupo === 'visita' || grupo === 'paso' || (grupo === 'espera' && c.visita)
        ? (visitaEnPalabras(c, 'arrendador', ahora)?.detalle ?? '')
        : resumenDePresentacion(c.quien_busca);
  const falta = c.toca === 'PROPONER_OTRO_HORARIO' ? textoToca(c.toca) : null;
  const sinLeer = c.sin_leer > 0 ? `${c.sin_leer} sin leer` : null;
  const detalle = [conLugar ? c.anuncio.unidad : null, como].filter(Boolean).join('. ');
  const avisa = [falta, sinLeer].filter(Boolean).join('. ');
  return (
    <Fila
      testID={`interesado-${c.id}`}
      imagen={<Inicial nombre={nombre} id={c.id} />}
      titulo={nombre}
      detalle={detalle}
      accessibilityLabel={[nombre, detalle, avisa].filter(Boolean).join('. ')}
      onPress={onPress}
    >
      {avisa ? <Apoyo style={AVISA}>{avisa}</Apoyo> : null}
    </Fila>
  );
}
