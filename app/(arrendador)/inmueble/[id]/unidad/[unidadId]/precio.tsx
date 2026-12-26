import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Text } from 'react-native';

import { mensajeDeError, mensajeDeErrorInmueble } from '@/api/errores';
import type { Inmueble, UnidadInmueble } from '@/api/inmuebles';
import type { PrecioSugerido } from '@/api/precioSugerido';
import { ConInmueble } from '@/componentes/inmuebles/ConInmueble';
import { HojaInferior } from '@/componentes/v6/HojaInferior';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraCifra, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { rutaUnidad } from '@/componentes/v6/inmuebles/puertas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { DatosParaPrecio } from '@/componentes/v6/precio/DatosParaPrecio';
import { ResultadoPrecio } from '@/componentes/v6/precio/ResultadoPrecio';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { useContratos } from '@/consultas/contratos';
import { useActualizarUnidad } from '@/consultas/inmuebles';
import { usePrecioSugerido } from '@/consultas/precioSugerido';
import { esCerrado } from '@/contratos/lectura';
import { armarSolicitud, type ComparableEscrito, type ErroresComparable } from '@/precio/formulario';
import { tipografiaV6, v6 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';

const TITULO = 'Sugerir precio';

/** Sugerir precio (v6, pantalla 27). Solo para una unidad libre; la respuesta no se guarda. */
export default function SugerirPrecio() {
  const { id, unidadId } = useLocalSearchParams<{ id: string; unidadId: string }>();
  const volver = useVolver({
    pathname: '/inmueble/[id]/unidad/[unidadId]',
    params: { id, unidadId },
  });
  const ocupada = useContratos().data?.some((c) => c.unidad_id === unidadId && !esCerrado(c));

  if (ocupada) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        <EstadoVacio
          dibujo="contrato"
          titulo="Esta unidad ya tiene contrato"
          detalle="El precio se sugiere cuando está libre."
        />
      </Pantalla>
    );
  }
  return (
    <ConInmueble
      id={id}
      titulo={TITULO}
      faltaAlgo={(inmueble) => !inmueble.unidades.some((u) => u.id === unidadId)}
      mensajeNoEncontrado="Esta unidad no existe o no tienes acceso a ella."
    >
      {(inmueble) => (
        <Precio
          key={unidadId}
          inmueble={inmueble}
          unidad={inmueble.unidades.find((u) => u.id === unidadId)!}
          volver={volver}
        />
      )}
    </ConInmueble>
  );
}

