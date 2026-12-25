import { useState } from 'react';
import { View } from 'react-native';

import type { AcuerdoContrato } from '../../../api/existente';
import { DIAS_DE_PAGO, mesesHastaHoy } from '../../../existente/reglas';
import { Aviso } from '../../Aviso';
import { CampoDinero } from '../../CampoDinero';
import { CampoTexto } from '../../CampoTexto';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { Enlace } from '../Acciones';
import { OpcionConCirculo, Opciones } from '../Opciones';
import { Grupo } from '../Pantalla';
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
      <CampoDinero
        etiqueta="Arriendo mensual"
        valorCentavos={datos.canonCentavos}
        onCambio={(canonCentavos) => cambiar({ canonCentavos })}
        error={errores.canonCentavos}
      />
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
      <Grupo>
        <SelectorFecha
          etiqueta="¿Desde cuándo está ahí?"
          valor={datos.inicio}
          hoy={hoy}
          maximo={hoy}
          error={errores.inicio}
          onCambio={(inicio) => cambiar({ inicio })}
        />
        <SelectorFecha
          etiqueta={vivienda ? '¿Hasta cuándo va? (opcional)' : '¿Hasta cuándo va?'}
          valor={datos.fin}
          hoy={hoy}
          minimo={hoy}
          error={errores.fin}
          onCambio={(fin) => cambiar({ fin })}
        />
        {datos.fin ? (
          <Enlace alInicio titulo="Quitar esa fecha" onPress={() => cambiar({ fin: '' })} />
        ) : vivienda ? (
          <Apoyo>Si no lo sabes, déjalo así: va de año en año desde el día en que empezó.</Apoyo>
        ) : null}
      </Grupo>
      {datos.inicio && mesesHastaHoy(datos.inicio, hoy) > 12 ? (
        <Grupo testID="ultimo-aumento">
          <SelectorFecha
            etiqueta="¿Cuándo le subiste por última vez? (opcional)"
            valor={datos.ultimoAumento}
            hoy={hoy}
            minimo={datos.inicio}
            maximo={hoy}
            error={errores.ultimoAumento}
            onCambio={(ultimoAumento) => cambiar({ ultimoAumento })}
          />
          {datos.ultimoAumento ? (
            <Enlace
              alInicio
              titulo="Quitar esa fecha"
              onPress={() => cambiar({ ultimoAumento: '' })}
            />
          ) : (
            <Apoyo>Si no le has subido, déjalo así. Sirve para saber cuándo se puede otra vez.</Apoyo>
          )}
        </Grupo>
      ) : null}
      <Grupo>
        <Seccion>¿Tienen contrato?</Seccion>
        <View accessibilityRole="radiogroup" accessibilityLabel="Tienen contrato">
          {(Object.keys(ACUERDOS) as AcuerdoContrato[]).map((clave) => (
            <OpcionConCirculo
              key={clave}
              testID={`acuerdo-${clave}`}
              {...ACUERDOS[clave]}
              elegida={datos.acuerdo === clave}
              onElegir={() => cambiar({ acuerdo: clave })}
            />
          ))}
        </View>
        {errores.acuerdo ? <Aviso mensaje={errores.acuerdo} /> : null}
      </Grupo>
    </>
  );
}
