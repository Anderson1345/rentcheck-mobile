import { View } from 'react-native';

import {
  type FiltrosLista,
  type FiltroUrgencia,
  OPCIONES_FILTRO_URGENCIA,
  type OpcionUnidad,
  SIN_FILTROS,
} from '../../../mantenimiento/reglas';
import { HojaInferior } from '../../v2/HojaInferior';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { BarraOpciones, OpcionConCirculo } from '../Opciones';
import { Grupo } from '../Pantalla';
import { Seccion } from '../Textos';

interface Props {
  visible: boolean;
  onCerrar: () => void;
  filtros: FiltrosLista;
  onCambiar: (filtros: FiltrosLista) => void;
  /** Vacías si los inmuebles no cargan: solo falta ese filtro. */
  unidades: readonly OpcionUnidad[];
}

/** Ver solo unos arreglos: por urgencia o por unidad. Se aplica al tocar. */
export function FiltrarArreglos({ visible, onCerrar, filtros, onCambiar, unidades }: Props) {
  return (
    <HojaInferior
      testID="hoja-filtrar"
      visible={visible}
      onCerrar={onCerrar}
      accessibilityLabel="Filtrar arreglos"
    >
      <Grupo>
        <Seccion>¿Cuáles quieres ver?</Seccion>
        <BarraOpciones<FiltroUrgencia>
          rol="radio"
          accessibilityLabel="Urgencia"
          opciones={OPCIONES_FILTRO_URGENCIA.map((o) => ({ clave: o.valor, etiqueta: o.etiqueta }))}
          activa={filtros.urgencia}
          onCambiar={(urgencia) => onCambiar({ ...filtros, urgencia })}
        />
        {unidades.length > 0 ? (
          <View accessibilityRole="radiogroup" accessibilityLabel="Unidad">
            <OpcionConCirculo
              titulo="Todas las unidades"
              elegida={filtros.unidadId === null}
              onElegir={() => onCambiar({ ...filtros, unidadId: null })}
            />
            {unidades.map((u) => (
              <OpcionConCirculo
                key={u.valor}
                titulo={u.etiqueta}
                detalle={u.detalle}
                elegida={filtros.unidadId === u.valor}
                onElegir={() => onCambiar({ ...filtros, unidadId: u.valor })}
              />
            ))}
          </View>
        ) : null}
        <Boton titulo="Ver arreglos" icono="visto" onPress={onCerrar} />
        <Enlace
          titulo="Quitar filtros"
          onPress={() => {
            onCambiar(SIN_FILTROS);
            onCerrar();
          }}
        />
      </Grupo>
    </HojaInferior>
  );
}
