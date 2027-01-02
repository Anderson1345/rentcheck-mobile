import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { esCodigo } from '../../../api/errores';
import { cambiarBusqueda, type Filtros, type FrecuenciaBusqueda, guardarBusqueda } from '../../../api/portal';
import { useEnvio } from '../../../consultas/useEnvio';
import { editarFiltros, leerBusqueda, type ParteDeBusqueda, sinVacios, useBusqueda } from '../../../portal/busqueda';
import { resumenDeBusqueda } from '../../../portal/frase';
import { RUTA_AVISAME, RUTA_FILTROS, RUTA_MIS_BUSQUEDAS } from '../../../portal/rutas';
import { useAlVolverConCuenta, usePedirCuenta } from '../../../portal/seguir';
import { FRECUENCIAS } from '../../../portal/textos';
import { useSesion } from '../../../sesion/SesionProvider';
import { useVolver } from '../../navegacion/useVolver';
import { Aviso } from '../../Aviso';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { AvisoV6 } from '../Listas';
import { OpcionConCirculo } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Seccion } from '../Textos';
import { FraseDeBusqueda } from './FraseDeBusqueda';
import { respaldoDeAnuncio } from './rutas';
import { SoloQuienBusca } from './SoloQuienBusca';

interface Pedido {
  filtros: Filtros;
  frecuencia: FrecuenciaBusqueda;
}
/** Todos los filtros, también los que se quitaron: al cambiar una guardada, lo que no va queda como estaba. */
const completos = (f: Filtros): Filtros => ({
  tipo: null,
  ciudad: null,
  zonas: [],
  maximo_centavos: null,
  mascotas: null,
  amoblado: null,
  parqueadero: null,
  sin_codeudor: null,
  ascensor: null,
  con_historia: null,
  habitaciones_minimas: null,
  ...sinVacios(f),
});

/**
 * «Avísame»: guarda una búsqueda para avisar de lo que salga, o cambia una que ya está (portal/busqueda.ts dice cuál). Se
 * arma sin cuenta y la pide al guardar. Guardar otra vez lo mismo deja una sola: por eso nunca se dice «creada».
 */
export function Avisame() {
  const router = useRouter();
  const { estado } = useSesion();
  const volver = useVolver(respaldoDeAnuncio(estado));
  const pedirCuenta = usePedirCuenta();
  const { aviso: filtros, avisoDe } = useBusqueda();
  const [frecuencia, setFrecuencia] = useState<FrecuenciaBusqueda>(avisoDe?.frecuencia ?? 'APENAS_SALGA');
  const [listo, setListo] = useState(false);
  const envio = useEnvio('inquilino');

  const cambiar = (parte: ParteDeBusqueda) => {
    editarFiltros('aviso', parte);
    router.push(RUTA_FILTROS);
  };
  const guardar = (pedido: Pedido) => {
    const { avisoDe: cual } = leerBusqueda();
    void envio.enviar(
      () =>
        cual
          ? cambiarBusqueda(cual.id, { ...completos(pedido.filtros), frecuencia: pedido.frecuencia })
          : guardarBusqueda({ ...pedido.filtros, frecuencia: pedido.frecuencia }),
      // Una que ya estaba vuelve a la lista, donde se ve cómo quedó: puede seguir apagada.
      { alExito: cual ? volver : () => setListo(true) },
    );
  };
  useAlVolverConCuenta('avisar', RUTA_AVISAME as string, (datos) => guardar(datos as Pedido));

  const alTocar = () => {
    if (Object.keys(filtros).length === 0) {
      envio.setError('Toca la frase y di al menos una cosa de lo que buscas.');
      return;
    }
    const pedido = { filtros, frecuencia };
    if (estado === 'inquilino') guardar(pedido);
    else pedirCuenta({ para: 'avisar', ruta: RUTA_AVISAME as string, datos: pedido });
  };

  if (estado === 'arrendador') return <SoloQuienBusca />;
  if (listo) {
    const { titulo, detalle } = resumenDeBusqueda(filtros);
    return (
      <Pantalla
        testID="aviso-listo"
        cabecera={
          <CabeceraMomento
            tema="menta"
            dibujo="timbre"
            titulo="Te vamos a avisar"
            bajada={[titulo, detalle].filter(Boolean).join('. ')}
            onVolver={volver}
          />
        }
        pie={
          <>
            <Boton titulo="Listo" onPress={volver} />
            {/* Si se agregó desde ahí, vuelve a esa misma: no abre otra encima. */}
            <Enlace titulo="Ver mis búsquedas" onPress={() => router.dismissTo(RUTA_MIS_BUSQUEDAS)} />
          </>
        }
      >
        <DondeLlega />
      </Pantalla>
    );
  }
  return (
    <Pantalla
      testID="avisame"
      cabecera={
        <CabeceraTitulo
          titulo={avisoDe ? 'Cambia tu búsqueda' : 'Te avisamos cuando salga'}
          bajada={avisoDe ? undefined : 'Guardamos esta búsqueda'}
          onVolver={volver}
        />
      }
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          {esCodigo(envio.falla, 'MAXIMO_DE_BUSQUEDAS') ? (
            <Enlace titulo="Ver mis búsquedas" onPress={() => router.push(RUTA_MIS_BUSQUEDAS)} />
          ) : null}
          <Boton
            titulo={avisoDe ? 'Guardar los cambios' : 'Avísame'}
            icono={avisoDe ? undefined : 'campana'}
            tituloCargando="Guardando…"
            cargando={envio.enviando}
            onPress={alTocar}
          />
        </>
      }
    >
      <FraseDeBusqueda enTarjeta filtros={filtros} onTocar={cambiar} />
      <Grupo>
        <Seccion>¿Cómo te avisamos?</Seccion>
        <View accessibilityRole="radiogroup" accessibilityLabel="¿Cómo te avisamos?">
          {FRECUENCIAS.map(({ clave, titulo, detalle }) => (
            <OpcionConCirculo
              key={clave}
              testID={`frecuencia-${clave}`}
              titulo={titulo}
              detalle={detalle}
              elegida={clave === frecuencia}
              onElegir={() => setFrecuencia(clave)}
            />
          ))}
        </View>
      </Grupo>
      <View style={estilos.avisos}>
        <DondeLlega />
        <AvisoV6
          dibujo="candado"
          titulo="Quien arrienda no ve tu nombre"
          texto="Solo sabe cuántas personas buscan algo así."
        />
      </View>
    </Pantalla>
  );
}

/** Qué avisa y qué no. Al celular todavía no llega ninguno (cuenta/avisos.ts). */
function DondeLlega() {
  return (
    <AvisoV6
      testID="donde-llega"
      dibujo="campana"
      titulo="Lo ves en tus avisos, aquí en la app"
      texto="De lo que salga o baje de precio desde ahora, hasta 5 avisos al día. Lo que ya está publicado lo ves al buscar."
    />
  );
}

const estilos = StyleSheet.create({ avisos: { gap: 20 } });
