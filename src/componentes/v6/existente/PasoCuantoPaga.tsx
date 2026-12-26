import { useState } from 'react';
import { View } from 'react-native';

import type { AcuerdoContrato } from '../../../api/existente';
import { DIAS_DE_PAGO, mesesHastaHoy } from '../../../existente/reglas';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { CampoDinero } from '../../CampoDinero';
import { CampoTexto, EtiquetaCampo } from '../../CampoTexto';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { Enlace } from '../Acciones';
import { OpcionConCirculo, Opciones } from '../Opciones';
import { Grupo } from '../Pantalla';
import { RespuestaPuesta } from '../RespuestaPuesta';
import { Apoyo, Seccion } from '../Textos';
import type { PropsPaso } from './RegistrarArriendo';

const OTRO = 'OTRO';
const ACUERDOS: Record<AcuerdoContrato, { titulo: string; detalle: string }> = {
  DE_PALABRA: { titulo: 'De palabra', detalle: 'También vale. Lo anotamos así' },
  ESCRITO: { titulo: 'Escrito', detalle: 'Al terminar puedes subir la foto o el PDF' },
};

/** Paso 2: cuánto, qué día, desde cuándo y si hay algo escrito. */
export function PasoCuantoPaga({
  datos,
  errores,
  cambiar,
  hoy,
  vivienda,
}: PropsPaso & { vivienda: boolean }) {
  const conocido = (DIAS_DE_PAGO as readonly string[]).includes(datos.diaPago);
  const [otroDia, setOtroDia] = useState(datos.diaPago !== '' && !conocido);
  return (
    <>
      <View style={{ gap: 6 }}>
        <EtiquetaCampo>Arriendo mensual</EtiquetaCampo>
        <CampoDinero
          grande
          etiqueta="Arriendo mensual"
          valorCentavos={datos.canonCentavos}
          onCambio={(canonCentavos) => cambiar({ canonCentavos })}
          error={errores.canonCentavos}
        />
      </View>
      <Grupo>
        <Seccion>¿Qué día paga?</Seccion>
        <Opciones
          testID="dia"
          accessibilityLabel="Qué día paga"
          columnas={4}
          opciones={[
            ...DIAS_DE_PAGO.map((d) => ({ clave: d as string, etiqueta: d })),
            { clave: OTRO, etiqueta: 'Otro' },
          ]}
          elegida={otroDia ? OTRO : datos.diaPago || null}
          onElegir={(dia) => {
            setOtroDia(dia === OTRO);
            cambiar({ diaPago: dia === OTRO ? '' : dia });
          }}
        />
        {otroDia ? (
          <CampoTexto
            etiqueta="Qué día del mes"
            valor={datos.diaPago}
            onCambio={(diaPago) => cambiar({ diaPago })}
            error={errores.diaPago}
            keyboardType="number-pad"
            maxLength={2}
          />
        ) : errores.diaPago ? (
          <Aviso mensaje={errores.diaPago} />
        ) : null}
      </Grupo>
      <View>
        <RespuestaPuesta
          testID="puesta-inicio"
          pregunta="Vive ahí desde"
          respuesta={datos.inicio ? formatearFechaLarga(datos.inicio) : null}
          abierta={Boolean(errores.inicio)}
        >
          {(cerrar) => (
            <SelectorFecha
              etiqueta="Vive ahí desde"
              valor={datos.inicio}
              hoy={hoy}
              maximo={hoy}
              error={errores.inicio}
              onCambio={(inicio) => {
                cambiar({ inicio });
                cerrar();
              }}
            />
          )}
        </RespuestaPuesta>
        <RespuestaPuesta
          testID="puesta-fin"
          pregunta="Va hasta"
          respuesta={
            datos.fin ? formatearFechaLarga(datos.fin) : vivienda ? 'Sigue de año en año' : null
          }
          abierta={Boolean(errores.fin)}
        >
          {(cerrar) => (
            <>
              <SelectorFecha
                etiqueta="Va hasta"
                valor={datos.fin}
                hoy={hoy}
                minimo={hoy}
                error={errores.fin}
                onCambio={(fin) => {
                  cambiar({ fin });
                  cerrar();
                }}
              />
              {datos.fin ? (
                <Enlace alInicio titulo="Quitar esa fecha" onPress={() => cambiar({ fin: '' })} />
              ) : vivienda ? (
                <Apoyo>Si no lo sabes, déjalo así: va de año en año desde el día en que empezó.</Apoyo>
              ) : null}
            </>
          )}
        </RespuestaPuesta>
        {datos.inicio && mesesHastaHoy(datos.inicio, hoy) > 12 ? (
          <RespuestaPuesta
            testID="ultimo-aumento"
            pregunta="La última subida fue"
            respuesta={
              datos.ultimoAumento ? formatearFechaLarga(datos.ultimoAumento) : 'No la has anotado'
            }
            abierta={Boolean(errores.ultimoAumento)}
          >
            {(cerrar) => (
              <>
                <SelectorFecha
                  etiqueta="La última subida fue"
                  valor={datos.ultimoAumento}
                  hoy={hoy}
                  minimo={datos.inicio}
                  maximo={hoy}
                  error={errores.ultimoAumento}
                  onCambio={(ultimoAumento) => {
                    cambiar({ ultimoAumento });
                    cerrar();
                  }}
                />
                {datos.ultimoAumento ? (
                  <Enlace
                    alInicio
                    titulo="Quitar esa fecha"
                    onPress={() => cambiar({ ultimoAumento: '' })}
                  />
                ) : (
                  <Apoyo>
                    Si no le has subido, déjalo así. Sirve para saber cuándo se puede otra vez.
                  </Apoyo>
                )}
              </>
            )}
          </RespuestaPuesta>
        ) : null}
        <RespuestaPuesta
          testID="puesta-acuerdo"
          pregunta="El contrato es"
          respuesta={datos.acuerdo ? ACUERDOS[datos.acuerdo].titulo : null}
          abierta={Boolean(errores.acuerdo)}
        >
          {(cerrar) => (
            <>
              <View accessibilityRole="radiogroup" accessibilityLabel="El contrato es">
                {(Object.keys(ACUERDOS) as AcuerdoContrato[]).map((clave) => (
                  <OpcionConCirculo
                    key={clave}
                    testID={`acuerdo-${clave}`}
                    {...ACUERDOS[clave]}
                    elegida={datos.acuerdo === clave}
                    onElegir={() => {
                      cambiar({ acuerdo: clave });
                      cerrar();
                    }}
                  />
                ))}
              </View>
              {errores.acuerdo ? <Aviso mensaje={errores.acuerdo} /> : null}
            </>
          )}
        </RespuestaPuesta>
      </View>
    </>
  );
}
