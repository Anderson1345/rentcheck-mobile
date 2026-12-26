import { type Href, useRouter } from 'expo-router';

import type { ContratoResumen } from '../../../api/contratos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { useBorradorContrato } from '../../v6/nuevo-contrato/useBorradorContrato';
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

/** Una unidad libre: sus fotos, sus datos y cuánto pides, y las dos formas de arrendarla. */
export function UnidadLibre({ libreDesde, anteriores, ...props }: Props) {
  const router = useRouter();
  const { unidad, inmuebleId, unica } = props;
  const { borrador } = useBorradorContrato();
  const paso = borrador?.datos.unidadId === unidad.id ? borrador.paso + 1 : undefined;
  const arreglos = usePuertaArreglos(unidad.id);
  const conPrecio = unidad.canon_base_centavos > 0;

  return (
    <Pantalla
      cabecera={
        <CabeceraUnidad
          {...props}
          tema="cielo"
          frase={libreDesde ? `Libre desde el ${formatearFechaLarga(libreDesde)}` : 'Está libre'}
        />
      }
    >
      <AvisoSinConexion hayDatos />
      <Puertas
        puertas={[
          ...usePuertasDelLugar(inmuebleId, unidad),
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
      <Grupo>
        <Boton
          titulo={paso ? 'Seguir con el contrato' : 'Hacer el contrato'}
          detalle={paso ? `Vas en el paso ${paso}` : undefined}
          onPress={() =>
            router.push({
              pathname: '/contrato/nuevo',
              params: { inmuebleId, unidadId: unidad.id, ...(paso ? { continuar: '1' } : {}) },
            })
          }
        />
        <Boton
          testID="ya-vive-alguien"
          variante="secundario"
          titulo="Ya le arriendo a alguien"
          onPress={() =>
            router.push({
              pathname: '/contrato/existente',
              params: { unidadId: unidad.id },
            } as unknown as Href)
          }
        />
      </Grupo>
      <ContratosAnteriores contratos={anteriores} />
      {unica ? <DelInmueble inmuebleId={inmuebleId} /> : null}
    </Pantalla>
  );
}
