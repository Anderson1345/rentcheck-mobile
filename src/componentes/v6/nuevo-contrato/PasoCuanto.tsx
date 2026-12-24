import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { cifras, tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto, pesosTextoACentavos } from '../../../utilidades/dinero';
import { CampoDinero } from '../../CampoDinero';
import { estilosCampo, EtiquetaCampo, PieCampo } from '../../CampoTexto';
import { Boton } from '../Boton';
import { AvisoV6 } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo } from '../Textos';

const c = v6.colores;

interface Props {
  centavos: number | null;
  onCambio: (centavos: number | null) => void;
  error?: string;
  /** Canon base de la unidad (0 si no tiene). */
  canonBase: number;
  /** La persona escribió el monto. */
  editado: boolean;
  onUsarBase: () => void;
  vivienda: boolean;
  /** El máximo legal que calcula el servidor; null si no lo sabe. */
  topeCentavos: number | null;
  depositoCentavos: number | null;
  errorDeposito?: string;
  onDeposito: (centavos: number | null) => void;
}

/** Paso 3: una sola cifra, grande. Sin dibujos al lado de la plata. Solo pesos enteros; en la app va en centavos. */
export function PasoCuanto({
  centavos,
  onCambio,
  error,
  canonBase,
  editado,
  onUsarBase,
  vivienda,
  topeCentavos,
  depositoCentavos,
  errorDeposito,
  onDeposito,
}: Props) {
  const [enfocado, setEnfocado] = useState(false);
  const texto = centavos === null ? '' : centavosAPesosTexto(centavos).replace(/^\$/, '');
  const distinto = editado && canonBase > 0 && centavos !== canonBase;
  const pasa = topeCentavos !== null && centavos !== null && centavos > topeCentavos;

  function escribir(nuevo: string) {
    const digitos = nuevo.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    if (digitos === '') {
      onCambio(null);
      return;
    }
    // Una cifra que no cabe como entero seguro se ignora (se conserva el valor anterior).
    const valor = pesosTextoACentavos(digitos);
    if (valor !== null) onCambio(valor);
  }

  return (
    <>
      <Grupo>
        <View style={estilosCampo.contenedor}>
          <EtiquetaCampo>Arriendo mensual</EtiquetaCampo>
          <View
            testID="campo-caja"
            style={[
              estilosCampo.caja,
              estilos.caja,
              enfocado && estilosCampo.enfocado,
              error ? estilosCampo.conError : null,
            ]}
          >
            <Text style={estilos.signo}>$</Text>
            <TextInput
              value={texto}
              onChangeText={escribir}
              onFocus={() => setEnfocado(true)}
              onBlur={() => setEnfocado(false)}
              keyboardType="number-pad"
              inputMode="numeric"
              accessibilityLabel="Arriendo mensual en pesos"
              maxFontSizeMultiplier={1.2}
              cursorColor={c.tinta}
              selectionColor={c.ambar}
              style={estilos.entrada}
            />
          </View>
          <PieCampo error={error} />
        </View>
        {distinto ? (
          <Boton
            variante="secundario"
            icono="visto"
            titulo={`Usar ${centavosAPesosTexto(canonBase)}`}
            detalle="Es lo que pides hoy"
            onPress={onUsarBase}
          />
        ) : null}
        {topeCentavos !== null ? (
          <View testID="tope-legal" accessible accessibilityLiveRegion="polite" style={estilos.tope}>
            <Text style={[estilos.tituloTope, pasa && { color: c.rojo }]}>
              {pasa ? 'Pasa del tope legal' : 'El tope legal de esta vivienda'}
            </Text>
            <Cuerpo>
              {`El máximo es ${centavosAPesosTexto(topeCentavos)} al mes.${pasa ? ' Puedes seguir: antes de crearlo te lo volvemos a preguntar.' : ''}`}
            </Cuerpo>
          </View>
        ) : null}
        {vivienda ? (
          <Apoyo>
            Después de un año lo puedes subir. El aumento no puede pasar del IPC del año anterior.
          </Apoyo>
        ) : null}
      </Grupo>
      {vivienda ? (
        <AvisoV6
          dibujo="candado"
          titulo="Depósito: aquí no va"
          texto="En vivienda no se puede pedir depósito en dinero (Ley 820, art. 16)."
        />
      ) : (
        <CampoDinero
          etiqueta="Depósito (opcional)"
          valorCentavos={depositoCentavos}
          onCambio={onDeposito}
          error={errorDeposito}
          ayuda="Se lo devuelves al terminar, si todo está en orden."
        />
      )}
    </>
  );
}

const estilos = StyleSheet.create({
  caja: { minHeight: 84 },
  signo: { ...tipografiaV6.titulo, color: c.apoyo },
  entrada: {
    flex: 1,
    minWidth: 0,
    minHeight: 78,
    padding: 0,
    fontFamily: tipografiaV6.cifra.fontFamily,
    fontSize: 36,
    letterSpacing: -1,
    color: c.tinta,
    ...cifras,
  },
  tope: { gap: 2 },
  tituloTope: { ...tipografiaV6.etiqueta, color: c.tinta },
});
