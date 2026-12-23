import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ContratoResumen } from '@/api/contratos';
import type { PanelArrendador } from '@/api/panel';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { Ventana } from '@/componentes/v2/Ventana';
import { Boton } from '@/componentes/v5/Boton';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { Cifra } from '@/componentes/v5/Cifra';
import { Titular } from '@/componentes/v5/Titular';
import {
  ETIQUETA_TIPO_UNIDAD,
  ETIQUETA_USO,
  textoCanon,
  unidadPorCompletar,
} from '@/inmuebles/etiquetas';
import { TEXTO_ESTADO, type UnidadConEstado, ventanaOcupacionV5 } from '@/inmuebles/presentacion';
import { v5 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga } from '@/utilidades/fechas';

const etiqueta = (estado: UnidadConEstado['estado']) =>
  estado === 'EN_MORA' ? 'Vencido' : estado ? TEXTO_ESTADO[estado] : 'Sin estado';

export function RejillaUnidades({
  unidades,
  seleccionada,
  onElegir,
}: {
  unidades: readonly UnidadConEstado[];
  seleccionada?: string;
  onElegir: (id: string) => void;
}) {
  return (
    <View style={estilos.rejilla} testID="rejilla-unidades">
      {unidades.map(({ unidad, estado }) => {
        const activa = unidad.id === seleccionada;
        const ventana = ventanaOcupacionV5(estado);
        const color = activa ? v5.colores.crema : v5.colores.tinta;
        return (
          <Pressable
            key={unidad.id}
            testID={`ventana-unidad-${unidad.id}`}
            accessibilityRole="button"
            accessibilityState={{ selected: activa }}
            accessibilityLabel={`${unidad.nombre}, ${etiqueta(estado)}`}
            onPress={() => onElegir(unidad.id)}
            style={[estilos.celda, activa && estilos.elegida]}
          >
            <Ventana estado={ventana ?? 'libre'} tamano="estado" />
            <Cifra tamano={13} color={color}>
              {unidad.nombre}
            </Cifra>
            {estado ? (
              <TextoV2 variante="filaSubtitulo" color={color}>
                {etiqueta(estado)}
              </TextoV2>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function UnidadElegida({
  valor: { unidad, estado },
  libreDesde,
  contrato,
  moroso,
  sinActivoConfirmado,
  onVerUnidad,
  onVerPagos,
  onVerContrato,
  onCrearContrato,
  pasoBorrador,
  alFallarFoto,
}: {
  valor: UnidadConEstado;
  libreDesde?: string | null;
  contrato?: ContratoResumen;
  moroso?: PanelArrendador['morosos'][number];
  sinActivoConfirmado: boolean;
  onVerUnidad: () => void;
  onVerPagos: (id: string) => void;
  onVerContrato: (id: string) => void;
  onCrearContrato: () => void;
  /** Paso (1 a 6) del contrato a medias de esta unidad, si lo hay. */
  pasoBorrador?: number;
  alFallarFoto: () => void;
}) {
  const medidas = [
    unidad.metros_cuadrados == null ? null : `${Number(unidad.metros_cuadrados)} m²`,
    unidad.numero_habitaciones == null ? null : `${unidad.numero_habitaciones} hab.`,
    unidad.numero_banos == null
      ? null
      : unidad.numero_banos === 1
        ? '1 baño'
        : `${unidad.numero_banos} baños`,
  ]
    .filter(Boolean)
    .join(' · ');
  const contratoId = contrato?.id ?? moroso?.contrato_id;
  return (
    <View style={estilos.ficha} testID="unidad-seleccionada">
      <View style={estilos.identidad}>
        {unidad.foto_principal_url ? (
          <FotoUnidad key={unidad.id} uri={unidad.foto_principal_url} alFallar={alFallarFoto} />
        ) : null}
        <View style={estilos.nombre}>
          <Titular nivel="seccion">{unidad.nombre}</Titular>
          <TextoV2 variante="cuerpo">
            {contrato?.inquilino.nombre ??
              moroso?.inquilino?.nombre ??
              (sinActivoConfirmado ? 'Sin inquilino' : '')}
          </TextoV2>
        </View>
      </View>
      {estado ? (
        <TextoV2
          variante="cuerpoMedio"
          color={estado === 'EN_MORA' ? v5.colores.ladrilloTexto : v5.colores.texto}
        >
          {etiqueta(estado)}
        </TextoV2>
      ) : null}
      {libreDesde ? (
        <TextoV2 variante="filaSubtitulo">
          {`Libre desde el ${formatearFechaLarga(libreDesde)}`}
        </TextoV2>
      ) : null}
      {moroso ? (
        <Cifra
          fuerte
          color={v5.colores.ladrilloTexto}
        >{`${centavosAPesosTexto(moroso.monto_centavos)} por cobrar · ${moroso.dias_mora} días`}</Cifra>
      ) : null}
      {contrato ? <Cifra>{centavosAPesosTexto(contrato.canon_centavos)}</Cifra> : null}
      <TextoV2 variante="filaSubtitulo">
        {`${ETIQUETA_TIPO_UNIDAD[unidad.tipo]} · ${ETIQUETA_USO[unidad.uso_permitido]} · canon base ${textoCanon(unidad.canon_base_centavos)}`}
      </TextoV2>
      {medidas ? <TextoV2 variante="filaSubtitulo">{medidas}</TextoV2> : null}
      {unidadPorCompletar(unidad) ? (
        <TextoV2 variante="filaSubtitulo">Por completar</TextoV2>
      ) : null}
      <View style={estilos.acciones}>
        <Boton titulo="Ver la unidad" onPress={onVerUnidad} style={estilos.accion} />
        {contratoId ? (
          <Boton
            titulo="Ver pagos"
            variante="linea"
            style={estilos.accion}
            onPress={() => onVerPagos(contratoId)}
          />
        ) : null}
        {!contratoId && estado === 'LIBRE' ? (
          <Boton
            titulo={
              pasoBorrador ? `Continuar contrato · paso ${pasoBorrador} de 6` : 'Crear contrato'
            }
            variante="linea"
            style={estilos.accion}
            onPress={onCrearContrato}
          />
        ) : null}
      </View>
      {contratoId ? (
        <BotonTexto titulo="Ver contrato →" onPress={() => onVerContrato(contratoId)} />
      ) : null}
    </View>
  );
}

function FotoUnidad({ uri, alFallar }: { uri: string; alFallar: () => void }) {
  const [fallida, setFallida] = useState<string | null>(null);
  const renovada = useRef(false);
  return uri === fallida ? null : (
    <Image
      source={{ uri }}
      cachePolicy="memory"
      style={estilos.miniatura}
      onError={() => {
        setFallida(uri);
        if (!renovada.current) {
          renovada.current = true;
          alFallar();
        }
      }}
    />
  );
}

const estilos = StyleSheet.create({
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, justifyContent: 'flex-start' },
  celda: {
    width: '33.33%',
    minHeight: 86,
    padding: 6,
    gap: 3,
    alignItems: 'center',
    borderRadius: 14,
  },
  elegida: { backgroundColor: v5.colores.tinta },
  ficha: {
    gap: 6,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: v5.colores.divisor,
  },
  identidad: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  miniatura: { width: 64, height: 58, borderRadius: 12 },
  nombre: { flex: 1 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  accion: { flexGrow: 1, flexBasis: 130 },
});
