import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { cifras, fuentes, v6 } from '../tema';
import { centavosAPesosTexto, pesosTextoACentavos } from '../utilidades/dinero';
import { estilosCampo, EtiquetaCampo, PieCampo } from './CampoTexto';
import { useAvisaEscrito } from './v6/escrito';
import { useEsLaPregunta } from './v6/foco';

interface Props {
  etiqueta: string;
  /** Valor en centavos (entero) o null si está vacío. */
  valorCentavos: number | null;
  onCambio: (centavos: number | null) => void;
  /** Texto de ayuda debajo de la caja ("Saldo del período: $ 1.850.000"). */
  ayuda?: string;
  error?: string;
  /** Lo único que se pregunta: grande y sin repetir el título de la pantalla. */
  grande?: boolean;
}

/** Lo más que el servidor guarda en un valor (un entero de 32 bits en centavos). */
const MAXIMO_CENTAVOS = 2_147_483_647;
const MUCHO = `Aquí se puede guardar hasta ${centavosAPesosTexto(Math.floor(MAXIMO_CENTAVOS / 100) * 100)}.`;

/** Centavos → texto del campo sin el "$" ("1.850.000"). */
function aTextoCampo(centavos: number | null): string {
  if (centavos === null) return '';
  return centavosAPesosTexto(centavos).replace(/^\$/, '');
}

/**
 * Campo de dinero: la caja de CampoTexto con «$» delante y cifras del mismo ancho. Solo admite pesos enteros; el
 * texto se convierte a centavos con utilidades/dinero.ts.
 */
export function CampoDinero({
  etiqueta,
  valorCentavos,
  onCambio,
  ayuda,
  error: errorPropio,
  grande = false,
}: Props) {
  const mucho = valorCentavos !== null && valorCentavos > MAXIMO_CENTAVOS;
  const error = errorPropio ?? (mucho ? MUCHO : undefined);
  const [enfocado, setEnfocado] = useState(false);
  const texto = aTextoCampo(valorCentavos);
  const { escribir } = useEsLaPregunta(etiqueta);
  const avisar = useAvisaEscrito(valorCentavos);
  // Ya es grande: con letra 1,6, «10.300.000» no cabría en un renglón.
  const tope = grande ? 1.25 : undefined;

  function alEscribir(nuevo: string) {
    avisar();
    const digitos = nuevo.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    if (digitos === '') {
      onCambio(null);
      return;
    }
    // Una cifra que no cabe como entero seguro se ignora (se conserva el valor anterior).
    const centavos = pesosTextoACentavos(digitos);
    if (centavos !== null) onCambio(centavos);
  }

  return (
    <View style={estilosCampo.contenedor}>
      {grande ? null : <EtiquetaCampo>{etiqueta}</EtiquetaCampo>}
      <View
        testID="campo-caja"
        style={[
          estilosCampo.caja,
          grande && estilos.cajaGrande,
          enfocado && estilosCampo.enfocado,
          error ? estilosCampo.conError : null,
        ]}
      >
        <Text maxFontSizeMultiplier={tope} style={[estilos.prefijo, grande && estilos.grande]}>
          $
        </Text>
        <TextInput
          value={texto}
          maxFontSizeMultiplier={tope}
          autoFocus={escribir}
          onChangeText={alEscribir}
          onFocus={() => setEnfocado(true)}
          onBlur={() => setEnfocado(false)}
          keyboardType="number-pad"
          inputMode="numeric"
          accessibilityLabel={etiqueta}
          cursorColor={v6.colores.tinta}
          selectionColor={v6.colores.ambar}
          style={[estilos.entrada, cifras, grande && estilos.grande]}
        />
      </View>
      <PieCampo error={error} ayuda={ayuda} />
    </View>
  );
}

const estilos = StyleSheet.create({
  cajaGrande: { minHeight: 82, gap: 2 },
  grande: { fontFamily: fuentes.extranegrita, fontSize: 36, letterSpacing: -1.2, color: v6.colores.tinta },
  prefijo: { fontFamily: fuentes.negrita, fontSize: 19, color: v6.colores.apoyo },
  entrada: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    padding: 0,
    margin: 0,
    minHeight: 52,
    fontFamily: fuentes.seminegrita,
    fontSize: 19,
    color: v6.colores.tinta,
  },
});
