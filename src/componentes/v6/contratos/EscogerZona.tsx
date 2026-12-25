// Qué lugar es el de la foto: se escoge por su dibujo, y con «Otra» se escribe. Lo usan la entrega y la ficha.
import { View } from 'react-native';

import { ZONAS, type ZonaChip } from '../../../contratos/zonas';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import type { NombreDibujo } from '../dibujos';
import { Celda, Cuadricula } from '../Listas';
import { textoFotos } from './FotosPorZona';

const DIBUJO_ZONA: Record<ZonaChip, NombreDibujo> = {
  Sala: 'sofa',
  Cocina: 'cocina',
  Baño: 'tina',
  Habitación: 'cama',
  Fachada: 'edificio',
  Otra: 'camara',
};

interface Props {
  elegida: ZonaChip | null;
  onElegir: (zona: ZonaChip) => void;
  otra: string;
  onOtra: (texto: string) => void;
  error: string | null;
  /** Los lugares de las fotos que ya están. */
  lugares: readonly string[];
}

/** En «Otra» cuentan las de cualquier lugar que no está en la lista. */
const cuantasEn = (zona: ZonaChip, lugares: readonly string[]) =>
  lugares.filter((l) =>
    zona === 'Otra' ? !(ZONAS as readonly string[]).includes(l) : l === zona,
  ).length;

export function EscogerZona({ elegida, onElegir, otra, onOtra, error, lugares }: Props) {
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Zona">
        <Cuadricula columnas={3}>
          {ZONAS.map((zona) => {
            const cuantas = cuantasEn(zona, lugares);
            return (
              <Celda
                key={zona}
                titulo={zona}
                dibujo={DIBUJO_ZONA[zona]}
                detalle={cuantas === 0 ? 'Agregar' : textoFotos(cuantas)}
                accessibilityLabel={zona}
                elegida={elegida === zona}
                onPress={() => onElegir(zona)}
              />
            );
          })}
        </Cuadricula>
      </View>
      {elegida === 'Otra' ? (
        <CampoTexto
          etiqueta="¿Qué lugar es?"
          valor={otra}
          onCambio={onOtra}
          keyboardType="default"
          autoCapitalize="sentences"
          returnKeyType="done"
        />
      ) : null}
      {error ? <Aviso mensaje={error} /> : null}
    </>
  );
}
