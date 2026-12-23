import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Inmueble } from '../../../api/inmuebles';
import type { InmueblePanel } from '../../../api/panel';
import { v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Enlace } from '../Acciones';
import { Fila } from '../Listas';
import { Lugar } from '../Lugar';
import { dibujoDeInmueble } from '../lugares';
import { Grupo } from '../Pantalla';
import { Apoyo, Seccion } from '../Textos';

/** Inmuebles que se ven antes de «Ver todos». */
const VISIBLES = 5;

interface Props {
  titulo: string;
  filas: readonly { inmueble: InmueblePanel; centavos: number }[];
  /** Para las fotos; mientras llegan (o si fallan) se ve el dibujo. */
  inmuebles: readonly Inmueble[] | undefined;
  renovar: () => Promise<readonly Inmueble[] | undefined>;
  filtro: string | null;
  onFiltrar: (inmuebleId: string | null) => void;
}

/** De qué inmueble salió la plata. Tocar uno deja ver solo ese; tocarlo otra vez, todos. */
export function PorInmueble({ titulo, filas, inmuebles, renovar, filtro, onFiltrar }: Props) {
  const [todos, setTodos] = useState(false);
  if (filas.length === 0) return null;
  const total = filas.reduce((s, f) => s + f.centavos, 0);
  const visibles = todos ? filas : filas.slice(0, VISIBLES);
  const portada = (lista: readonly Inmueble[] | undefined, id: string) =>
    lista?.find((x) => x.id === id)?.foto_portada_url ?? null;
  return (
    <Grupo testID="por-inmueble">
      <Seccion>{titulo}</Seccion>
      {filas.length > 1 ? <Apoyo>Toca uno para ver solo ese.</Apoyo> : null}
      {visibles.map(({ inmueble, centavos }) => {
        const elegida = filtro === inmueble.inmueble_id;
        return (
          <Fila
            key={inmueble.inmueble_id}
            testID="fila-inmueble"
            titulo={inmueble.direccion}
            valor={centavosAPesosTexto(centavos)}
            elegida={elegida}
            imagen={
              <Lugar
                uri={portada(inmuebles, inmueble.inmueble_id)}
                renovar={async () => portada(await renovar(), inmueble.inmueble_id)}
                dibujo={dibujoDeInmueble(
                  inmuebles?.find((x) => x.id === inmueble.inmueble_id)?.unidades ?? [],
                )}
              />
            }
            onPress={() => onFiltrar(elegida ? null : inmueble.inmueble_id)}
          >
            <View style={estilos.pista}>
              <View
                style={[
                  estilos.parte,
                  { width: `${total > 0 ? Math.round((centavos / total) * 100) : 0}%` },
                ]}
              />
            </View>
          </Fila>
        );
      })}
      {visibles.length < filas.length ? (
        <Enlace titulo="Ver todos" onPress={() => setTodos(true)} />
      ) : null}
    </Grupo>
  );
}

const estilos = StyleSheet.create({
  pista: {
    height: 8,
    marginTop: 5,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: v6.colores.datoPista,
  },
  parte: { height: '100%', borderRadius: 4, backgroundColor: v6.colores.dato },
});
