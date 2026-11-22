import { useLocalSearchParams } from 'expo-router';

import { listarDocumentos } from '@/api/contratos';
import { SeccionDocumentos } from '@/componentes/contratos/LecturaContrato';
import { BotonRegenerar } from '@/componentes/contratos/TerminacionYCorreccion';
import { PantallaPila } from '@/componentes/PantallaPila';
import { PazYSalvoArrendador } from '@/componentes/recibos/PazYSalvo';
import { useContrato, useDocumentos } from '@/consultas/contratos';

/**
 * Documentos del contrato (R2-B): la sección que antes vivía en el detalle, sin cambios. Cada versión se
 * ve y se comparte con una URL firmada fresca; "¿Falta un documento? Generar" genera solo lo que falta.
 * Debajo, el paz y salvo del contrato (N1-A): lista, descargar, verificar y emitir.
 */
export default function DocumentosContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const documentos = useDocumentos(id);
  const contrato = useContrato(id);
  return (
    <PantallaPila>
      <SeccionDocumentos
        contratoId={id}
        consulta={documentos}
        pedirLista={listarDocumentos}
        pie={
          <BotonRegenerar contratoId={id} titulo="¿Falta un documento? Generar" conConfirmacion />
        }
      />
      <PazYSalvoArrendador contratoId={id} estadoContrato={contrato.data?.estado} />
    </PantallaPila>
  );
}
