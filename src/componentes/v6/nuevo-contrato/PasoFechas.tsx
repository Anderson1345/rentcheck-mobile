import { useState } from 'react';
import { View } from 'react-native';

import type { BorradorContrato, ErroresPaso } from '../../../contratos/esquemas';
import { v6 } from '../../../tema';
import { compararFechas, formatearFechaLarga } from '../../../utilidades/fechas';
import { CampoTexto } from '../../CampoTexto';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { Opciones } from '../Opciones';
import { Grupo } from '../Pantalla';
import { RespuestaPuesta } from '../RespuestaPuesta';
import { Apoyo, Cuerpo } from '../Textos';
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
const DIAS = ['1', '5', '10', '15', '20', '25', '30'];
const OTRA = 'otra';

/** «5 de octubre»: el año va en el papel de arriba. */
const sinAnio = (fecha: string) => formatearFechaLarga(fecha).replace(/ de \d{4}$/, '');

function Falta({ children }: { children?: string }) {
  return children ? (
    <Cuerpo accessibilityLiveRegion="polite" color={v6.colores.rojo}>
      {children}
    </Cuerpo>
  ) : null;
}

/** Paso 4: cuándo empieza, cuánto dura y qué día paga. Las dos fechas completas se leen en el papel. */
export function PasoFechas({ valores, errores, hoy, sugerida, primerCobro, cambiar }: Props) {
  const inicios = opcionesInicio(hoy, sugerida);
  const [otraElegida, setOtraElegida] = useState(false);
  const [otroDia, setOtroDia] = useState(false);
  const otra = otraElegida || !inicios.some((o) => o.fecha === valores.fechaInicio);
  const futuro = valores.fechaInicio !== '' && compararFechas(valores.fechaInicio, hoy) > 0;
  const otraDuracion = valores.duracionMeses === null;
  const escribeDia = otroDia || (valores.diaPago !== '' && !DIAS.includes(valores.diaPago));

  return (
    <>
      <View>
        <RespuestaPuesta
          testID="puesta-empieza"
          pregunta="Empieza"
          respuesta={valores.fechaInicio ? formatearFechaLarga(valores.fechaInicio) : null}
          abierta={Boolean(errores.fechaInicio)}
        >
          {(cerrar) => (
            <>
              <Opciones
                testID="empieza"
                accessibilityLabel="Empieza"
                columnas={3}
                opciones={[
                  ...inicios.map((o) => {
                    const dia = sinAnio(o.fecha);
                    return {
                      clave: o.fecha,
                      etiqueta: o.titulo,
                      detalle: dia === o.titulo ? undefined : dia,
                      etiquetaAccesible: `Empieza: ${o.titulo}, ${formatearFechaLarga(o.fecha)}`,
                    };
                  }),
                  { clave: OTRA, etiqueta: 'Otra fecha', etiquetaAccesible: 'Empieza: otra fecha' },
                ]}
                elegida={otra ? OTRA : valores.fechaInicio}
                onElegir={(clave) => {
                  setOtraElegida(clave === OTRA);
                  if (clave === OTRA) return;
                  cambiar({ fechaInicio: clave });
                  cerrar();
                }}
              />
              {otra ? (
                <SelectorFecha
                  etiqueta="Fecha de inicio"
                  valor={valores.fechaInicio}
                  hoy={hoy}
                  error={errores.fechaInicio}
                  onCambio={(fechaInicio) => {
                    cambiar({ fechaInicio });
                    cerrar();
                  }}
                />
              ) : (
                <Falta>{errores.fechaInicio}</Falta>
              )}
            </>
          )}
        </RespuestaPuesta>
        <RespuestaPuesta
          testID="puesta-dura"
          pregunta="Dura"
          respuesta={
            valores.duracionMeses !== null
              ? `${valores.duracionMeses} meses`
              : valores.fechaFin
                ? `Hasta el ${formatearFechaLarga(valores.fechaFin)}`
                : null
          }
          abierta={Boolean(errores.fechaFin)}
        >
          {(cerrar) => (
            <>
              <Opciones
                testID="dura"
                accessibilityLabel="Duración"
                columnas={3}
                opciones={[
                  ...DURACIONES.map((meses) => ({ clave: String(meses), etiqueta: `${meses} meses` })),
                  { clave: OTRA, etiqueta: 'Otra fecha', etiquetaAccesible: 'Dura: otra fecha' },
                ]}
                elegida={otraDuracion ? OTRA : String(valores.duracionMeses)}
                onElegir={(clave) => {
                  cambiar({ duracionMeses: clave === OTRA ? null : Number(clave) });
                  if (clave !== OTRA) cerrar();
                }}
              />
              {otraDuracion ? (
                <SelectorFecha
                  etiqueta="Fecha de fin"
                  valor={valores.fechaFin}
                  hoy={hoy}
                  error={errores.fechaFin}
                  onCambio={(fechaFin) => {
                    cambiar({ fechaFin, duracionMeses: null });
                    cerrar();
                  }}
                />
              ) : (
                <Falta>{errores.fechaFin}</Falta>
              )}
            </>
          )}
        </RespuestaPuesta>
        <RespuestaPuesta
          testID="puesta-dia"
          pregunta="Paga cada mes"
          respuesta={valores.diaPago ? `El día ${valores.diaPago}` : null}
          abierta={Boolean(errores.diaPago)}
          conListo={escribeDia}
        >
          {(cerrar) => (
            <>
              <Opciones
                testID="dia-pago"
                accessibilityLabel="Día de pago"
                columnas={4}
                opciones={[
                  ...DIAS.map((dia) => ({ clave: dia, etiqueta: dia, etiquetaAccesible: `Día ${dia}` })),
                  { clave: OTRA, etiqueta: 'Otro', etiquetaAccesible: 'Otro día' },
                ]}
                elegida={escribeDia ? OTRA : valores.diaPago || null}
                onElegir={(clave) => {
                  setOtroDia(clave === OTRA);
                  if (clave === OTRA) return;
                  cambiar({ diaPago: clave });
                  cerrar();
                }}
              />
              {escribeDia ? (
                <CampoTexto
                  etiqueta="Día de pago (1 a 31)"
                  valor={valores.diaPago}
                  onCambio={(diaPago) => cambiar({ diaPago })}
                  error={errores.diaPago}
                  keyboardType="number-pad"
                  maxLength={2}
                  returnKeyType="done"
                />
              ) : (
                <Falta>{errores.diaPago}</Falta>
              )}
              <Apoyo>Si el mes no tiene ese día, vence el último.</Apoyo>
            </>
          )}
        </RespuestaPuesta>
      </View>
      <Grupo>
        {sugerida ? (
          <Apoyo>
            {`Esta unidad ya tiene un contrato. La fecha de inicio sugerida es el ${formatearFechaLarga(sugerida)}.`}
          </Apoyo>
        ) : null}
        {futuro ? (
          <Apoyo>
            {`El contrato quedará por empezar hasta el ${formatearFechaLarga(valores.fechaInicio)}.`}
          </Apoyo>
        ) : null}
        <Cuerpo>{primerCobro}</Cuerpo>
      </Grupo>
    </>
  );
}