function Precio({
  inmueble,
  unidad,
  volver,
}: {
  inmueble: Inmueble;
  unidad: UnidadInmueble;
  volver: () => void;
}) {
  const router = useRouter();
  const pedir = usePrecioSugerido(unidad.id);
  const [descripcion, setDescripcion] = useState('');
  const [comparables, setComparables] = useState<readonly ComparableEscrito[]>([]);
  const [errores, setErrores] = useState<Record<number, ErroresComparable>>({});
  // El resultado con lo que se mandó: si después se cambia algo, la gráfica no mezcla.
  const [respuesta, setRespuesta] = useState<{
    precio: PrecioSugerido;
    parecidos: number[];
    conDescripcion: boolean;
  } | null>(null);
  const clave = useRef(0);
  const enviando = useRef(false);

  const agregar = () => {
    clave.current += 1;
    const nueva = { clave: clave.current, canonCentavos: null, area: '' };
    setComparables((antes) => [...antes, nueva]);
  };

  async function calcular() {
    if (enviando.current) return;
    const armada = armarSolicitud(descripcion, comparables);
    if ('errores' in armada) {
      setErrores(armada.errores);
      return;
    }
    setErrores({});
    enviando.current = true;
    try {
      const precio = await pedir.mutateAsync(armada.solicitud);
      setRespuesta({
        precio,
        parecidos: (armada.solicitud.comparables ?? []).map((c) => c.canon_centavos),
        conDescripcion: armada.solicitud.descripcion !== undefined,
      });
    } catch {
      // El mensaje sale de `pedir.error`, sobre el botón; lo escrito se conserva.
    } finally {
      enviando.current = false;
    }
  }

  if (respuesta) {
    const { precio } = respuesta;
    const sugerido = precio.sugerido_centavos;
    const cambiarDatos = () => setRespuesta(null);
    const detalle = (
      <ResultadoPrecio
        precio={precio}
        parecidosCentavos={respuesta.parecidos}
        conDescripcion={respuesta.conDescripcion}
        onEditarInmueble={() =>
          router.push({ pathname: '/inmueble/[id]/editar', params: { id: inmueble.id } })
        }
        onEditarUnidad={() =>
          router.push({
            pathname: '/inmueble/[id]/unidad/[unidadId]/editar',
            params: { id: inmueble.id, unidadId: unidad.id },
          })
        }
      />
    );
    if (sugerido === null) {
      return (
        <Pantalla
          testID="precio-sin-cifra"
          cabecera={
            <CabeceraTitulo
              titulo="Todavía no podemos sugerir un precio"
              bajada={unidad.nombre}
              onVolver={volver}
            />
          }
          pie={
            <Boton
              titulo="Escribir un arriendo parecido"
              onPress={() => {
                if (comparables.length === 0) agregar();
                cambiarDatos();
              }}
            />
          }
        >
          {detalle}
        </Pantalla>
      );
    }
    return (
      <Pantalla
        testID="precio-con-cifra"
        cabecera={
          <CabeceraCifra
            frase="Puedes pedir"
            cifra={centavosAPesosTexto(sugerido)}
            explicacion={unidad.nombre}
            onVolver={volver}
          />
        }
        pie={
          <>
            {sugerido === unidad.canon_base_centavos ? (
              <Cuerpo>Es el mismo precio que ya tienes.</Cuerpo>
            ) : (
              <UsarPrecio
                inmuebleId={inmueble.id}
                unidad={unidad}
                sugerido={sugerido}
                alGuardar={volver}
              />
            )}
            <Enlace titulo="Cambiar los datos" onPress={cambiarDatos} />
          </>
        }
      >
        {detalle}
      </Pantalla>
    );
  }

  return (
    <Pantalla
      testID="precio-datos"
      cabecera={
        <CabeceraTitulo
          titulo="¿Cuánto puedes pedir?"
          bajada={`${unidad.nombre}. Puedes verlo sin llenar nada.`}
          onVolver={volver}
        />
      }
      pie={
        <>
          {pedir.isError ? (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[tipografiaV6.etiqueta, { color: v6.colores.rojo }]}
            >
              {mensajeDeError(pedir.error)}
            </Text>
          ) : null}
          <Boton
            titulo="Ver el precio"
            tituloCargando="Calculando…"
            cargando={pedir.isPending}
            onPress={() => void calcular()}
          />
          <Enlace
            titulo="Escribir yo el precio"
            onPress={() => router.push(rutaUnidad(inmueble.id, unidad.id, 'editar'))}
          />
        </>
      }
    >
      <DatosParaPrecio
        descripcion={descripcion}
        onDescripcion={setDescripcion}
        comparables={comparables}
        errores={errores}
        onCambiar={(cual, cambio) =>
          setComparables((antes) => antes.map((c) => (c.clave === cual ? { ...c, ...cambio } : c)))
        }
        onAgregar={agregar}
        onQuitar={(cual) => setComparables((antes) => antes.filter((c) => c.clave !== cual))}
      />
    </Pantalla>
  );
}

/** «Usar $X»: pregunta y guarda el precio de la unidad con la misma edición de siempre. */
function UsarPrecio({
  inmuebleId,
  unidad,
  sugerido,
  alGuardar,
}: {
  inmuebleId: string;
  unidad: UnidadInmueble;
  sugerido: number;
  alGuardar: () => void;
}) {
  const actualizar = useActualizarUnidad(inmuebleId, unidad.id);
  const [confirmar, setConfirmar] = useState(false);
  const enviando = useRef(false);
  const cifra = centavosAPesosTexto(sugerido);

  async function guardar() {
    if (enviando.current) return;
    enviando.current = true;
    try {
      await actualizar.mutateAsync({ canon_base_centavos: sugerido });
      setConfirmar(false);
      alGuardar();
    } catch {
      // El mensaje se ve en la hoja, que sigue abierta.
    } finally {
      enviando.current = false;
    }
  }
  const cerrar = () => {
    if (!enviando.current) setConfirmar(false);
  };

  return (
    <>
      <Boton titulo={`Usar ${cifra}`} onPress={() => setConfirmar(true)} />
      <HojaInferior
        testID="hoja-usar-precio"
        visible={confirmar}
        onCerrar={cerrar}
        accessibilityLabel="Confirmar el precio"
      >
        <Grupo>
          <Seccion>{`¿Pedir ${cifra} por ${unidad.nombre}?`}</Seccion>
          <Cuerpo>
            {unidad.canon_base_centavos > 0
              ? `Hoy pides ${centavosAPesosTexto(unidad.canon_base_centavos)}. No cambia ningún contrato.`
              : 'Queda como el arriendo que pides. No cambia ningún contrato.'}
          </Cuerpo>
          {actualizar.isError ? (
            <Text accessibilityRole="alert" style={[tipografiaV6.etiqueta, { color: v6.colores.rojo }]}>
              {mensajeDeErrorInmueble(actualizar.error)}
            </Text>
          ) : null}
          <Boton
            titulo="Sí, usar este precio"
            tituloCargando="Guardando…"
            cargando={actualizar.isPending}
            onPress={() => void guardar()}
          />
          <Enlace titulo="Cancelar" deshabilitado={actualizar.isPending} onPress={cerrar} />
        </Grupo>
      </HojaInferior>
    </>
  );
}
