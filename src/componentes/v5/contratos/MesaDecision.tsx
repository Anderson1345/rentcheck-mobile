// Acción legal v5, «mesa de decisión»: arriba, sobre tinta, el contrato como papel pequeño; debajo los
// campos, la consecuencia y el texto obligatorio; el pie con la casilla queda fijo y encima del teclado.
import type { Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorApi } from '../../../api/cliente';
import type { ContratoDetalle } from '../../../api/contratos';
import { mensajeDeError } from '../../../api/errores';
import { useContrato } from '../../../consultas/contratos';
import { fuentes, v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Aviso } from '../../Aviso';
import { NoEncontradoContrato } from '../../contratos/AccionesContrato';
import { EsqueletoV2 } from '../../v2/EsqueletoV2';
import { useSolapamientoTeclado } from '../../v2/useSolapamientoTeclado';
import { Boton } from '../Boton';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';
import { BotonAtras } from '../inicio/BotonAtras';
import { useVolver } from '../PantallaV5';
import { Papel } from '../Papel';
import { Titular } from '../Titular';
import { textoVigencia } from './textos';

const RESPALDO = '/contratos-arrendador';

/** Carga el contrato de una pantalla de acción: cargando, 404, error con Reintentar o el contenido. */
export function CargaDecision({
  id,
  children,
}: {
  id: string;
  children: (contrato: ContratoDetalle) => ReactNode;
}) {
  const { data, isPending, error, refetch } = useContrato(id);
  const volver = useVolver(RESPALDO);
  const { top } = useSafeAreaInsets();
  const noExiste = error instanceof ErrorApi && error.status === 404;
  if (data !== undefined && !noExiste) return <>{children(data)}</>;
  return (
    <View style={[estilos.pantalla, estilos.estado, { paddingTop: top + 8 }]}>
      <BotonAtras onPress={volver} />
      {noExiste ? (
        <NoEncontradoContrato />
      ) : isPending ? (
        <EsqueletoV2 filas={4} />
      ) : (
        <>
          <Aviso mensaje={mensajeDeError(error)} />
          <Boton titulo="Reintentar" variante="linea" onPress={() => void refetch()} />
        </>
      )}
    </View>
  );
}

/** El contrato que se ve como papel arriba. */
export interface PropsPapelContrato {
  contrato: Pick<ContratoDetalle, 'canon_centavos' | 'fecha_inicio' | 'fecha_fin'> & {
    unidad: { id?: string; nombre?: string };
    inquilino?: { nombre: string };
  };
  /** El nombre de la unidad, si no viene en el contrato (portal del inquilino). */
  unidad?: string;
  /** La otra parte; por defecto, el inquilino. */
  persona?: string;
  /** A dónde lleva «Volver» si no hay pantalla anterior. */
  respaldo?: Href;
}

interface PropsMesa extends PropsPapelContrato {
  /** «Tiene efecto legal» o «Cambiar el contrato». */
  ceja: string;
  titulo: string;
  /** El pie fijo (casilla y botón); sin él, no hay nada que confirmar. */
  pie?: ReactNode;
  children: ReactNode;
}

export function MesaDecision({
  contrato: c,
  unidad = c.unidad.nombre,
  persona = c.inquilino?.nombre,
  respaldo = RESPALDO,
  ceja,
  titulo,
  pie,
  children,
}: PropsMesa) {
  const volver = useVolver(respaldo);
  const { top } = useSafeAreaInsets();
  const { ref, solapamiento, alMedir } = useSolapamientoTeclado();
  return (
    <View
      ref={ref}
      collapsable={false}
      onLayout={alMedir}
      style={[estilos.pantalla, { paddingBottom: solapamiento }]}
    >
      <StatusBar style="light" />
      <View style={{ height: top, backgroundColor: v5.colores.tinta }} />
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={estilos.cabecera}>
          <BotonAtras onPress={volver} />
          <Ceja sobreTinta>{ceja}</Ceja>
          <Titular tamano={30} color={v5.colores.crema}>
            {titulo}
          </Titular>
          <Papel testID="papel-contrato">
            {unidad ? <Text style={estilos.unidad}>{unidad}</Text> : null}
            {persona ? <Text style={estilos.inquilino}>{persona}</Text> : null}
            <View style={estilos.cifras}>
              <Cifra tamano={16} fuerte>
                {centavosAPesosTexto(c.canon_centavos)}
              </Cifra>
              <Cifra tamano={13} color={v5.colores.texto}>
                {textoVigencia(c.fecha_inicio, c.fecha_fin)}
              </Cifra>
            </View>
          </Papel>
        </View>
        <View style={estilos.cuerpo}>{children}</View>
      </ScrollView>
      {pie}
    </View>
  );
}

/** El texto que la ley obliga a mostrar, tal cual. */
export function TextoObligatorio({ children }: { children: string }) {
  return (
    <View style={estilos.obligatorio}>
      <Ceja>Texto obligatorio · no se puede editar</Ceja>
      <Text style={estilos.texto}>{children}</Text>
    </View>
  );
}

/** Una consecuencia o explicación en texto corrido. */
export function Consecuencia({ children, testID }: { children: string; testID?: string }) {
  return (
    <Text testID={testID} style={estilos.texto}>
      {children}
    </Text>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  estado: { paddingHorizontal: 22, gap: 16 },
  cabecera: {
    backgroundColor: v5.colores.tinta,
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 20,
    gap: 10,
  },
  unidad: { fontFamily: fuentes.extranegrita, fontSize: 17, color: v5.colores.tinta },
  inquilino: { fontFamily: fuentes.media, fontSize: 15, color: v5.colores.texto },
  cifras: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 10,
  },
  cuerpo: { padding: 22, gap: 18 },
  obligatorio: {
    backgroundColor: v5.colores.papel,
    borderLeftWidth: 3,
    borderLeftColor: v5.colores.tinta,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 6,
  },
  texto: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 22, color: v5.colores.tinta },
});
