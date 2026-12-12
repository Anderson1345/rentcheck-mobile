import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ContratoResumen, EstadoPeriodoApi } from '@/api/contratos';
import { mensajeDeError } from '@/api/errores';
import { ImagenAmpliable } from '@/componentes/VisorImagen';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import type { EstadoVentana } from '@/componentes/v2/Ventana';
import { Boton } from '@/componentes/v5/Boton';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { FilaLibro } from '@/componentes/v5/FilaLibro';
import { Titular } from '@/componentes/v5/Titular';
import { numeroWhatsApp } from '@/cobro/whatsapp';
import { useContrato, useEstadoCuenta } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useFotosInventario } from '@/consultas/inventario';
import { useSolicitudes } from '@/consultas/mantenimiento';
import { mesDePeriodo } from '@/contratos/acciones';
import { resumenPeriodosUnidad } from '@/inmuebles/periodosUnidad';
import { v5 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga } from '@/utilidades/fechas';

const ESTADOS: Record<EstadoPeriodoApi, { ventana: EstadoVentana; texto: string }> = {
  VENCIDO: { ventana: 'mora', texto: 'Vencido' },
  PARCIAL: { ventana: 'parcial', texto: 'Parcial' },
  PENDIENTE: { ventana: 'sinReportar', texto: 'Por pagar' },
  EN_REVISION: { ventana: 'revision', texto: 'En revisión' },
  PAGADO: { ventana: 'pagado', texto: 'Pagado' },
};

export function ContratoEnUnidad({
  contrato,
  unidadId,
}: {
  contrato: ContratoResumen;
  unidadId: string;
}) {
  const router = useRouter();
  const cuenta = useEstadoCuenta(contrato.id);
  const detalle = useContrato(contrato.id);
  useRefrescarAlEnfocar(cuenta);
  useRefrescarAlEnfocar(detalle);
  const resumen = resumenPeriodosUnidad(cuenta.data?.periodos ?? []);
  const nombre = contrato.inquilino.nombre;
  const telefono = detalle.data?.inquilino.telefono;
  const verPagos = () =>
    router.push({ pathname: '/contrato/[id]/estado-cuenta', params: { id: contrato.id } });

  return (
    <>
      {cuenta.isPending ? <EsqueletoV2 filas={2} /> : null}
      {cuenta.isError ? (
        <View>
          <TextoV2>{mensajeDeError(cuenta.error)}</TextoV2>
          <BotonTexto titulo="Reintentar estado de cuenta" onPress={() => void cuenta.refetch()} />
        </View>
      ) : null}
      {resumen.vencidos.length ? (
        <View>
          <TextoV2 variante="cuerpoMedio" color={v5.colores.ladrilloTexto}>
            {`Debe ${resumen.vencidos.map((p) => mesDePeriodo(p.periodo).toLowerCase()).join(', ')}`}
          </TextoV2>
          <Titular color={v5.colores.ladrilloTexto}>
            {centavosAPesosTexto(resumen.saldoCentavos)}
          </Titular>
        </View>
      ) : null}
      <View>
        {[...resumen.vencidos, ...(resumen.proximo ? [resumen.proximo] : [])].map((p) => (
          <FilaLibro
            key={p.periodo}
            mes={mesDePeriodo(p.periodo)}
            ventana={ESTADOS[p.estado].ventana}
            estado={`${ESTADOS[p.estado].texto} · ${formatearFechaLarga(p.fechaLimite)}`}
            monto={centavosAPesosTexto(p.canonVigenteCentavos - p.montoAprobadoCentavos)}
            tamanoVentana="resumen"
          />
        ))}
      </View>
      <Boton titulo="Ver pagos" onPress={verPagos} />

      <Titular nivel="seccion">Quién vive aquí</Titular>
      <View style={estilos.identidad}>
        <View style={estilos.detalle}>
          <TextoV2 variante="filaTitulo">{nombre}</TextoV2>
          <TextoV2 variante="filaSubtitulo">
            {`Desde ${mesDePeriodo(contrato.fecha_inicio).toLowerCase()} · ${contrato.vinculado ? 'ya entró con su código' : 'aún no ha entrado con su código'}`}
          </TextoV2>
        </View>
        <Contacto nombre={nombre} telefono={telefono} />
      </View>
      <Pressable
        style={estilos.fila}
        accessibilityRole="button"
        accessibilityLabel="Ver contrato activo"
        onPress={() => router.push({ pathname: '/contrato/[id]', params: { id: contrato.id } })}
      >
        <View style={estilos.detalle}>
          <TextoV2 variante="filaTitulo">Contrato activo</TextoV2>
          <TextoV2 variante="filaSubtitulo">{`${centavosAPesosTexto(contrato.canon_centavos)} al mes · paga el ${contrato.dia_pago}`}</TextoV2>
          <TextoV2 variante="filaSubtitulo">{`Hasta el ${formatearFechaLarga(contrato.fecha_fin)}`}</TextoV2>
        </View>
        <TextoV2>›</TextoV2>
      </Pressable>

      <ArreglosUnidad unidadId={unidadId} />
      <Inventario contratoId={contrato.id} />
    </>
  );
}

