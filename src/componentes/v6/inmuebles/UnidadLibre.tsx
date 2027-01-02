import { type Href, useRouter } from 'expo-router';

import type { ContratoResumen } from '../../../api/contratos';
import { respuestasDeFicha } from '../../../anuncio/faltan';
import { comoVaElAnuncio } from '../../../anuncio/textos';
import { useAnuncioDeUnidad } from '../../../consultas/anuncios';
import { useEstadoPortal } from '../../../consultas/capacidades';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { rutaMiAnuncio, rutaPublicar } from '../../../portal/rutas';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { useBorradorContrato } from '../../v6/nuevo-contrato/useBorradorContrato';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { Grupo, Pantalla } from '../Pantalla';
import { Puertas } from '../Puertas';
import { Tira } from '../Tira';
import { CabeceraUnidad, type PropsUnidad } from './CabeceraUnidad';
import {
  ContratosAnteriores,
  DelInmueble,
  rutaUnidad,
  usePuertaArreglos,
  usePuertasDelLugar,
} from './puertas';

interface Props extends PropsUnidad {
  /** Según el Panel; null si no lo dice. */
  libreDesde: string | null;
  /** Los contratos ya terminados de esta unidad, del más reciente al más antiguo. */
  anteriores: readonly ContratoResumen[];
}

/** Una unidad libre: sus fotos, sus datos y cuánto pides, cómo publicarla o cómo va su anuncio, y cómo arrendarla. */
export function UnidadLibre({ libreDesde, anteriores, ...props }: Props) {
  const router = useRouter();
  const { unidad, inmuebleId, unica } = props;
  const { borrador } = useBorradorContrato();
  const paso = borrador?.datos.unidadId === unidad.id ? borrador.paso + 1 : undefined;
  const arreglos = usePuertaArreglos(unidad.id);
  const conPrecio = unidad.canon_base_centavos > 0;
  const portal = useEstadoPortal();
  const delAnuncio = useAnuncioDeUnidad(inmuebleId, unidad.id, portal === 'activo');
  useRefrescarAlEnfocar(delAnuncio);
  const publicar = portal === 'activo' ? delAnuncio.data : undefined;
  const anuncio = publicar?.anuncio ?? null;
  const esperando = portal === 'cargando' || (portal === 'activo' && delAnuncio.isPending);
  const respuestas = publicar?.faltan ? respuestasDeFicha(publicar.faltan) : esperando ? null : undefined;
  const libre = libreDesde ? `Libre desde el ${formatearFechaLarga(libreDesde)}` : 'Está libre';
  const nuevoContrato = () =>
    router.push({
      pathname: '/contrato/nuevo',
      params: { inmuebleId, unidadId: unidad.id, ...(paso ? { continuar: '1' } : {}) },
    });
  const yaLeArriendo = () =>
    router.push({ pathname: '/contrato/existente', params: { unidadId: unidad.id } } as unknown as Href);

  return (
    <Pantalla
      cabecera={
        <CabeceraUnidad
          {...props}
          tema="cielo"
          frase={anuncio ? `${libre}\n${comoVaElAnuncio(anuncio).texto}` : libre}
        />
      }
    >
      <AvisoSinConexion hayDatos />
      <Puertas
        puertas={[
          ...usePuertasDelLugar(inmuebleId, unidad, respuestas),
          {
            clave: 'precio',
            titulo: 'Precio',
            dibujo: 'grafica',
            dato: conPrecio ? centavosAPesosTexto(unidad.canon_base_centavos) : 'Falta ponerlo',
            tono: conPrecio ? 'apoyo' : 'azul',
            onPress: () => router.push(rutaUnidad(inmuebleId, unidad.id, 'precio')),
          },
          {
            clave: 'historia',
            titulo: 'Historia',
            dibujo: 'cuaderno',
            onPress: () => router.push(rutaUnidad(inmuebleId, unidad.id, 'historia')),
          },
        ]}
      />
      {/* Máximo cuatro puertas: un arreglo que quedó pendiente va en su franja. */}
      {arreglos.hay ? (
        <Tira
          testID="arreglos-de-la-unidad"
          dibujo="herramientas"
          titulo="Hay arreglos pendientes"
          dato={arreglos.puerta.dato}
          tono={arreglos.puerta.tono}
          onPress={arreglos.puerta.onPress}
        />
      ) : null}
      {portal === 'activo' ? (
        <Grupo>
          <Boton
            testID="publicar-anuncio"
            titulo={anuncio ? 'Ver mi anuncio' : 'Publicar anuncio'}
            deshabilitado={delAnuncio.isPending && delAnuncio.fetchStatus === 'fetching'}
            onPress={() =>
              router.push(
                anuncio
                  ? rutaMiAnuncio(anuncio.id)
                  : rutaPublicar(inmuebleId, unidad.id, publicar?.faltan?.length === 0 ? 'previa' : 'faltan'),
              )
            }
          />
          <Boton
            testID="ya-tengo-a-quien"
            variante="secundario"
            titulo={paso ? 'Seguir con el contrato' : 'Ya tengo a quién arrendarle'}
            detalle={paso ? `Vas en el paso ${paso}` : undefined}
            onPress={nuevoContrato}
          />
          <Enlace testID="ya-vive-alguien" titulo="Ya le arriendo a alguien" onPress={yaLeArriendo} />
        </Grupo>
      ) : (
        <Grupo>
          <Boton
            titulo={paso ? 'Seguir con el contrato' : 'Hacer el contrato'}
            detalle={paso ? `Vas en el paso ${paso}` : undefined}
            onPress={nuevoContrato}
          />
          <Boton
            testID="ya-vive-alguien"
            variante="secundario"
            titulo="Ya le arriendo a alguien"
            onPress={yaLeArriendo}
          />
        </Grupo>
      )}
      <ContratosAnteriores contratos={anteriores} />
      {unica ? <DelInmueble inmuebleId={inmuebleId} /> : null}
    </Pantalla>
  );
}
