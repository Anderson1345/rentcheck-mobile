import { useRouter } from 'expo-router';

import { useVolver } from '@/componentes/navegacion/useVolver';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import type { NombreDibujo } from '@/componentes/v6/dibujos';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { usePanelArrendador } from '@/consultas/panel';
import type { ClaveTarea } from '@/inicio/cola';
import { useCola } from '@/inicio/useCola';
import { useDelPortal } from '@/inicio/useDelPortal';

const DIBUJO: Record<ClaveTarea, NombreDibujo> = {
  comprobantes: 'recibo',
  desacuerdos: 'balanza',
  reclamos: 'chat',
  partes: 'monedas',
  servicios: 'factura',
  cuotas: 'calendario_x',
  acuerdos: 'calendario',
  cobros: 'monedas',
  visitas: 'llave',
  preguntas: 'mensajes',
  sigueLibre: 'letrero',
  enRevision: 'lupa',
  cobrar: 'calendario_x',
  solicitudes: 'herramientas',
  terminaciones: 'caja',
  incrementos: 'subir',
  decidir: 'calendario',
  porVencer: 'calendario',
};

/** Todo lo que hoy espera una respuesta, en el mismo orden del Inicio. */
export default function Pendientes() {
  const router = useRouter();
  const volver = useVolver('/panel');
  const consulta = usePanelArrendador();
  useRefrescarAlEnfocar(consulta);
  const cola = useCola(consulta.data, useDelPortal((consulta.data?.ocupacion.unidades ?? 0) > 0));
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="Lo que te toca" onVolver={volver} />}>
      <AvisoSinConexion hayDatos={consulta.data !== undefined} />
      {consulta.data === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="lo que te toca" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : cola.length === 0 ? (
        <EstadoVacio dibujo="medalla" titulo="No tienes nada pendiente" />
      ) : (
        <Grupo>
          {cola.map((t) => (
            <Fila
              key={t.id ? `${t.clave}-${t.id}` : t.clave}
              testID={`tarea-${t.clave}${t.id ? `-${t.id}` : ''}`}
              dibujo={DIBUJO[t.clave]}
              titulo={t.titulo}
              detalle={t.urgentes ?? t.detalle ?? undefined}
              tono={t.urgentes ? 'rojo' : 'apoyo'}
              onPress={() => router.push(t.destino)}
            />
          ))}
        </Grupo>
      )}
    </Pantalla>
  );
}
