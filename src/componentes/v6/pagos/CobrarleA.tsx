import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { horaDeCierre, puedeContactar, TEXTO_FUERA_DE_HORARIO } from '../../../cobro/horario';
import type { MedioAvisoCobro } from '../../../api/papeles';
import { type Moroso, useAnotarAviso, useRecordatorioMoroso } from '../../../cobro/useRecordatorio';
import type { CuotaPorCobrar } from '../../../cobro/whatsapp';
import { useAvisosCobro } from '../../../consultas/papeles';
import { mesesVencidos } from '../../../inicio/cobrar';
import { enumerar, mesDelPeriodo, primerNombre } from '../../../pagos/presentacion';
import { textoDias } from '../../../panel/presentacion';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import {
  NotaRecordatorio,
  TEXTO_SIN_TELEFONO,
  TEXTO_YA_ABIERTO_HOY,
} from '../Recordatorio';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { Fachada } from '../Escena';
import { diaYMes } from '../inquilino/formato';
import { AvisoV6, Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Seccion } from '../Textos';

/** Con más meses que estos, se dice cuántos son. */
const MESES_NOMBRADOS = 4;

interface Props {
  moroso: Moroso;
  /** Tiene un acuerdo y una cuota vencida: se le cobra esa, no el total. */
  cuota: (CuotaPorCobrar & { cuota_id: string }) | null;
  /** Lo que debe se puede dividir en cuotas. */
  onProponer: (() => void) | null;
  /** Todavía no se sabe si tiene un acuerdo: no se le escribe con otra cuenta. */
  averiguando: boolean;
  /** El año del corte del Panel: los meses de otro año llevan el suyo escrito. */
  anioActual: number;
  ahora: Date;
  /** Al volver de WhatsApp. Nunca se dice que el mensaje se envió. */
  abierto: boolean;
  /** Los meses que debe por fuera de su acuerdo, cuando lo que se le cobra es la cuota. */
  aparte: readonly { periodo: string }[];
  /** Con quién seguir después; null si no queda nadie. */
  siguiente: Moroso | null;
  /** Lo que se le va a cobrar a esa persona: su cuota o el total. */
  debeSiguiente: number;
  onAbriendo: () => void;
  onNoAbrio: () => void;
  onSeguir: () => void;
  onVerPagos: () => void;
  onYaPago: () => void;
  onVolver: () => void;
  refrescando: boolean;
  onRefrescar: () => void;
}

const quien = (m: Moroso) => primerNombre(m.inquilino?.nombre ?? '') || m.unidad.nombre;

