// Lo que comparten las pestañas del inquilino: arrastrar para refrescar, la lista de contratos sin cargar o vacía y
// cuál de los contratos se está viendo.
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ContratoInquilinoResumen } from '../../../api/inquilino';
import { clavesInquilino } from '../../../consultas/inquilino';
import { useContratoSeleccionado } from '../../../inquilino/ContratoSeleccionado';
import { tipografiaV6, v6 } from '../../../tema';
import { EsqueletoV2 } from '../../v2/EsqueletoV2';
import { ErrorConReintento } from '../../v5/ErrorConReintento';
import { EstadoVacio } from '../../v5/EstadoVacio';
import { Pildora } from '../Acciones';
import { Boton } from '../Boton';
import { Grupo } from '../Pantalla';

/** «inquilino» incluye panel, detalle, estado de cuenta, pagos, recibos y avisos del inquilino. */
export function useArrastrarInquilino() {
  const cliente = useQueryClient();
  const [refrescando, setRefrescando] = useState(false);
  async function arrastrar() {
    setRefrescando(true);
    try {
      await cliente.invalidateQueries({ queryKey: clavesInquilino.todos });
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
      <EsqueletoV2 filas={4} />
    ) : (
      <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />
    );
  }
  return (
    <Grupo>
      <EstadoVacio
        dibujo="llave"
        titulo="Aún no tienes contratos"
        detalle="Agrega tu contrato con el código que te dio tu arrendador."
      />
      <Boton
        titulo="Agregar contrato con código"
        icono="mas"
        onPress={() => router.push('/agregar-contrato')}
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
