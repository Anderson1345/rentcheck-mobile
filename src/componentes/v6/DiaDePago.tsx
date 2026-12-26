import { useState } from 'react';

import { DIAS_DE_PAGO } from '../../existente/reglas';
import { Aviso } from '../Aviso';
import { CampoTexto } from '../CampoTexto';
import { Opciones } from './Opciones';
import { Grupo } from './Pantalla';
import { Seccion } from './Textos';

const OTRO = 'OTRO';

/** Qué día del mes se paga: los de siempre o cualquier otro. */
export function DiaDePago({
  titulo,
  valor,
  onCambio,
  error,
}: {
  titulo: string;
  valor: string;
  onCambio: (dia: string) => void;
  error?: string;
}) {
  const conocido = (DIAS_DE_PAGO as readonly string[]).includes(valor);
  const [otroDia, setOtroDia] = useState(valor !== '' && !conocido);
  return (
    <Grupo>
      <Seccion>{titulo}</Seccion>
      <Opciones
        testID="dia"
        accessibilityLabel={titulo.replace(/[¿?]/g, '')}
        columnas={4}
        opciones={[
          ...DIAS_DE_PAGO.map((d) => ({ clave: d as string, etiqueta: d })),
          { clave: OTRO, etiqueta: 'Otro' },
        ]}
        elegida={otroDia ? OTRO : valor || null}
        onElegir={(dia) => {
          setOtroDia(dia === OTRO);
          onCambio(dia === OTRO ? '' : dia);
        }}
      />
      {otroDia ? (
        <CampoTexto
          etiqueta="Qué día del mes"
          valor={valor}
          onCambio={onCambio}
          error={error}
          keyboardType="number-pad"
          maxLength={2}
        />
      ) : error ? (
        <Aviso mensaje={error} />
      ) : null}
    </Grupo>
  );
}
