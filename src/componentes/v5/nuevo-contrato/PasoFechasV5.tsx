import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CampoTexto } from '../../CampoTexto';
import type { BorradorContrato, ErroresPaso } from '../../../contratos/esquemas';
import { v5 } from '../../../tema';
import { compararFechas, formatearFechaLarga } from '../../../utilidades/fechas';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';
import { Ayuda, estilosPaso, Fichas, MensajeError } from '../formulario/Controles';
import { opcionesInicio } from './pasos';

interface Props {
  valores: BorradorContrato;
  errores: ErroresPaso;
  hoy: string;
  /** Día siguiente al contrato que hoy tiene la unidad, si lo tiene. */
  sugerida: string | null | undefined;
  /** Cuándo y cuánto es el primer cobro (o la regla, si no se sabe). */
  primerCobro: string;
  cambiar: (parcial: Partial<BorradorContrato>) => void;
}

const DURACIONES = [6, 12, 24, 36];
const DIAS = [1, 5, 10, 15, 20, 25];
const OTRA = 'otra';

const fechaLarga = (fecha: string) => (fecha ? formatearFechaLarga(fecha) : '—');

/** Paso 4: cuándo empieza, cuánto dura y qué día paga. */
export function PasoFechasV5({ valores, errores, hoy, sugerida, primerCobro, cambiar }: Props) {
  const inicios = opcionesInicio(hoy, sugerida);
  const [otraElegida, setOtraElegida] = useState(false);
  const otra = otraElegida || !inicios.some((o) => o.fecha === valores.fechaInicio);
  const futuro = valores.fechaInicio !== '' && compararFechas(valores.fechaInicio, hoy) > 0;
  const otraDuracion = valores.duracionMeses === null;

  return (
    <View style={estilosPaso.grupo}>
      <Text style={estilosPaso.etiqueta}>Empieza</Text>
      <Fichas
        grupo="Empieza"
        opciones={[
          ...inicios.map((o) => ({
            clave: o.fecha,
            etiqueta: o.titulo,
            sub: fechaLarga(o.fecha),
            accesible: `Empieza: ${o.titulo}, ${fechaLarga(o.fecha)}`,
          })),
          { clave: OTRA, etiqueta: 'Otra fecha', sub: 'Elegir', accesible: 'Empieza: otra fecha' },
        ]}
        elegida={otra ? OTRA : valores.fechaInicio}
        onElegir={(clave) => {
          setOtraElegida(clave === OTRA);
          if (clave !== OTRA) cambiar({ fechaInicio: clave });
        }}
      />
      {otra ? (
        <SelectorFecha
          etiqueta="Fecha de inicio"
          valor={valores.fechaInicio}
          hoy={hoy}
          error={errores.fechaInicio}
          onCambio={(fechaInicio) => cambiar({ fechaInicio })}
        />
      ) : errores.fechaInicio ? (
        <MensajeError mensaje={errores.fechaInicio} />
      ) : null}
      {futuro ? (
        <Ayuda>{`El contrato quedará Programado: empieza el ${formatearFechaLarga(valores.fechaInicio)}`}</Ayuda>
      ) : null}

      <Text style={estilosPaso.etiqueta}>Dura</Text>
      <Fichas
        grupo="Duración"
        opciones={[
          ...DURACIONES.map((meses) => ({ clave: String(meses), etiqueta: `${meses} meses` })),
          { clave: OTRA, etiqueta: 'Otra fecha', accesible: 'Dura: otra fecha' },
        ]}
        elegida={otraDuracion ? OTRA : String(valores.duracionMeses)}
        onElegir={(clave) => cambiar({ duracionMeses: clave === OTRA ? null : Number(clave) })}
      />
      {otraDuracion ? (
        <SelectorFecha
          etiqueta="Fecha de fin"
          valor={valores.fechaFin}
          hoy={hoy}
          error={errores.fechaFin}
          onCambio={(fechaFin) => cambiar({ fechaFin, duracionMeses: null })}
        />
      ) : errores.fechaFin ? (
        <MensajeError mensaje={errores.fechaFin} />
      ) : null}

      <Text style={estilosPaso.etiqueta}>Día de pago de cada mes</Text>
      <Fichas
        grupo="Día de pago"
        opciones={DIAS.map((dia) => ({
          clave: String(dia),
          etiqueta: String(dia),
          accesible: `Día ${dia}`,
        }))}
        elegida={valores.diaPago}
        onElegir={(diaPago) => cambiar({ diaPago })}
      />
      <CampoTexto
        etiqueta="Día de pago (1 a 31)"
        valor={valores.diaPago}
        onCambio={(diaPago) => cambiar({ diaPago })}
        error={errores.diaPago}
        keyboardType="number-pad"
        maxLength={2}
        returnKeyType="done"
        ayuda="Si el mes no tiene ese día, vence el último día del mes."
      />

      <View style={estilos.resumen}>
        <View style={estilos.fechas}>
          <View style={estilos.fecha}>
            <Ceja sobreTinta>Empieza</Ceja>
            <Cifra testID="fecha-inicio" tamano={15} color={v5.colores.crema}>
              {fechaLarga(valores.fechaInicio)}
            </Cifra>
          </View>
          <View style={estilos.fecha}>
            <Ceja sobreTinta>Termina</Ceja>
            <Cifra testID="fecha-fin" tamano={15} color={v5.colores.crema}>
              {fechaLarga(valores.fechaFin)}
            </Cifra>
          </View>
        </View>
        <Text style={[estilosPaso.detalle, estilos.regla]}>{primerCobro}</Text>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  resumen: { gap: 10, padding: 16, borderRadius: 18, backgroundColor: v5.colores.tinta },
  fechas: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  fecha: { flexGrow: 1, gap: 2 },
  regla: { color: v5.colores.tintaSuave, lineHeight: 20 },
});
