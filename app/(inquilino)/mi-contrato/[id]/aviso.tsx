import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { type ContratoInquilinoDetalle, darAvisoInquilino } from '@/api/inquilino';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { EnCursoInquilino } from '@/componentes/inquilino/AccionesInquilino';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { DarAviso } from '@/componentes/v6/contratos/AccionesLegales';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Salidas } from '@/componentes/v6/inquilino/Salidas';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo } from '@/componentes/v6/Textos';
import { FUENTE_INQUILINO, useDetalleInquilino } from '@/consultas/inquilino';
import { accionesInquilino } from '@/contratos/acciones';
import { useAccionContrato } from '@/contratos/useAccionContrato';
import { useNombreDeUnidad } from '@/inquilino/ContratoSeleccionado';
import { formatearFechaLarga } from '@/utilidades/fechas';

const TITULO = 'Avisar que no renuevas';

// Aviso de no renovación del inquilino (D-1; v6, pantallas 81 y 83; el mismo formulario del arrendador). La app no calcula
// plazos: si se pasó, responde el servidor.
export default function AvisoInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato
      id={id}
      titulo={TITULO}
      respaldo="/mi-panel"
      usar={useDetalleInquilino}
      noEncontrado={() => <ContratoNoEncontrado />}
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
  const volver = useVolver('/mi-panel');
  // Si se abrió para dar el aviso, se queda en el formulario hasta salir (tras enviar, puede_dar
  // pasa a false y el resultado no debe desaparecer).
  const [dando] = useState(() => accionesInquilino(contrato).darAviso);

  if (!dando) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        <EnCursoInquilino contrato={contrato} />
        {contrato.aviso_no_renovacion.estado !== 'DADO' ? (
          <Cuerpo>Por ahora no puedes dar el aviso de no renovación de este contrato.</Cuerpo>
        ) : null}
      </Pantalla>
    );
  }

  if (accion.fase === 'exito') {
    const dadoEn = accion.despues?.aviso_no_renovacion.dado_en;
    return (
      <ResultadoAccion
        dibujo="sobre"
        titulo="Ya diste el aviso"
        acciones={<Salidas contratoId={id} />}
      >
        {dadoEn ? (
          <LineaResultado>{`Quedó con fecha del ${formatearFechaLarga(dadoEn)}.`}</LineaResultado>
        ) : null}
        <LineaResultado>
          {`Tu contrato sigue igual hasta el ${formatearFechaLarga(contrato.fecha_fin)}.`}
        </LineaResultado>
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
