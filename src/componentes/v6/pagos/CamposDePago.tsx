// Lo que se pregunta de un pago que ya se hizo, lo anote quien lo anote: qué día y quién entregó o recibió la plata.
// Van respondidas con lo más común (hoy, la persona del contrato) y se pueden cambiar.
import { sumarDias } from '../../../contratos/fechasContrato';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { CampoTexto, PieCampo } from '../../CampoTexto';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { BarraOpciones } from '../Opciones';
import { RespuestaPuesta } from '../RespuestaPuesta';

export type Cuando = 'HOY' | 'AYER' | 'OTRO_DIA';
/** SI: la persona del contrato. */
export type Quien = 'SI' | 'OTRA';

export const fechaDeCuando = (cuando: Cuando, hoy: string, otroDia: string): string =>
  cuando === 'HOY' ? hoy : cuando === 'AYER' ? sumarDias(hoy, -1) : otroDia;

interface PropsCuando {
  /** «Te lo dio», «Lo pagaste». */
  pregunta: string;
  cuando: Cuando;
  onCuando: (cuando: Cuando) => void;
  otroDia: string;
  onOtroDia: (dia: string) => void;
  hoy: string;
  minimo: string;
  error?: string;
}

export function CampoCuando({
  pregunta,
  cuando,
  onCuando,
  otroDia,
  onOtroDia,
  hoy,
  minimo,
  error,
}: PropsCuando) {
  return (
    <RespuestaPuesta
      testID="respuesta-cuando"
      pregunta={pregunta}
      respuesta={
        cuando === 'HOY' ? 'Hoy' : cuando === 'AYER' ? 'Ayer' : formatearFechaLarga(otroDia)
      }
      conListo={cuando === 'OTRO_DIA'}
      abierta={error !== undefined}
    >
      {(cerrar) => (
        <>
          <BarraOpciones
            testID="cuando"
            rol="radio"
            accessibilityLabel={pregunta}
            opciones={[
              { clave: 'HOY', etiqueta: 'Hoy' },
              { clave: 'AYER', etiqueta: 'Ayer' },
              { clave: 'OTRO_DIA', etiqueta: 'Otro día' },
            ]}
            activa={cuando}
            onCambiar={(c) => {
              onCuando(c);
              if (c !== 'OTRO_DIA') cerrar();
            }}
          />
          {cuando === 'OTRO_DIA' ? (
            <SelectorFecha
              etiqueta="Qué día"
              valor={otroDia}
              hoy={hoy}
              minimo={minimo}
              maximo={hoy}
              error={error}
              onCambio={onOtroDia}
            />
          ) : (
            <PieCampo error={error} />
          )}
        </>
      )}
    </RespuestaPuesta>
  );
}

export function Persona({
  testID,
  pregunta,
  propia,
  elegida,
  onElegir,
  texto,
  onTexto,
  etiqueta,
  error,
}: {
  testID: string;
  pregunta: string;
  propia: string;
  elegida: Quien;
  onElegir: (quien: Quien) => void;
  texto: string;
  onTexto: (texto: string) => void;
  etiqueta: string;
  error?: string;
}) {
  return (
    <RespuestaPuesta
      testID={`respuesta-${testID}`}
      pregunta={pregunta}
      respuesta={elegida === 'SI' ? propia : texto.trim() || null}
      conListo={elegida === 'OTRA'}
      abierta={error !== undefined}
    >
      {(cerrar) => (
        <>
          <BarraOpciones
            testID={testID}
            rol="radio"
            accessibilityLabel={pregunta}
            opciones={[
              { clave: 'SI', etiqueta: propia },
              { clave: 'OTRA', etiqueta: 'Otra persona' },
            ]}
            activa={elegida}
            onCambiar={(q) => {
              onElegir(q);
              if (q === 'SI') cerrar();
            }}
          />
          {elegida === 'OTRA' ? (
            <CampoTexto
              etiqueta={etiqueta}
              valor={texto}
              onCambio={onTexto}
              error={error}
              keyboardType="default"
              autoCapitalize="words"
              maxLength={80}
            />
          ) : null}
        </>
      )}
    </RespuestaPuesta>
  );
}
