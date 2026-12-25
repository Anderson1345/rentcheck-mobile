// Lo que se pregunta de un pago que ya se hizo, lo anote quien lo anote: qué día y quién entregó o recibió la plata.
import { sumarDias } from '../../../contratos/fechasContrato';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { BarraOpciones } from '../Opciones';
import { Grupo } from '../Pantalla';
import { Seccion } from '../Textos';

export type Cuando = 'HOY' | 'AYER' | 'OTRO_DIA';
/** SI: la persona del contrato. */
export type Quien = 'SI' | 'OTRA';

export const fechaDeCuando = (cuando: Cuando, hoy: string, otroDia: string): string =>
  cuando === 'HOY' ? hoy : cuando === 'AYER' ? sumarDias(hoy, -1) : otroDia;

interface PropsCuando {
  accessibilityLabel: string;
  cuando: Cuando;
  onCuando: (cuando: Cuando) => void;
  otroDia: string;
  onOtroDia: (dia: string) => void;
  hoy: string;
  minimo: string;
  error?: string;
}

export function CampoCuando({
  accessibilityLabel,
  cuando,
  onCuando,
  otroDia,
  onOtroDia,
  hoy,
  minimo,
  error,
}: PropsCuando) {
  return (
    <Grupo>
      <Seccion>¿Cuándo?</Seccion>
      <BarraOpciones
        testID="cuando"
        rol="radio"
        accessibilityLabel={accessibilityLabel}
        opciones={[
          { clave: 'HOY', etiqueta: 'Hoy' },
          { clave: 'AYER', etiqueta: 'Ayer' },
          { clave: 'OTRO_DIA', etiqueta: 'Otro día' },
        ]}
        activa={cuando}
        onCambiar={onCuando}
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
      ) : error ? (
        <Aviso mensaje={error} />
      ) : null}
    </Grupo>
  );
}

export function Persona({
  testID,
  pregunta,
  propia,
  otra = 'Otra persona',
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
  otra?: string;
  elegida: Quien;
  onElegir: (quien: Quien) => void;
  texto: string;
  onTexto: (texto: string) => void;
  etiqueta: string;
  error?: string;
}) {
  return (
    <Grupo>
      <Seccion>{pregunta}</Seccion>
      <BarraOpciones
        testID={testID}
        rol="radio"
        accessibilityLabel={pregunta}
        opciones={[
          { clave: 'SI', etiqueta: propia },
          { clave: 'OTRA', etiqueta: otra },
        ]}
        activa={elegida}
        onCambiar={onElegir}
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
    </Grupo>
  );
}
