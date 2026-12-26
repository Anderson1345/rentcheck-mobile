// «¿Qué quieres hacer?»: el campo que busca en el celular mientras se escribe y, sin nada escrito, las puertas. Con la
// IA activa se le puede pasar lo escrito al asistente: queda en su campo, sin enviar, y nunca viaja en la ruta.
import { type Href, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import { cambiarAsistente, duenoDe } from '../../../asistente/memoria';
import { hallar, MAXIMO_DE_ACCIONES, seBusca } from '../../../busqueda/buscar';
import { useIaActiva } from '../../../consultas/capacidades';
import { useSesion } from '../../../sesion/SesionProvider';
import type { RolSesion } from '../../../sesion/tipos';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { CabeceraTitulo } from '../Cabeceras';
import { CampoBuscar } from '../CampoBuscar';
import type { NombreDibujo } from '../dibujos';
import { EstadoVacio } from '../EstadoVacio';
import { Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { type DatosPuerta, Puertas } from '../Puertas';

export interface CosaHallada {
  clave: string;
  titulo: string;
  detalle?: string;
  /** Con qué más se encuentra. */
  palabras?: string;
  dibujo: NombreDibujo;
  imagen?: ReactNode;
  onPress: () => void;
}

interface Props {
  rol: RolSesion;
  /** Lo que ya está en memoria: personas y lugares. */
  gente?: readonly CosaHallada[];
  acciones: readonly CosaHallada[];
  puertas: readonly DatosPuerta[];
}

const nombres = (x: CosaHallada) => `${x.titulo} ${x.detalle ?? ''} ${x.palabras ?? ''}`;
const MAXIMO_DE_GENTE = 8;

export function QueHacer({ rol, gente = [], acciones, puertas }: Props) {
  const router = useRouter();
  const { usuario } = useSesion();
  const iaActiva = useIaActiva();
  const volver = useVolver(rol === 'arrendador' ? '/panel' : '/mi-panel');
  const [texto, setTexto] = useState('');
  const busca = seBusca(texto);
  const halladas = [
    ...hallar(texto, gente, nombres, MAXIMO_DE_GENTE),
    ...hallar(texto, acciones, nombres, MAXIMO_DE_ACCIONES),
  ];

  function preguntar() {
    if (texto.trim()) cambiarAsistente(duenoDe(rol, usuario?.id), () => ({ campo: texto.trim() }));
    router.push((rol === 'arrendador' ? '/asistente-arrendador' : '/asistente') as Href);
  }

  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="¿Qué quieres hacer?" onVolver={volver} />}>
      <CampoBuscar testID="buscar" valor={texto} onCambiar={setTexto} indicacion="Busca o pregunta algo" />
      {busca ? (
        <Grupo testID="halladas">
          {halladas.map((x) => (
            <Fila
              key={x.clave}
              testID={`hallada-${x.clave}`}
              titulo={x.titulo}
              detalle={x.detalle}
              dibujo={x.dibujo}
              imagen={x.imagen}
              onPress={x.onPress}
            />
          ))}
          {halladas.length === 0 && !iaActiva ? (
            <EstadoVacio dibujo="lapiz" titulo="No encontramos eso" detalle="Prueba con otra palabra." />
          ) : null}
          {iaActiva ? (
            <Fila
              testID="preguntar"
              titulo="Preguntarle al asistente"
              detalle={`«${texto.trim()}»`}
              dibujo="celular"
              onPress={preguntar}
            />
          ) : null}
        </Grupo>
      ) : null}
      {!busca || (halladas.length === 0 && !iaActiva) ? <Puertas puertas={puertas} /> : null}
      {!busca && iaActiva ? <Enlace titulo="Hablar con el asistente" onPress={preguntar} /> : null}
    </Pantalla>
  );
}
