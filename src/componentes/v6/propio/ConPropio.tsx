// Un arriendo propio ya cargado, para todas sus pantallas: espera, error y no encontrado se dicen igual. Siempre a la
// vista, quién lo puede ver.
import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { MiArriendo, MiArriendoResumen } from '../../../api/miArriendo';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { esNoEncontrado } from '../../../consultas/inquilino';
import { useMiArriendo } from '../../../consultas/miArriendo';
import { invitacionAbierta } from '../../../miArriendo/textos';
import { useVolver } from '../../navegacion/useVolver';
import { CabeceraTitulo } from '../Cabeceras';
import { Dibujo } from '../Dibujo';
import { ErrorConReintento } from '../ErrorConReintento';
import { EstadoVacio } from '../EstadoVacio';
import { Esqueleto } from '../Esqueleto';
import { Pantalla } from '../Pantalla';
import { Cuerpo } from '../Textos';

export interface Propio {
  arriendo: MiArriendo;
  /** Se terminó o ya es un contrato: solo se mira. */
  cerrado: boolean;
}

export function ConPropio({
  titulo,
  children,
}: {
  titulo: string;
  children: (propio: Propio) => ReactNode;
}) {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaPropio id={id} titulo={titulo}>
      {children}
    </CargaPropio>
  );
}

export function CargaPropio({
  id,
  titulo,
  marco,
  children,
}: {
  id: string;
  titulo: string;
  /** Dentro de una pestaña, su propio marco. */
  marco?: (contenido: ReactNode) => ReactNode;
  children: (propio: Propio) => ReactNode;
}) {
  const consulta = useMiArriendo(id);
  useRefrescarAlEnfocar(consulta);
  const volver = useVolver('/mi-panel');
  if (consulta.data) {
    return children({ arriendo: consulta.data, cerrado: consulta.data.estado !== 'ACTIVO' });
  }
  const contenido = consulta.isPending ? (
    <Esqueleto filas={4} />
  ) : esNoEncontrado(consulta.error) ? (
    <EstadoVacio dibujo="cuaderno" titulo="No encontramos este arriendo" />
  ) : (
    <ErrorConReintento
      que="tu arriendo"
      error={consulta.error}
      onReintentar={() => void consulta.refetch()}
    />
  );
  return marco ? (
    marco(contenido)
  ) : (
    <Pantalla cabecera={<CabeceraTitulo titulo={titulo} onVolver={volver} />}>{contenido}</Pantalla>
  );
}

/** «Solo lo ves tú», siempre a la vista; con una invitación abierta, qué más puede ver quien la tenga. */
export function QuienLoVe({ arriendo }: { arriendo: Pick<MiArriendoResumen, 'invitacion'> }) {
  const i = arriendo.invitacion;
  const compartido = invitacionAbierta(i) || i?.estado === 'TOMADA';
  return (
    <View testID="solo-tu" style={estilos.fila}>
      <Dibujo nombre="candado" tamano={36} />
      <View style={estilos.texto}>
        <Cuerpo>
          {compartido
            ? 'Lo ves tú. Quien tenga tu invitación ve lo que escogiste compartir.'
            : 'Solo lo ves tú.'}
        </Cuerpo>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  texto: { flex: 1, minWidth: 0 },
});
