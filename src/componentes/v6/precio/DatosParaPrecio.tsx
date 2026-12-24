import { View } from 'react-native';

import {
  type ComparableEscrito,
  type ErroresComparable,
  MAXIMO_COMPARABLES,
  MAXIMO_DESCRIPCION_PRECIO,
} from '../../../precio/formulario';
import { CampoDinero } from '../../CampoDinero';
import { CampoTexto } from '../../CampoTexto';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { DosCampos, GrupoCampos } from '../Formulario';
import { Apoyo } from '../Textos';

interface Props {
  descripcion: string;
  onDescripcion: (texto: string) => void;
  comparables: readonly ComparableEscrito[];
  errores: Record<number, ErroresComparable>;
  onCambiar: (clave: number, cambio: Partial<ComparableEscrito>) => void;
  onAgregar: () => void;
  onQuitar: (clave: number) => void;
}

/** Lo que ayuda a afinar el precio. Nada es obligatorio. */
export function DatosParaPrecio({
  descripcion,
  onDescripcion,
  comparables,
  errores,
  onCambiar,
  onAgregar,
  onQuitar,
}: Props) {
  return (
    <>
      <GrupoCampos>
        <CampoTexto
          etiqueta="Cuéntanos cómo es (opcional)"
          valor={descripcion}
          onCambio={onDescripcion}
          placeholder="Remodelado, piso 3, parqueadero cubierto…"
          ayuda={
            descripcion.length > MAXIMO_DESCRIPCION_PRECIO - 100
              ? `Te quedan ${MAXIMO_DESCRIPCION_PRECIO - descripcion.length} letras.`
              : 'El área y las habitaciones ya las tenemos.'
          }
          multiline
          maxLength={MAXIMO_DESCRIPCION_PRECIO}
          autoCapitalize="sentences"
        />
      </GrupoCampos>
      <GrupoCampos
        titulo="Arriendos parecidos que conoces"
        explicacion="De la misma zona, los que hayas visto en avisos o te hayan contado. También es opcional."
      >
        {comparables.map((comparable, i) => (
          <View key={comparable.clave} testID="arriendo-parecido" style={{ gap: 2 }}>
            <DosCampos>
              <CampoDinero
                etiqueta="Piden al mes"
                valorCentavos={comparable.canonCentavos}
                onCambio={(canonCentavos) => onCambiar(comparable.clave, { canonCentavos })}
                error={errores[comparable.clave]?.canon}
              />
              <CampoTexto
                etiqueta="Área en m²"
                valor={comparable.area}
                onCambio={(area) => onCambiar(comparable.clave, { area })}
                error={errores[comparable.clave]?.area}
                ayuda="Si la sabes"
                keyboardType="decimal-pad"
                returnKeyType="done"
              />
            </DosCampos>
            <Enlace
              alInicio
              titulo="Quitar este"
              accessibilityLabel={`Quitar el arriendo parecido ${i + 1}`}
              onPress={() => onQuitar(comparable.clave)}
            />
          </View>
        ))}
        {comparables.length < MAXIMO_COMPARABLES ? (
          <Boton
            variante="secundario"
            icono="mas"
            titulo={comparables.length === 0 ? 'Agregar un arriendo' : 'Agregar otro'}
            onPress={onAgregar}
          />
        ) : (
          <Apoyo>{`Puedes escribir hasta ${MAXIMO_COMPARABLES}.`}</Apoyo>
        )}
      </GrupoCampos>
    </>
  );
}
