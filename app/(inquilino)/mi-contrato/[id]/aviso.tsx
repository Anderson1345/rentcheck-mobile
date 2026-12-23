import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { type ContratoInquilinoDetalle, darAvisoInquilino } from '@/api/inquilino';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { AvisosContrato } from '@/componentes/contratos/LecturaContrato';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { DarAviso } from '@/componentes/v5/contratos/AccionesLegales';
import { LineaResultado, ResultadoAccion } from '@/componentes/v5/contratos/ResultadoAccion';
import { estilosInquilino } from '@/componentes/v5/inquilino/estilos';
import { PantallaV5, useVolver } from '@/componentes/v5/PantallaV5';
import { FUENTE_INQUILINO, useDetalleInquilino } from '@/consultas/inquilino';
import { accionesInquilino } from '@/contratos/acciones';
import { useAccionContrato } from '@/contratos/useAccionContrato';
import { useNombreDeUnidad } from '@/inquilino/ContratoSeleccionado';
import { formatearFechaLarga } from '@/utilidades/fechas';

const TITULO = 'Aviso de no renovación';

// Aviso de no renovación del inquilino (D-1; v5, la misma mesa de decisión del arrendador). La app no calcula
// plazos: si se pasó, responde el servidor.
export default function AvisoInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const volver = useVolver('/mi-panel');
  return (
    <CargaContrato
      id={id}
      titulo={TITULO}
      respaldo="/mi-panel"
      usar={useDetalleInquilino}
      noEncontrado={() => <ContratoNoEncontrado textoBoton="Volver" onPress={volver} />}
    >
      {(contrato) => <Contenido contrato={contrato} />}
    </CargaContrato>
  );
}

function Contenido({ contrato }: { contrato: ContratoInquilinoDetalle }) {
  const id = contrato.contratoId;
  const accion = useAccionContrato<unknown, unknown, ContratoInquilinoDetalle>(
    id,
    'darAviso',
    FUENTE_INQUILINO,
  );
  const unidad = useNombreDeUnidad(id);
  // Si se abrió para dar el aviso, se queda en el formulario hasta salir (tras enviar, puede_dar
  // pasa a false y el resultado no debe desaparecer).
  const [dando] = useState(() => accionesInquilino(contrato).darAviso);

  if (!dando) {
    return (
      <PantallaV5 titulo={TITULO} respaldo="/mi-panel">
        <AvisosContrato aviso={contrato.aviso_no_renovacion} terminacion={undefined} />
        {contrato.aviso_no_renovacion.estado !== 'DADO' ? (
          <Text style={estilosInquilino.parrafo}>
            Por ahora no puedes dar el aviso de no renovación de este contrato.
          </Text>
        ) : null}
      </PantallaV5>
    );
  }

  if (accion.fase === 'exito') {
    const dadoEn = accion.despues?.aviso_no_renovacion.dado_en;
    return (
      <ResultadoAccion sello titulo="Aviso de no renovación dado.">
        {dadoEn ? (
          <LineaResultado>{`Registrado el ${formatearFechaLarga(dadoEn)}.`}</LineaResultado>
        ) : null}
      </ResultadoAccion>
    );
  }

  return (
    <DarAviso
      contrato={contrato}
      unidad={unidad}
      persona={contrato.arrendador?.nombre}
      respaldo="/mi-panel"
      accion={accion}
      onEnviar={(motivo) => void accion.iniciar(() => darAvisoInquilino(id, motivo))}
    />
  );
}
