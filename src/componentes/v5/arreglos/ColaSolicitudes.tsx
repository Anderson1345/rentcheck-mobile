import { Ceja } from '../Ceja';
import { Titular } from '../Titular';
import { Segmento } from '../Segmento';
import { EstadoVacio } from '../EstadoVacio';
import { FilaArreglo } from './FilaArreglo';
import { estadoArreglo, urgenciaArreglo } from './textos';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { EstadoSolicitud } from '@/api/mantenimiento';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { useSolicitudes } from '@/consultas/mantenimiento';
import {
  contarPorEstado,
  type FiltroUrgencia,
  filtrosAParametros,
  hayFiltros,
  listaDeSegmento,
  OPCIONES_FILTRO_URGENCIA,
  opcionesDeUnidad,
  SEGMENTOS_ARRENDADOR,
  SIN_FILTROS,
} from '@/mantenimiento/reglas';
import { espaciado } from '@/tema';
import { Boton } from '@/componentes/Boton';
import { ControlSegmentado } from '@/componentes/ControlSegmentado';
import { OpcionesRadio } from '@/componentes/contratos/AccionesContrato';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { HojaInferior } from '@/componentes/v2/HojaInferior';

const TODAS_LAS_UNIDADES = '__todas__';

const VACIO_POR_ESTADO: Record<EstadoSolicitud, string> = {
  PENDIENTE: 'No hay solicitudes pendientes',
  EN_PROCESO: 'No hay solicitudes en proceso',
  RESUELTO: 'No hay solicitudes resueltas',
};

export function ColaSolicitudes() {
  const router = useRouter();
  const [estado, setEstado] = useState<EstadoSolicitud>('PENDIENTE');
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const [verUnidades, setVerUnidades] = useState(false);
  const consulta = useSolicitudes(filtrosAParametros(filtros));
  useRefrescarAlEnfocar(consulta);
  // Las unidades salen de los inmuebles del arrendador; si no cargan, solo falta ese filtro.
  const inmuebles = useInmuebles();
  const unidades = inmuebles.data ? opcionesDeUnidad(inmuebles.data) : [];
  const unidadElegida = unidades.find((u) => u.valor === filtros.unidadId);

  const cuenta = consulta.data ? contarPorEstado(consulta.data) : null;
  const conFiltros = hayFiltros(filtros);

  function elegirUnidad(valor: string) {
    setFiltros((f) => ({ ...f, unidadId: valor === TODAS_LAS_UNIDADES ? null : valor }));
    setVerUnidades(false);
  }

  let contenido;
  if (consulta.data === undefined) {
    contenido = consulta.isPending ? (
      <EsqueletoCarga filas={3} />
    ) : (
      <ErrorConReintento error={consulta.error} onReintentar={() => void consulta.refetch()} />
    );
  } else {
    const visibles = listaDeSegmento(consulta.data, estado);
    if (visibles.length > 0) {
      contenido = (
        <View>
          {visibles.map((s, indice) => (
            <FilaArreglo
              key={s.id}
              solicitud={s}
              numero={indice + 1}
              contexto={s.unidad.nombre + ' · ' + (s.inquilino.nombre ?? 'Inquilino sin datos')}
              onPress={() => router.push({ pathname: '/mantenimiento/[id]', params: { id: s.id } })}
            />
          ))}
        </View>
      );
    } else if (conFiltros) {
      contenido = (
        <EstadoMensaje
          titulo="No hay solicitudes con estos filtros"
          mensaje="Prueba con otra urgencia u otra unidad."
        >
          <Boton
            titulo="Quitar filtros"
            variante="acento"
            ancho="completo"
            onPress={() => setFiltros(SIN_FILTROS)}
          />
        </EstadoMensaje>
      );
    } else if (consulta.data.length === 0) {
      contenido = (
        <EstadoVacio
          titulo="Aún no hay solicitudes de mantenimiento"
          detalle="Cuando tus inquilinos pidan un arreglo, aparecerán aquí."
        />
      );
    } else {
      contenido = <EstadoVacio titulo={VACIO_POR_ESTADO[estado]} />;
    }
  }

  return (
    <View style={estilos.grupo}>
      {cuenta ? <Ceja>{cuenta.PENDIENTE + cuenta.EN_PROCESO} abiertos</Ceja> : null}
      <Titular>Arreglos</Titular>
      <Segmento
        accessibilityLabel="Estado de la solicitud"
        opciones={SEGMENTOS_ARRENDADOR.map((s) => ({
          clave: s.valor,
          etiqueta: cuenta
            ? estadoArreglo[s.valor] + ' · ' + cuenta[s.valor]
            : estadoArreglo[s.valor],
        }))}
        activa={estado}
        onCambiar={setEstado}
      />

      <View style={estilos.filtros}>
        <ControlSegmentado<FiltroUrgencia>
          opciones={OPCIONES_FILTRO_URGENCIA.map((o) => ({
            ...o,
            etiqueta: o.valor === 'TODAS' ? o.etiqueta : urgenciaArreglo[o.valor],
          }))}
          valor={filtros.urgencia}
          onCambio={(urgencia) => setFiltros((f) => ({ ...f, urgencia }))}
        />
        {unidades.length > 0 ? (
          <>
            <Boton
              titulo={`Unidad: ${unidadElegida?.etiqueta ?? 'Todas las unidades'}`}
              variante="secundario"
              ancho="completo"
              onPress={() => setVerUnidades((v) => !v)}
            />
            {verUnidades ? (
              <HojaInferior
                visible={verUnidades}
                onCerrar={() => setVerUnidades(false)}
                accessibilityLabel="Filtrar por unidad"
              >
                <OpcionesRadio
                  opciones={[
                    { valor: TODAS_LAS_UNIDADES, etiqueta: 'Todas las unidades' },
                    ...unidades,
                  ]}
                  valor={filtros.unidadId ?? TODAS_LAS_UNIDADES}
                  onCambio={elegirUnidad}
                />
              </HojaInferior>
            ) : null}
          </>
        ) : null}
      </View>

      {contenido}
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: espaciado.md },
  filtros: { gap: espaciado.xs },
});
