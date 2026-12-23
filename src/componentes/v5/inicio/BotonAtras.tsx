import { Pildora } from '../../v6/Acciones';

/** El «Volver» de las pantallas sin cabecera nativa. */
export function BotonAtras({ onPress }: { onPress: () => void }) {
  return <Pildora titulo="Volver" icono="atras" onPress={onPress} style={{ alignSelf: 'flex-start' }} />;
}
