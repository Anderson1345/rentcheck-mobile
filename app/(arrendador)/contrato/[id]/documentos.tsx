import { useLocalSearchParams } from 'expo-router';

import { listarDocumentos } from '@/api/contratos';
import { SeccionDocumentos } from '@/componentes/contratos/LecturaContrato';
import { BotonRegenerar } from '@/componentes/contratos/TerminacionYCorreccion';
import { PazYSalvoArrendador } from '@/componentes/recibos/PazYSalvo';
import { PantallaV5 } from '@/componentes/v5/PantallaV5';
import { useContrato, useDocumentos } from '@/consultas/contratos';

/**
 * Documentos del contrato (v5): el contrato vigente como papel y los demás en filas. Cada versión se ve y
 * se comparte con una URL firmada fresca; "¿Falta un documento? Generar" genera solo lo que falta. Debajo,
 * el paz y salvo del contrato (N1-A): lista, descargar, verificar y emitir.
 */
export default function DocumentosContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const documentos = useDocumentos(id);
  const contrato = useContrato(id).data;
  return (
    <PantallaV5
      ceja={contrato ? `${contrato.unidad.nombre} · ${contrato.inquilino.nombre}` : undefined}
      titulo="Documentos"
      respaldo="/contratos-arrendador"
    >
      <SeccionDocumentos
        contratoId={id}
        consulta={documentos}
        pedirLista={listarDocumentos}
        pie={
          <BotonRegenerar contratoId={id} titulo="¿Falta un documento? Generar" conConfirmacion />
        }
      />
      <PazYSalvoArrendador contratoId={id} estadoContrato={contrato?.estado} />
    </PantallaV5>
  );
}
