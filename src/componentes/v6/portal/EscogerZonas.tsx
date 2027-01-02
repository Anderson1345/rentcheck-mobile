import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Filtros } from '../../../api/portal';
import { useZonas } from '../../../consultas/portal';
import { alternarZona, detalleDeZona, estaPuesta, MAXIMO_DE_ZONAS, quitarZona, zonasPara } from '../../../portal/zonas';
import { Pildora } from '../Acciones';
import { CampoBuscar } from '../CampoBuscar';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { Casilla } from '../Opciones';
import { Apoyo } from '../Textos';

interface Props {
  filtros: Filtros;
  onCambiar: (donde: Pick<Filtros, 'ciudad' | 'zonas'>) => void;
}

/** Barrios, localidades o una ciudad entera, de los que tienen anuncios. Varios a la vez. */
export function EscogerZonas({ filtros, onCambiar }: Props) {
  const [escrito, setEscrito] = useState('');
  const { data, error, isPending, refetch } = useZonas();
  const zonas = filtros.zonas ?? [];
  const encontradas = data ? zonasPara(data, escrito) : [];
  const llenas = zonas.length >= MAXIMO_DE_ZONAS;
  return (
    <View style={estilos.caja}>
      {zonas.length > 0 || filtros.ciudad ? (
        <View style={estilos.puestas}>
          {zonas.map((z) => (
            <Pildora
              key={z}
              titulo={z}
              icono="cerrar"
              accessibilityLabel={`Quitar ${z}`}
              onPress={() => onCambiar(quitarZona(filtros, z))}
            />
          ))}
          {zonas.length === 0 && filtros.ciudad ? (
            <Pildora
              titulo={`Toda ${filtros.ciudad}`}
              icono="cerrar"
              accessibilityLabel={`Quitar ${filtros.ciudad}`}
              onPress={() => onCambiar({ zonas: [], ciudad: null })}
            />
          ) : null}
        </View>
      ) : null}
      <CampoBuscar
        testID="buscar-zona"
        indicacion="Busca un barrio o una localidad"
        valor={escrito}
        onCambiar={setEscrito}
      />
      {data ? (
        <View>
          {encontradas.map((z) => {
            const puesta = estaPuesta(filtros, z);
            return (
              <Casilla
                key={`${z.clase}-${z.ciudad}-${z.nombre}`}
                testID={`zona-${z.clase}-${z.nombre}`}
                titulo={z.nombre}
                detalle={detalleDeZona(z)}
                valor={puesta}
                deshabilitado={llenas && !puesta && z.clase !== 'ciudad'}
                onCambiar={() => {
                  onCambiar(alternarZona(filtros, z));
                  setEscrito('');
                }}
              />
            );
          })}
          {encontradas.length === 0 ? (
            <Apoyo>
              {escrito.trim() === '' ? 'Todavía no hay lugares publicados.' : `No hay lugares en «${escrito.trim()}» por ahora.`}
            </Apoyo>
          ) : null}
          {llenas ? <Apoyo>{`Se pueden escoger hasta ${MAXIMO_DE_ZONAS}.`}</Apoyo> : null}
        </View>
      ) : isPending ? (
        <Esqueleto filas={2} />
      ) : (
        <ErrorConReintento que="los barrios" error={error} onReintentar={() => void refetch()} />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { gap: 12 },
  puestas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
