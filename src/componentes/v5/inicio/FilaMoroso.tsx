import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import type { ContratoDetalle } from '../../../api/contratos';
import type { PanelArrendador } from '../../../api/panel';
import { puedeContactar } from '../../../cobro/horario';
import { fechaLimiteDeMora, motivoBloqueo } from '../../../cobro/recordatorio';
import { guardarRecordatorio, leerRecordatorio } from '../../../cobro/registro';
import { mensajeRecordatorio, numeroWhatsApp, urlWhatsApp } from '../../../cobro/whatsapp';
import { type MesVencido, textoAtraso } from '../../../inicio/cobrar';
import { fuentes, v2, v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { hoyBogota } from '../../../utilidades/fechas';
import { TEXTO_SIN_TELEFONO } from '../../cobro/BotonRecordatorio';
import { Ventana } from '../../v2/Ventana';
import { BotonTexto } from '../BotonTexto';
import { Cifra } from '../Cifra';
import { IconoV5 } from '../iconos/IconoV5';

export const TEXTO_YA_ABIERTO_HOY = 'Hoy ya abriste WhatsApp para este contrato.';

interface Props {
  moroso: PanelArrendador['morosos'][number];
  /** El detalle del contrato (de ahí sale el teléfono); sin él no se ofrece escribir ni llamar. */
  detalle: ContratoDetalle | undefined;
  /** Meses en mora del estado de cuenta; vacío mientras carga o si falla (no se inventan). */
  meses: readonly MesVencido[];
  ahora: Date;
  /** Marca local al volver de WhatsApp. */
  marca: 'abierto' | 'sigue' | null;
  onAbriendo: () => void;
  onNoAbrio: () => void;
  onVerPagos: () => void;
}

/** Un contrato con saldo vencido: quién, dónde, cuánto, qué meses y qué hacer. */
export function FilaMoroso({
  moroso: m,
  detalle,
  meses,
  ahora,
  marca,
  onAbriendo,
  onNoAbrio,
  onVerPagos,
}: Props) {
  // undefined: todavía leyendo el registro del día; null: nunca.
  const [ultimo, setUltimo] = useState<string | null | undefined>(undefined);
  const [fallo, setFallo] = useState<string | null>(null);
  const enCurso = useRef(false);
  const contratoId = m.contrato_id;

  useEffect(() => {
    let vigente = true;
    void leerRecordatorio(contratoId).then((dia) => {
      if (vigente) setUltimo(dia);
    });
    return () => {
      vigente = false;
    };
  }, [contratoId]);

  const nombre = m.inquilino?.nombre || m.unidad.nombre;
  const telefono = detalle?.inquilino.telefono;
  const numero = numeroWhatsApp(telefono);
  const marcable = (telefono ?? '').replace(/[^\d+]/g, '');
  const conTelefono = marcable.length >= 7;
  const motivo = motivoBloqueo({ numero, yaEnviadoHoy: ultimo === hoyBogota(ahora), ahora });
  const enHorario = puedeContactar(ahora);

  async function escribir() {
    if (enCurso.current || ultimo === undefined || numero === null || !detalle) return;
    const instante = new Date();
    const hoy = hoyBogota(instante);
    // Se revisa otra vez al tocar: el horario o el día pudieron cambiar desde el último pintado.
    if (motivoBloqueo({ numero, yaEnviadoHoy: ultimo === hoy, ahora: instante }) !== null) return;
    const mensaje = mensajeRecordatorio({
      nombreInquilino: detalle.inquilino.nombre || m.inquilino?.nombre,
      lugar: `${m.unidad.nombre}, ${m.inmueble.direccion}`,
      cantidad: m.periodos,
      totalPendienteCentavos: m.monto_centavos,
      periodoMasAntiguo: m.periodo_mas_antiguo,
      fechaLimiteMasAntiguo: fechaLimiteDeMora(hoy, m.dias_mora),
    });
    enCurso.current = true;
    setFallo(null);
    onAbriendo();
    try {
      await Linking.openURL(urlWhatsApp(numero, mensaje));
      await guardarRecordatorio(contratoId, hoy);
      setUltimo(hoy);
    } catch {
      onNoAbrio();
      setFallo('No pudimos abrir WhatsApp.');
    } finally {
      enCurso.current = false;
    }
  }

  async function llamar() {
    if (!conTelefono || !puedeContactar(new Date())) return;
    setFallo(null);
    try {
      await Linking.openURL(`tel:${marcable}`);
    } catch {
      setFallo('No pudimos abrir el teléfono.');
    }
  }

  return (
    <View
      testID={`fila-cobrar-${contratoId}`}
      style={[estilos.fila, marca === 'sigue' && estilos.sigue]}
    >
      {marca === 'sigue' ? <Text style={estilos.etiquetaSigue}>Sigue</Text> : null}
      <View style={estilos.arriba}>
        <View style={estilos.quien}>
          <Text style={estilos.nombre}>{nombre}</Text>
          <Text style={estilos.lugar}>
            {m.inquilino?.nombre
              ? `${m.unidad.nombre} · ${m.inmueble.direccion}`
              : m.inmueble.direccion}
          </Text>
        </View>
        <View style={estilos.cuanto}>
          <Cifra tamano={18} fuerte color={v5.colores.ladrilloTexto}>
            {centavosAPesosTexto(m.monto_centavos)}
          </Cifra>
          <Text style={estilos.atraso}>{textoAtraso(m.periodos, m.dias_mora)}</Text>
        </View>
      </View>
      {meses.length > 0 ? (
        <View style={estilos.meses}>
          {meses.map((mes) => (
            <View key={mes.periodo} style={estilos.mes}>
              <Ventana estado={mes.ventana} tamano="encabezado" marca />
              <Text style={estilos.nombreMes}>{mes.etiqueta}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={estilos.acciones}>
        {marca === 'abierto' ? (
          <View style={estilos.abierto}>
            <IconoV5 nombre="aprobar" tamano={16} color={v5.colores.texto} />
            <Text style={estilos.textoAbierto}>Abierto en WhatsApp</Text>
          </View>
        ) : detalle ? (
          <BotonTexto
            titulo="Escribir"
            accessibilityLabel={`Escribir a ${nombre}`}
            deshabilitado={motivo !== null || ultimo === undefined}
            onPress={() => void escribir()}
          />
        ) : null}
        {detalle ? (
          <BotonTexto
            titulo="Llamar"
            accessibilityLabel={`Llamar a ${nombre}`}
            deshabilitado={!conTelefono || !enHorario}
            onPress={() => void llamar()}
          />
        ) : null}
        <BotonTexto
          titulo="Ver pagos"
          accessibilityLabel={`Ver los pagos de ${nombre}`}
          onPress={onVerPagos}
        />
      </View>
      {detalle && !conTelefono ? <Text style={estilos.nota}>{TEXTO_SIN_TELEFONO}</Text> : null}
      {detalle && conTelefono && numero === null ? (
        <Text style={estilos.nota}>Ese número no sirve para WhatsApp.</Text>
      ) : null}
      {motivo === 'ya_enviado' && marca !== 'abierto' ? (
        <Text style={estilos.nota}>{TEXTO_YA_ABIERTO_HOY}</Text>
      ) : null}
      {fallo ? (
        <Text accessibilityLiveRegion="polite" style={estilos.fallo}>
          {fallo}
        </Text>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: {
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 6,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
  },
  sigue: { backgroundColor: v5.colores.resaltado },
  etiquetaSigue: { fontFamily: fuentes.extranegrita, fontSize: 14, color: v5.colores.tinta },
  arriba: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  quien: { flex: 1, minWidth: 0 },
  nombre: {
    fontFamily: v2.fuentes.tituloFuerte,
    fontSize: 19,
    letterSpacing: -0.4,
    color: v5.colores.tinta,
  },
  lugar: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  cuanto: { alignItems: 'flex-end', maxWidth: '52%' },
  atraso: {
    fontFamily: fuentes.negrita,
    fontSize: 14,
    color: v5.colores.ladrilloTexto,
    textAlign: 'right',
  },
  meses: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 8 },
  mes: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nombreMes: { fontFamily: fuentes.negrita, fontSize: 14, color: v5.colores.tinta },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20 },
  abierto: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: v5.medidas.areaTactil },
  textoAbierto: { fontFamily: fuentes.extranegrita, fontSize: 15, color: v5.colores.texto },
  nota: {
    fontFamily: fuentes.media,
    fontSize: 14,
    lineHeight: 20,
    color: v5.colores.texto,
    paddingBottom: 6,
  },
  fallo: {
    fontFamily: fuentes.negrita,
    fontSize: 14,
    color: v5.colores.ladrilloTexto,
    paddingBottom: 6,
  },
});
