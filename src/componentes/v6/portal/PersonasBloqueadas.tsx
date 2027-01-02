import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ErrorApi } from '../../../api/cliente';
import { type Bloqueo, quitarBloqueo, type RolDeConversacion } from '../../../api/conversaciones';
import { useBloqueos } from '../../../consultas/bloqueos';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useEnvio } from '../../../consultas/useEnvio';
import { aQuien } from '../../../portal/cuidado';
import { rutaCharla } from '../../../portal/rutas';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { HojaInferior } from '../HojaInferior';
import { Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { PorTandas } from '../PorTandas';
import { Cuerpo, Seccion } from '../Textos';

/** A quién bloqueó cada quien, para quitarlo. Solo lo suyo: el servidor no dice si alguien lo bloqueó. */
export function PersonasBloqueadas({ rol }: { rol: RolDeConversacion }) {
  const router = useRouter();
  const volver = useVolver(rol === 'arrendador' ? '/quien-ve' : '/mis-datos');
  const consulta = useBloqueos(rol);
  useRefrescarAlEnfocar(consulta);
  const { data, error, isPending, refetch } = consulta;
  const envio = useEnvio(rol);
  const [porQuitar, setPorQuitar] = useState<Bloqueo | null>(null);

  const quitar = (b: Bloqueo) =>
    void envio.enviar(
      async () => {
        try {
          await quitarBloqueo(rol, b.id);
        } catch (falla) {
          // Ya no estaba: se quitó antes y la respuesta se perdió.
          if (!(falla instanceof ErrorApi) || falla.status !== 404) throw falla;
        }
      },
      { alExito: () => setPorQuitar(null) },
    );

  return (
    <Pantalla testID="bloqueados" cabecera={<CabeceraTitulo titulo="Personas bloqueadas" onVolver={volver} />}>
      <AvisoSinConexion hayDatos={data !== undefined} />
      {data === undefined ? (
        isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="a quién bloqueaste" error={error} onReintentar={() => void refetch()} />
        )
      ) : data.length === 0 ? (
        <EstadoVacio
          dibujo="candado"
          titulo="No has bloqueado a nadie"
          detalle="Se hace desde la conversación. Aquí lo puedes quitar."
        />
      ) : (
        <PorTandas filas={data}>
          {(aLaVista) =>
            aLaVista.map((b) => {
              const { conversacion_id: charla } = b;
              return (
                <View key={b.id}>
                  <Fila
                    testID={`bloqueo-${b.id}`}
                    dibujo="candado"
                    titulo={b.nombre}
                    detalle={`Desde el ${formatearFechaLarga(new Date(b.desde))}`}
                    accessibilityLabel={charla ? `Ver la conversación con ${aQuien(b.nombre)}` : undefined}
                    onPress={charla ? () => router.push(rutaCharla(rol, charla)) : undefined}
                  />
                  <Enlace
                    alInicio
                    testID={`quitar-${b.id}`}
                    titulo="Quitar el bloqueo"
                    accessibilityLabel={`Quitar el bloqueo: ${b.nombre}`}
                    onPress={() => {
                      envio.setError(null);
                      setPorQuitar(b);
                    }}
                  />
                </View>
              );
            })
          }
        </PorTandas>
      )}
      <HojaInferior
        visible={porQuitar !== null}
        onCerrar={() => {
          if (!envio.enviando) setPorQuitar(null);
        }}
        accessibilityLabel="Quitar el bloqueo"
        testID="hoja-quitar-bloqueo"
      >
        {porQuitar ? (
          <Grupo>
            <Seccion>{`¿Quitar el bloqueo a ${aQuien(porQuitar.nombre)}?`}</Seccion>
            <Cuerpo>Las conversaciones que sigan abiertas vuelven a quedar como antes. No le avisamos.</Cuerpo>
            {envio.error ? <Aviso mensaje={envio.error} /> : null}
            <Boton
              testID="confirmar-quitar"
              titulo="Quitar el bloqueo"
              tituloCargando="Quitando…"
              cargando={envio.enviando}
              onPress={() => quitar(porQuitar)}
            />
            <Enlace titulo="Dejarlo así" deshabilitado={envio.enviando} onPress={() => setPorQuitar(null)} />
          </Grupo>
        ) : null}
      </HojaInferior>
    </Pantalla>
  );
}
