// Lo que comparten las pestañas del inquilino: arrastrar para refrescar, la lista de contratos sin cargar o vacía y
// cuál de los contratos se está viendo.
import { useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ContratoInquilinoResumen } from '../../../api/inquilino';
import { clavesConversaciones } from '../../../consultas/clavesPortal';
import { clavesInquilino } from '../../../consultas/inquilino';
import { useContratoSeleccionado } from '../../../inquilino/ContratoSeleccionado';
import { tipografiaV6, v6 } from '../../../tema';
import { Esqueleto } from '../Esqueleto';
import { ErrorConReintento } from '../ErrorConReintento';
import { EstadoVacio } from '../EstadoVacio';
import { Pildora } from '../Acciones';
import { Pasos } from '../Listas';
import { Boton } from '../Boton';
import { Grupo } from '../Pantalla';

/** «inquilino» incluye panel, detalle, estado de cuenta, pagos, recibos y avisos del inquilino. */
export function useArrastrarInquilino() {
  const cliente = useQueryClient();
  const [refrescando, setRefrescando] = useState(false);
  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([
        cliente.invalidateQueries({ queryKey: clavesInquilino.todos }),
        // Con portal, el Inicio también dice la visita de hoy; sin él no hay ninguna que pedir.
        cliente.invalidateQueries({ queryKey: clavesConversaciones.listas('inquilino') }),
      ]);
    } finally {
      setRefrescando(false);
    }
  }
  return { refrescando, onRefrescar: () => void arrastrar() };
}

/** Mientras no haya un contrato que mostrar: cargando, error o la invitación a agregar uno. */
export function SinContrato() {
  const router = useRouter();
  const { lista } = useContratoSeleccionado();
  if (lista.data === undefined) {
    return lista.isPending ? (
      <Esqueleto filas={4} />
    ) : (
      <ErrorConReintento que="tus contratos" error={lista.error} onReintentar={() => void lista.refetch()} />
    );
  }
  return (
    <Grupo>
      <EstadoVacio
        dibujo="llave"
        titulo="Aún no tienes contratos"
        detalle="Agrega tu contrato con el código que te dio tu arrendador."
      />
      <Pasos
        pasos={[
          { dibujo: 'chat', cuando: 'Primero', que: 'Pídele el código a quien te arrienda' },
          { dibujo: 'llave', cuando: 'Después', que: 'Escríbelo aquí' },
          { dibujo: 'recibo', cuando: 'Listo', que: 'Ves tu contrato, tus pagos y tus recibos' },
        ]}
      />
      <Boton
        titulo="Agregar contrato con código"
        icono="mas"
        onPress={() => router.push('/agregar-contrato')}
      />
      <Boton
        testID="lo-llevo-yo"
        variante="secundario"
        titulo="No tengo código: lo llevo yo"
        detalle="Anotas tus pagos y guardas pruebas. Solo lo ves tú"
        onPress={() => router.push('/mi-arriendo/nuevo' as Href)}
      />
    </Grupo>
  );
}

/** Con más de un contrato, cuál se está viendo y «Cambiar». Con uno solo no hace falta. */
export function ContratoALaVista({ contrato }: { contrato: ContratoInquilinoResumen }) {
  const router = useRouter();
  const { lista } = useContratoSeleccionado();
  if ((lista.data?.length ?? 0) < 2) return null;
  const direccion = contrato.inmueble.direccion;
  return (
    <View testID="contrato-a-la-vista" style={estilos.fila}>
      <View style={estilos.textos}>
        <Text style={estilos.unidad}>{contrato.unidad.nombre}</Text>
        <Text style={estilos.direccion}>{direccion}</Text>
      </View>
      <Pildora
        titulo="Cambiar"
        accessibilityLabel={`Cambiar de contrato. ${contrato.unidad.nombre}, ${direccion}`}
        onPress={() => router.push('/mis-contratos')}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  textos: { flex: 1, minWidth: 0 },
  unidad: { ...tipografiaV6.fila, color: v6.colores.tinta },
  direccion: { ...tipografiaV6.apoyo, color: v6.colores.apoyo },
});
