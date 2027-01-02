import { useRouter } from 'expo-router';

import { ACCIONES_INQUILINO, type AccionInquilino, queSePueden } from '@/busqueda/acciones';
import { QueHacer } from '@/componentes/v6/buscar/QueHacer';
import { usePortalActivo } from '@/consultas/capacidades';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';

/**
 * «¿Qué quieres hacer?» de quien vive ahí: seis cosas directas y el buscador. No es /que-hacer porque dos grupos de rutas
 * no pueden compartir URL. Habla del contrato que se está viendo.
 */
export default function QueHacerInquilino() {
  const router = useRouter();
  const { contrato } = useContratoSeleccionado();
  const portal = usePortalActivo();
  const abrir = ({ ruta }: AccionInquilino) => {
    if (typeof ruta !== 'function') router.push(ruta);
    else if (contrato) router.push(ruta(contrato.id));
    else router.push('/mis-contratos');
  };
  return (
    <QueHacer
      rol="inquilino"
      acciones={queSePueden(ACCIONES_INQUILINO, portal).map((a) => ({
        clave: a.clave,
        titulo: a.nombre,
        palabras: a.palabras,
        dibujo: a.dibujo,
        onPress: () => abrir(a),
      }))}
      puertas={ACCIONES_INQUILINO.filter((a) => a.puerta).map((a) => ({
        clave: a.clave,
        titulo: a.nombre,
        dibujo: a.dibujo,
        onPress: () => abrir(a),
      }))}
    />
  );
}