function Contacto({ nombre, telefono }: { nombre: string; telefono: string | undefined }) {
  const [error, setError] = useState(false);
  const limpio = telefono?.trim().replace(/[\s().-]/g, '') ?? '';
  const puedeLlamar = /^\+?\d{7,15}$/.test(limpio);
  const whatsapp = numeroWhatsApp(telefono);
  const abrir = (url: string) => {
    setError(false);
    void Linking.openURL(url).catch(() => setError(true));
  };
  if (!puedeLlamar && !whatsapp) return null;
  return (
    <View>
      <View style={estilos.contactos}>
        {whatsapp ? (
          <IconoContacto
            etiqueta={`Escribir a ${nombre} por WhatsApp`}
            onPress={() => abrir(`https://wa.me/${whatsapp}`)}
            trazo="M21 11.5a8.5 8.5 0 0 1-12.8 7.3L4 20l1.3-4a8.5 8.5 0 1 1 15.7-4.5Z"
          />
        ) : null}
        {puedeLlamar ? (
          <IconoContacto
            etiqueta={`Llamar a ${nombre}`}
            onPress={() => abrir(`tel:${limpio}`)}
            trazo="M7 3 4 5c-2 2 1 8 4 11s9 6 11 4l2-3-5-3-2 2c-3-1-5-3-6-6l2-2-3-5Z"
          />
        ) : null}
      </View>
      {error ? <TextoV2 variante="filaSubtitulo">No se pudo abrir el contacto.</TextoV2> : null}
    </View>
  );
}

function IconoContacto({
  etiqueta,
  onPress,
  trazo,
}: {
  etiqueta: string;
  onPress: () => void;
  trazo: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={estilos.icono}
      onPress={onPress}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path d={trazo} stroke={v5.colores.tinta} strokeWidth={1.8} strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

export function ArreglosUnidad({ unidadId }: { unidadId: string }) {
  const router = useRouter();
  const consulta = useSolicitudes({ unidadId });
  useRefrescarAlEnfocar(consulta);
  const abiertas = consulta.data?.filter(
    (a) => a.unidad_id === unidadId && a.estado !== 'RESUELTO',
  );
  return (
    <View style={estilos.grupo}>
      <Titular nivel="seccion">Arreglos</Titular>
      {consulta.isPending ? (
        <EsqueletoV2 filas={1} />
      ) : consulta.isError ? (
        <BotonTexto titulo="Reintentar arreglos" onPress={() => void consulta.refetch()} />
      ) : abiertas?.length ? (
        abiertas.map((a) => (
          <Pressable
            key={a.id}
            style={estilos.fila}
            accessibilityRole="button"
            accessibilityLabel={`Ver arreglo: ${a.descripcion}`}
            onPress={() => router.push({ pathname: '/mantenimiento/[id]', params: { id: a.id } })}
          >
            {a.adjunto_tipo === 'IMAGEN' && a.adjunto_url ? (
              <Miniatura
                uri={a.adjunto_url}
                renovar={() => void consulta.refetch({ cancelRefetch: false })}
              />
            ) : null}
            <View style={estilos.detalle}>
              <TextoV2 variante="filaTitulo" numberOfLines={2}>
                {a.descripcion}
              </TextoV2>
              <TextoV2 variante="filaSubtitulo">
                {`${a.estado === 'PENDIENTE' ? 'Sin iniciar' : 'En arreglo'}${a.urgencia === 'ALTO' ? ' · Urgente' : ''}`}
              </TextoV2>
            </View>
            <TextoV2>›</TextoV2>
          </Pressable>
        ))
      ) : (
        <TextoV2 variante="filaSubtitulo">Sin arreglos abiertos</TextoV2>
      )}
    </View>
  );
}

function Inventario({ contratoId }: { contratoId: string }) {
  const consulta = useFotosInventario(contratoId, 'ENTREGA');
  useRefrescarAlEnfocar(consulta);
  const fotos = consulta.data?.filter((f) => f.foto_url).slice(0, 4);
  return (
    <View style={estilos.grupo}>
      <Titular nivel="seccion">Inventario de entrega</Titular>
      {consulta.isPending ? (
        <EsqueletoV2 filas={1} />
      ) : consulta.isError ? (
        <BotonTexto titulo="Reintentar inventario" onPress={() => void consulta.refetch()} />
      ) : fotos?.length ? (
        <View style={estilos.fotos}>
          {fotos.map((f) => (
            <FotoInventario
              key={f.id}
              uri={f.foto_url!}
              zona={f.zona}
              renovar={() => void consulta.refetch({ cancelRefetch: false })}
            />
          ))}
        </View>
      ) : (
        <TextoV2 variante="filaSubtitulo">Sin fotos disponibles</TextoV2>
      )}
    </View>
  );
}

function useFotoConReintento(uri: string, renovar: () => void) {
  const [fallida, setFallida] = useState<string | null>(null);
  const renovada = useRef(false);
  return {
    visible: fallida !== uri,
    alFallar: () => {
      setFallida(uri);
      if (renovada.current) return;
      renovada.current = true;
      renovar();
    },
  };
}

function Miniatura({ uri, renovar }: { uri: string; renovar: () => void }) {
  const { visible, alFallar } = useFotoConReintento(uri, renovar);
  return visible ? (
    <Image source={{ uri }} cachePolicy="memory" style={estilos.miniatura} onError={alFallar} />
  ) : null;
}

function FotoInventario({
  uri,
  zona,
  renovar,
}: {
  uri: string;
  zona: string;
  renovar: () => void;
}) {
  const { visible, alFallar } = useFotoConReintento(uri, renovar);
  return visible ? (
    <ImagenAmpliable
      uri={uri}
      descripcion={`foto de inventario: ${zona}`}
      cachePolicy="memory"
      style={estilos.miniatura}
      onError={alFallar}
    >
      <Image source={{ uri }} cachePolicy="memory" style={estilos.miniatura} onError={alFallar} />
    </ImagenAmpliable>
  ) : null;
}

const estilos = StyleSheet.create({
  identidad: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detalle: { flex: 1, gap: 3 },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: v5.colores.divisor,
  },
  contactos: { flexDirection: 'row', gap: 6 },
  icono: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: v5.colores.segmentoFondo,
  },
  grupo: { gap: 8 },
  fotos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  miniatura: { width: 64, height: 60, borderRadius: 10 },
});
