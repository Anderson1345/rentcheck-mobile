// Antes de perder lo escrito, se pregunta.
import { View } from 'react-native';

import { Boton } from './Boton';
import { HojaInferior } from './HojaInferior';
import { Cuerpo, Seccion } from './Textos';

export function HojaSinGuardar({ onSeguir, onSalir }: { onSeguir: () => void; onSalir: () => void }) {
  return (
    <HojaInferior visible onCerrar={onSeguir} accessibilityLabel="¿Salir sin guardar?" testID="hoja-sin-guardar">
      <View style={{ gap: 14 }}>
        <Seccion>¿Salir sin guardar?</Seccion>
        <Cuerpo>Se pierde lo que escribiste.</Cuerpo>
        <Boton titulo="Seguir aquí" onPress={onSeguir} />
        <Boton titulo="Salir sin guardar" variante="secundario" onPress={onSalir} />
      </View>
    </HojaInferior>
  );
}
