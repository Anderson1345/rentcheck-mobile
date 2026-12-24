import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import {
  confirmarTerminacionInquilino,
  type ContratoInquilinoDetalle,
  solicitarTerminacionInquilino,
} from '@/api/inquilino';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { EnCursoInquilino } from '@/componentes/inquilino/AccionesInquilino';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import {
  ConfirmarTerminacion,
  SolicitarTerminacion,
  textoConfirmada,
} from '@/componentes/v6/contratos/AccionesLegales';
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

const TITULO = 'Terminar antes';

// Terminación anticipada por mutuo acuerdo (v6, pantallas 82 y 83; el mismo formulario del
// arrendador). Según el contrato:
// pedirla (es una SOLICITUD, la otra parte la confirma), confirmar la que pidió el arrendador, o solo ver
// cómo va y cancelar la propia. Confirmada es solo información: sin acta ni liquidación (B-53).
export default function TerminacionInquilino() {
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
  const volver = useVolver('/mi-panel');
  // Lo que se podía hacer al abrirla: tras enviar, el contrato cambia y el resultado (o el error del
  // servidor) no debe desaparecer.
  const [modo] = useState(() => {
    const a = accionesInquilino(contrato);
    return a.solicitarTerminacion ? 'solicitar' : a.confirmarTerminacion ? 'confirmar' : 'ver';
  });
  if (modo === 'solicitar') return <Solicitar contrato={contrato} />;
  if (modo === 'confirmar') return <Confirmar contrato={contrato} />;

  const t = contrato.terminacion_anticipada;
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
      <EnCursoInquilino contrato={contrato} conRevisar={false} />
      {t.estado === 'NINGUNA' ? (
        <Cuerpo>
          {contrato.estado === 'ACTIVO'
            ? 'Por ahora no hay una solicitud de terminación.'
            : 'La terminación anticipada solo se puede solicitar con el contrato activo.'}
        </Cuerpo>
      ) : null}
    </Pantalla>
  );
}

function Solicitar({ contrato }: { contrato: ContratoInquilinoDetalle }) {
  const id = contrato.contratoId;
  const accion = useAccionContrato(id, 'solicitarTerminacion', FUENTE_INQUILINO);
  const unidad = useNombreDeUnidad(id);
  const arrendador = contrato.arrendador?.nombre;
  if (accion.fase === 'exito') {
    return (
      <ResultadoAccion
        dibujo="sobre"
        titulo="Tu solicitud ya quedó"
        acciones={<Salidas contratoId={id} />}
      >
        <LineaResultado>
          {`${arrendador ?? 'Tu arrendador'} debe aceptarla. Hasta entonces el contrato sigue igual. Te avisamos cuando responda.`}
        </LineaResultado>
      </ResultadoAccion>
    );
  }
  return (
    <SolicitarTerminacion
      contrato={contrato}
      unidad={unidad}
      persona={arrendador}
      respaldo="/mi-panel"
      accion={accion}
      onEnviar={(motivo, fecha) =>
        void accion.iniciar(() => solicitarTerminacionInquilino(id, motivo, fecha))
      }
    />
  );
}

function Confirmar({ contrato }: { contrato: ContratoInquilinoDetalle }) {
  const id = contrato.contratoId;
  const accion = useAccionContrato<unknown, unknown, ContratoInquilinoDetalle>(
    id,
    'confirmarTerminacion',
    FUENTE_INQUILINO,
  );
  const unidad = useNombreDeUnidad(id);
  if (accion.fase === 'exito') {
    return (
      <ResultadoAccion
        dibujo="caja"
        titulo="Aceptaste la solicitud"
        acciones={<Salidas contratoId={id} />}
      >
        <LineaResultado>{textoConfirmada(accion.despues, contrato)}</LineaResultado>
      </ResultadoAccion>
    );
  }
  return (
    <ConfirmarTerminacion
      contrato={contrato}
      unidad={unidad}
      persona={contrato.arrendador?.nombre}
      respaldo="/mi-panel"
      terminacion={contrato.terminacion_anticipada}
      accion={accion}
      onConfirmar={() => void accion.iniciar(() => confirmarTerminacionInquilino(id))}
    />
  );
}
