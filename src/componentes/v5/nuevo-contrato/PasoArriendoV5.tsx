import { StyleSheet, Text, TextInput, View } from 'react-native';

import { cifras, v2, v5 } from '../../../tema';
import { centavosAPesosTexto, pesosTextoACentavos } from '../../../utilidades/dinero';
import { BotonTexto } from '../BotonTexto';
import { Ayuda, estilosPaso, MensajeError } from '../formulario/Controles';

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
}

/** Paso 3: una sola cifra, grande. Solo pesos enteros; en la app viaja en centavos. */
export function PasoArriendoV5({
  centavos,
  onCambio,
  error,
  canonBase,
  editado,
  onUsarBase,
  vivienda,
}: Props) {
  const texto = centavos === null ? '' : centavosAPesosTexto(centavos).replace(/^\$ /, '');
  const distinto = editado && canonBase > 0 && centavos !== canonBase;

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
    <View style={estilosPaso.grupo}>
      <Text style={estilosPaso.etiqueta}>Arriendo mensual en pesos</Text>
      <View style={[estilos.caja, error ? estilos.conError : null]}>
        <Text style={estilos.signo}>$</Text>
        <TextInput
          value={texto}
          onChangeText={escribir}
          keyboardType="number-pad"
          inputMode="numeric"
          accessibilityLabel="Arriendo mensual en pesos"
          cursorColor={v5.colores.tinta}
          selectionColor={v5.colores.ambar}
          style={estilos.entrada}
        />
      </View>
      {error ? <MensajeError mensaje={error} /> : null}
      {distinto ? (
        <BotonTexto
          titulo={`Usar el canon base · ${centavosAPesosTexto(canonBase)}`}
          onPress={onUsarBase}
        />
      ) : null}
      {vivienda ? (
        <Ayuda>
          Para subirlo después de un año, el aumento no puede pasar del IPC del año anterior.
          RentCheck te avisa cuándo y cuánto.
        </Ayuda>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 76,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: v5.colores.tinta,
    backgroundColor: v5.colores.campoFondo,
  },
  conError: { borderColor: v5.colores.ladrillo },
  signo: { fontFamily: v2.fuentes.monoFuerte, fontSize: 26, color: v5.colores.texto },
  entrada: {
    flex: 1,
    minWidth: 0,
    minHeight: 72,
    padding: 0,
    fontFamily: v2.fuentes.monoFuerte,
    fontSize: 30,
    color: v5.colores.tinta,
    ...cifras,
  },
});