/** Cobrarle a una persona (v6, pantalla 13): lo que debe, el mensaje que le va a llegar y cómo mandárselo. */
export function CobrarleA({
  moroso: m,
  cuota,
  onProponer,
  averiguando,
  aparte,
  anioActual,
  ahora,
  abierto,
  siguiente,
  debeSiguiente,
  onAbriendo,
  onNoAbrio,
  onSeguir,
  onVerPagos,
  onYaPago,
  onVolver,
  refrescando,
  onRefrescar,
}: Props) {
  const anotar = useAnotarAviso();
  const abiertos = useAvisosCobro(m.contrato_id).data?.ultimos.reduce<Partial<Record<MedioAvisoCobro, boolean>>>(
    (hoy, a) => ({ ...hoy, [a.medio]: a.hoy }),
    {},
  );
  const recordatorio = useRecordatorioMoroso(m, {
    ahora,
    cuota,
    onAbriendo,
    onNoAbrio,
    abiertoHoy: abiertos?.WHATSAPP,
  });
  const { motivo, sinNumero } = recordatorio;
  const [falloLlamar, setFalloLlamar] = useState(false);

  const nombre = quien(m);
  const marcable = (m.telefono ?? '').replace(/[^\d+]/g, '');
  const conTelefono = marcable.length >= 7;
  const enHorario = puedeContactar(ahora);
  const meses = cuota ? [] : mesesVencidos(m.periodos_detalle, anioActual);

  function escribir() {
    setFalloLlamar(false);
    void recordatorio.escribir();
  }

  async function llamar() {
    if (!conTelefono || !puedeContactar(new Date())) return;
    recordatorio.olvidarFallo();
    setFalloLlamar(false);
    try {
      await Linking.openURL(`tel:${marcable}`);
      anotar(m.contrato_id, 'LLAMADA');
    } catch {
      setFalloLlamar(true);
    }
  }

  const fallo = recordatorio.fallo
    ? 'No pudimos abrir WhatsApp.'
    : falloLlamar
      ? 'No pudimos abrir el teléfono.'
      : null;

  return (
    <Pantalla
      testID={`cobrar-${m.contrato_id}`}
      refrescando={refrescando}
      onRefrescar={onRefrescar}
      cabecera={
        <CabeceraMomento
          tema="cielo"
          recta={meses.length > 0}
          onVolver={onVolver}
          titulo={
            cuota
              ? `${nombre} debe la cuota ${cuota.numero}, ${centavosAPesosTexto(cuota.falta_centavos)}`
              : `${nombre} debe ${centavosAPesosTexto(m.monto_centavos)}`
          }
          bajada={`${
            m.inquilino?.nombre
              ? `${m.unidad.nombre}, ${m.inmueble.direccion}`
              : m.inmueble.direccion
          }\n${cuota ? `De su acuerdo de pago. Se venció el ${diaYMes(cuota.vence)}` : `Lleva ${textoDias(m.dias_mora)} de atraso`}`}
        >
          {meses.length > 0 ? (
            <Fachada
                ventanas={meses.map((mes) => ({
                  clave: mes.periodo,
                  nombre: mes.etiqueta.toLowerCase(),
                  clase: 'debe',
                }))}
              />
          ) : null}
        </CabeceraMomento>
      }
      pie={
        <>
          {abierto && siguiente ? (
            <Boton
              titulo={`Seguir con ${quien(siguiente)}`}
              detalle={`Debe ${centavosAPesosTexto(debeSiguiente)}`}
              onPress={onSeguir}
            />
          ) : abierto ? (
            <Boton titulo="Volver" onPress={onVolver} />
          ) : (
            <Boton
              titulo="Enviar por WhatsApp"
              icono="whatsapp"
              deshabilitado={recordatorio.bloqueado || averiguando}
              onPress={escribir}
            />
          )}
          <Boton
            variante="secundario"
            titulo="Mejor llamar"
            icono="telefono"
            deshabilitado={!conTelefono || !enHorario}
            onPress={() => void llamar()}
          />
        </>
      }
    >
      {fallo ? (
        <Text accessibilityLiveRegion="polite" style={estilos.fallo}>
          {fallo}
        </Text>
      ) : null}
      {abierto ? (
        <AvisoV6
          testID="abierto-en-whatsapp"
          dibujo="chat"
          titulo="Abierto en WhatsApp"
          texto={
            siguiente ? 'Si ya lo mandaste, puedes seguir.' : 'Ya abriste el mensaje de todos.'
          }
        />
      ) : null}
      <Grupo>
        <Seccion>Este mensaje le va a llegar</Seccion>
        <View testID="mensaje-cobro" style={estilos.burbuja}>
          <Text style={estilos.mensaje}>{recordatorio.mensaje}</Text>
        </View>
        <NotaRecordatorio />
      </Grupo>
      {cuota && aparte.length > 0 ? (
        <AvisoV6
          testID="debe-aparte"
          dibujo="calendario_x"
          titulo={`También debe ${aparte.length > MESES_NOMBRADOS ? `${aparte.length} meses` : enumerar(aparte.map((p) => mesDelPeriodo(p.periodo)))}`}
          texto="Va aparte del acuerdo: este mensaje solo habla de la cuota."
        />
      ) : null}
      {!conTelefono ? (
        <AvisoV6 dibujo="celular" titulo={TEXTO_SIN_TELEFONO} texto="Corrígelo en su contrato." />
      ) : sinNumero ? (
        <AvisoV6
          dibujo="celular"
          titulo="Ese número no sirve para WhatsApp."
          texto="Puedes llamar."
        />
      ) : null}
      {motivo === 'ya_enviado' && !abierto ? (
        <AvisoV6 dibujo="chat" titulo={TEXTO_YA_ABIERTO_HOY} texto="Mañana puedes volver a escribir." />
      ) : null}
      {abiertos?.LLAMADA ? (
        <AvisoV6 testID="llamada-hoy" dibujo="celular" titulo="Ya abriste la llamada hoy" />
      ) : null}
      {enHorario ? (
        <AvisoV6
          dibujo="reloj"
          titulo={`Puedes escribirle hasta las ${horaDeCierre(ahora)}`}
          texto="Por ley no se cobra de noche, ni domingos ni festivos."
        />
      ) : (
        <AvisoV6
          testID="fuera-de-horario"
          dibujo="reloj"
          titulo="Ahora no se puede cobrar"
          texto={TEXTO_FUERA_DE_HORARIO}
        />
      )}
      <Fila
        testID="ya-me-pago"
        dibujo="billetes"
        titulo="Ya me pagó"
        detalle="Lo anotas y sale el recibo"
        onPress={onYaPago}
      />
      {onProponer ? (
        <Fila
          testID="proponer-acuerdo"
          dibujo="calendario"
          titulo="Proponerle un acuerdo"
          detalle="Pagar lo que debe en cuotas"
          onPress={onProponer}
        />
      ) : null}
      <Enlace
        titulo="Ver sus pagos"
        accessibilityLabel={`Ver los pagos de ${nombre}`}
        onPress={onVerPagos}
      />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  burbuja: {
    borderRadius: 22,
    borderBottomLeftRadius: 5,
    paddingHorizontal: 18,
    paddingVertical: 16,
    backgroundColor: v6.colores.menta,
  },
  mensaje: { ...tipografiaV6.cuerpo, color: v6.colores.tinta },
  fallo: { ...tipografiaV6.etiqueta, color: v6.colores.rojo },
});
