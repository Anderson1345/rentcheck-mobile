// Lo que la app ya sabe se muestra respondido, con «Cambiar». Solo queda abierto lo que falta (R22).
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { ConservaEscrito } from './escrito';
import { FocoAlAbrir, Pregunta } from './foco';
import { Seccion } from './Textos';

interface Props {
  /** «Es el pago de», «¿Acepta mascotas?». */
  pregunta: string;
  /** Lo que ya se sabe. `null`: falta, y la pregunta queda abierta. */
  respuesta: string | null;
  /** Lo que se abre para cambiarla. `cerrar` se llama al escoger. */
  children: (cerrar: () => void) => ReactNode;
  /** Hay un error adentro: se abre para que se vea. */
  abierta?: boolean;
  /** Lo escrito se confirma aparte (un campo de texto): sale «Listo». */
  conListo?: boolean;
  testID?: string;
}

/** Una respuesta que ya está puesta. Al tocarla se abre ahí mismo; al escoger se cierra con lo nuevo. */
export function RespuestaPuesta(props: Props) {
  return (
    <ConservaEscrito>
      <Respuesta {...props} />
    </ConservaEscrito>
  );
}

function Respuesta({
  pregunta,
  respuesta,
  children,
  abierta: obligada = false,
  conListo = false,
  testID,
}: Props) {
  // Empieza abierta si no hay respuesta, y no se cierra sola mientras se escribe.
  const [abierta, setAbierta] = useState(respuesta === null);
  const [tocada, setTocada] = useState(false);
  const cerrar = () => setAbierta(false);
  if (abierta || obligada || respuesta === null) {
    return (
      <View testID={testID} style={[estilos.linea, estilos.abierta]}>
        <Seccion>{pregunta}</Seccion>
        <Pregunta.Provider value={{ texto: pregunta, tocada }}>
          <FocoAlAbrir activo={tocada}>{children(cerrar)}</FocoAlAbrir>
        </Pregunta.Provider>
        {conListo && respuesta !== null && !obligada ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Listo, ${pregunta}`}
            accessibilityState={{ expanded: true }}
            onPress={cerrar}
            style={({ pressed }) => [estilos.listo, pressed && estilos.presionada]}
          >
            <Text style={estilos.cambiar}>Listo</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }
  return (
    <View style={estilos.linea}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${pregunta} ${respuesta}. Cambiar`}
        accessibilityState={{ expanded: false }}
        onPress={() => {
          setTocada(true);
          setAbierta(true);
        }}
        style={({ pressed }) => [estilos.cerrada, pressed && estilos.presionada]}
      >
        <View style={estilos.textos}>
          <Text style={estilos.pregunta}>{pregunta}</Text>
          <Text style={estilos.respuesta}>{respuesta}</Text>
        </View>
        <Text style={estilos.cambiar}>Cambiar</Text>
      </Pressable>
    </View>
  );
}

const c = v6.colores;
const estilos = StyleSheet.create({
  linea: { borderBottomWidth: 1.5, borderBottomColor: c.separador },
  // 4 arriba y 4 abajo que no se tocan: entre una respuesta y la siguiente quedan 8.
  cerrada: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 70, paddingVertical: 6, marginVertical: 4 },
  abierta: { gap: 12, paddingTop: 16, paddingBottom: 20 },
  presionada: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0, gap: 1 },
  pregunta: { ...tipografiaV6.apoyo, color: c.apoyo },
  respuesta: { ...tipografiaV6.fila, fontSize: 20, lineHeight: 25, color: c.tinta },
  cambiar: {
    ...tipografiaV6.etiqueta,
    fontSize: 16,
    textDecorationLine: 'underline',
    textDecorationColor: c.subrayado,
    color: c.tinta,
  },
  listo: { alignSelf: 'flex-end', minHeight: v6.medidas.areaTactil, minWidth: v6.medidas.areaTactil, alignItems: 'flex-end', justifyContent: 'center' },
});
