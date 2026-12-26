import type { Inmueble, UnidadInmueble } from '../../../api/inmuebles';
import { claveFotoUnidad } from '../../../consultas/inmuebles';
import type { OcupacionUnidad } from '../../../contratos/ocupacion';
import { mesYAnio } from '../../../contratos/presentacion';
import { claveCachePortada } from '../../../inmuebles/claveImagen';
import { compararFechas } from '../../../utilidades/fechas';
import { EstadoVacio } from '../EstadoVacio';
import { Fila } from '../Listas';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad } from '../lugares';
import { Grupo } from '../Pantalla';
import { PorTandas } from '../PorTandas';
import { Seccion } from '../Textos';

interface Props {
  unidadId: string | null;
  /** El inmueble con el que se entró va primero. */
  inmuebleId: string | null;
  inmuebles: Inmueble[];
  ocupacion: Record<string, OcupacionUnidad>;
  /** Vuelve a pedir la foto de una unidad (su dirección se vence). */
  renovar: (unidadId: string) => Promise<string | null>;
  onElegirUnidad: (inmueble: Inmueble, unidad: UnidadInmueble) => void;
  onIrAInmuebles: () => void;
  /** Abre el asistente con un ejemplo para editar; sin esto, no se ofrece. */
  onEscribirEnUnaFrase?: () => void;
}

/** «Hasta septiembre de 2027» o, si aún no ha empezado, «Contrato desde noviembre de 2026». */
function cuandoEstaOcupada({ contratos }: OcupacionUnidad): string {
  const activos = contratos.filter((x) => x.estado === 'ACTIVO');
  if (activos.length > 0) {
    return `Hasta ${mesYAnio(activos.map((x) => x.fin).reduce((a, b) => (compararFechas(a, b) >= 0 ? a : b)))}`;
  }
  return `Contrato desde ${mesYAnio(contratos.map((x) => x.inicio).reduce((a, b) => (compararFechas(a, b) <= 0 ? a : b)))}`;
}

/** Paso 1: las unidades libres y, aparte, las que ya tienen contrato. Tocar una la escoge y sigue. */
export function PasoQue({
  unidadId,
  inmuebleId,
  inmuebles,
  ocupacion,
  renovar,
  onElegirUnidad,
  onIrAInmuebles,
  onEscribirEnUnaFrase,
}: Props) {
  const ordenados = [
    ...inmuebles.filter((i) => i.id === inmuebleId),
    ...inmuebles.filter((i) => i.id !== inmuebleId),
  ];
  const unidades = ordenados.flatMap((inmueble) =>
    inmueble.unidades.map((unidad, orden) => ({ inmueble, unidad, orden })),
  );
  if (unidades.length === 0) {
    return (
      <EstadoVacio
        dibujo="llave"
        titulo="Aún no tienes unidades para arrendar"
        detalle="Primero agrega un inmueble con una unidad. Después vuelve aquí para hacer el contrato."
        accion={{ titulo: 'Ir a Inmuebles', onPress: onIrAInmuebles }}
      />
    );
  }

  const grupos = [
    { titulo: 'Está libre', filas: unidades.filter((f) => !ocupacion[f.unidad.id]) },
    {
      titulo: 'Ya tienen contrato, el nuevo empieza después',
      filas: unidades.filter((f) => ocupacion[f.unidad.id]),
    },
  ].filter((g) => g.filas.length > 0);

  return (
    <>
      {grupos.map((grupo) => (
        <Grupo key={grupo.titulo}>
          <Seccion>{grupo.titulo}</Seccion>
          <PorTandas filas={grupo.filas}>
            {(aLaVista) =>
              aLaVista.map(({ inmueble, unidad, orden }) => {
                const info = ocupacion[unidad.id];
                const foto = unidad.foto_principal_url;
                // La dirección se dice de la ocupada solo si otra se llama igual.
                const repetida = unidades.filter((f) => f.unidad.nombre === unidad.nombre).length > 1;
                return (
                  <Fila
                    key={unidad.id}
                    testID="unidad-asistente"
                    titulo={unidad.nombre}
                    detalle={
                      info
                        ? [repetida ? inmueble.direccion : null, cuandoEstaOcupada(info)]
                            .filter(Boolean)
                            .join('. ')
                        : inmueble.direccion
                    }
                    elegida={unidad.id === unidadId ? true : undefined}
                    onPress={() => onElegirUnidad(inmueble, unidad)}
                    imagen={
                      <Lugar
                        uri={foto}
                        dibujo={dibujoDeUnidad(unidad.tipo, orden)}
                        claveCache={foto ? claveCachePortada(claveFotoUnidad(unidad.id), foto) : undefined}
                        renovar={() => renovar(unidad.id)}
                      />
                    }
                  />
                );
              })
            }
          </PorTandas>
        </Grupo>
      ))}
      {onEscribirEnUnaFrase ? (
        <Fila
          dibujo="chat"
          titulo="Escribirlo en una frase"
          detalle="El asistente lo llena por ti"
          onPress={onEscribirEnUnaFrase}
        />
      ) : null}
    </>
  );
}
