import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type FieldErrors, type Resolver, useForm, useWatch } from 'react-hook-form';

import { listarContratos } from '@/api/contratos';
import { ErrorApi, pudoLlegar } from '@/api/cliente';
import {
  detallesDeErrorContrato,
  esCodigo,
  mensajeDeErrorContrato,
  type PasoDeError,
  pasoDeErrorContrato,
} from '@/api/errores';
import type { Inmueble, UnidadInmueble } from '@/api/inmuebles';
import {
  duenoDe,
  leerEntrega,
  marcarUso,
  proponerTexto,
  soltarEntrega,
} from '@/asistente/memoria';
import { ejemploDeContrato } from '@/asistente/sugerencias';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { EstadoMensaje } from '@/componentes/v6/EstadoMensaje';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { HojaContrato } from '@/componentes/v6/contratos/HojaContrato';
import { AlCrearlo } from '@/componentes/v6/nuevo-contrato/AlCrearlo';
import { type ClaveClausula, clausulasNuevas } from '@/componentes/v6/nuevo-contrato/clausulas';
import { documentoDe, Folio } from '@/componentes/v6/nuevo-contrato/Folio';
import { ConContratoLleno } from '@/componentes/v6/nuevo-contrato/ConContratoLleno';
import { EleccionBorrador, HojaSalir, HojaTope } from '@/componentes/v6/nuevo-contrato/Hojas';
import { CabeceraPaso, PieDelPaso } from '@/componentes/v6/nuevo-contrato/Marco';
import { PasoCuanto } from '@/componentes/v6/nuevo-contrato/PasoCuanto';
import { PasoFechas } from '@/componentes/v6/nuevo-contrato/PasoFechas';
import { PasoPaga } from '@/componentes/v6/nuevo-contrato/PasoPaga';
import { PasoQue } from '@/componentes/v6/nuevo-contrato/PasoQue';
import { PasoQuien } from '@/componentes/v6/nuevo-contrato/PasoQuien';
import { PasoReglas } from '@/componentes/v6/nuevo-contrato/PasoReglas';
import { PasoRespaldo } from '@/componentes/v6/nuevo-contrato/PasoRespaldo';
import {
  erroresDePasoNuevo,
  PASO_NUEVO,
  preguntaDePaso,
  prepararRetoma,
  primerPasoConErrores,
} from '@/componentes/v6/nuevo-contrato/pasos';
import { primerNombre, textoDeLlave, textoPrimerCobro } from '@/componentes/v6/nuevo-contrato/textos';
import { useBorradorContrato } from '@/componentes/v6/nuevo-contrato/useBorradorContrato';
import { Casilla } from '@/componentes/v6/Opciones';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useIaActiva } from '@/consultas/capacidades';
import {
  useContratos,
  useCrearContrato,
  useInquilinos,
  useRefrescarTrasCrear,
} from '@/consultas/contratos';
import { contratoQueYaSalio } from '@/consultas/contratoPortal';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { usePerfil } from '@/consultas/perfil';
import { useTopeCanon } from '@/consultas/precioSugerido';
import { usePrimerCobro } from '@/consultas/vistasPrevias';
import { borrarBorrador, type BorradorGuardado, guardarBorrador, origenDe } from '@/contratos/borrador';
import { completarDelAsistente, datosDeUnidad } from '@/contratos/borradorAsistente';
import { completarDeConversacion } from '@/contratos/borradorConversacion';
import { construirCuerpo } from '@/contratos/cuerpo';
import { type BorradorContrato, borradorInicial } from '@/contratos/esquemas';
import { fechaFinPorMeses } from '@/contratos/fechasContrato';
import { ocupacionPorUnidad } from '@/contratos/ocupacion';
import { esPlantillaVivienda } from '@/contratos/plantilla';
import { TITULO_CONTRATO } from '@/contratos/presentacion';
import { buscarContratoCreado } from '@/contratos/recuperacion';
import { numeroDe } from '@/contratos/detallesError';
import { compararFechas, hoyBogota } from '@/utilidades/fechas';

const PASO_DE_ERROR: Record<Exclude<PasoDeError, 'cedula'>, number> = {
  unidad: PASO_NUEVO.UNIDAD,
  inquilino: PASO_NUEVO.INQUILINO,
  fechas: PASO_NUEVO.FECHAS,
  // Lo que queda de «pago» es el depósito, que ahora va con el arriendo.
  pago: PASO_NUEVO.ARRIENDO,
};
/** La cláusula que se cambia en cada paso. */
const CLAUSULA_DE_PASO: ClaveClausula[] = [
  'unidad',
  'inquilino',
  'arriendo',
  'fechas',
  'pago',
  'respaldo',
  'reglas',
];
/** Lo que se dice bajo la pregunta en los pasos que se pueden saltar. */
const BAJADA_DE_PASO: Record<number, string> = {
  [PASO_NUEVO.RESPALDO]: 'Es opcional. Puedes seguir sin respaldo.',
  [PASO_NUEVO.REGLAS]: 'Prende lo que aplique. Queda escrito en el contrato.',
};
/** Cuánto queda resaltada la cláusula que se acaba de cambiar. */
const MS_RESALTADO = 1500;

interface ErrorVisible {
  mensaje: string;
  detalles: string[];
}

interface Tope {
  canonCentavos: number;
  topeCentavos: number | null;
}

/** `?conversacion=`: sale de una conversación del portal y llega casi lleno (EA3). `mudanza`: el día que se propone. */
export default function NuevoContrato() {
  const { conversacion, mudanza } = useLocalSearchParams<{ conversacion?: string; mudanza?: string }>();
  if (!conversacion) return <Formulario />;
  return (
    <ConContratoLleno id={conversacion} mudanza={mudanza && /^\d{4}-\d{2}-\d{2}$/.test(mudanza) ? mudanza : null}>
      {(borrador) => <Formulario delPortal={borrador} />}
    </ConContratoLleno>
  );
}

function Formulario({ delPortal }: { delPortal?: BorradorGuardado }) {
  const router = useRouter();
  const params = useLocalSearchParams<{
    inmuebleId?: string;
    unidadId?: string;
    /** «1»: se entró por «Continuar borrador» / «Continuar contrato». */
    continuar?: string;
    /** «asistente»: el borrador viene del chat, por la memoria (nunca en la URL). */
    desde?: string;
  }>();
  const perfil = usePerfil();
  const iaActiva = useIaActiva();
  const inmuebles = useInmuebles();
  const contratos = useContratos();
  const inquilinos = useInquilinos();
  const crear = useCrearContrato();
  const refrescarTrasCrear = useRefrescarTrasCrear();
  useRefrescarAlEnfocar(perfil);
  const volver = useVolver('/contratos-arrendador');

  const hoy = useMemo(() => hoyBogota(), []);
  const [paso, setPaso] = useState(0);
  const pasoRef = useRef(0);
  /** Ya pasó del primer paso: puede haber algo escrito que no conviene dejar atrás. */
  const [avanzo, setAvanzo] = useState(false);
  const [error, setError] = useState<ErrorVisible | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [incierto, setIncierto] = useState(false);
  const enCurso = useRef(false);
  const huboIntentoSinRespuesta = useRef(false);
  const [salidaLibre, setSalidaLibre] = useState(false);
  const preseleccionHecha = useRef(false);
  // El inicio sugerido por una unidad ocupada se retira si luego se elige una libre, salvo que la
  // persona haya escogido la fecha a mano.
  const sugerenciaAplicada = useRef(false);
  const inicioManual = useRef(false);
  /** La fecha de inicio la dijo la persona en el chat: ninguna sugerencia la cambia. */
  const inicioDicho = useRef(false);
  /** La persona escribió el arriendo (null: nada todavía; vale lo que traiga el borrador). */
  const [canonEscrito, setCanonEscrito] = useState<boolean | null>(null);
  /** Se está cambiando un dato desde «Revisar»: «Guardar» vuelve allá. */
  const [editando, setEditando] = useState(false);
  const [resaltada, setResaltada] = useState<ClaveClausula | null>(null);
  const [tope, setTope] = useState<Tope | null>(null);
  /** La hoja de salida; `repetir` continúa la salida que se bloqueó (gesto Atrás). */
  const [salida, setSalida] = useState<{ repetir: (() => void) | null } | null>(null);
  const [errorBorrador, setErrorBorrador] = useState<string | null>(null);

  // El borrador que había AL ABRIR (lo que se guarde o borre desde aquí ya no cambia la oferta).
  const { borrador, arrendadorId } = useBorradorContrato();
  const [entregado] = useState(() =>
    delPortal ?? (params.desde === 'asistente' ? (leerEntrega('CONTRATO')?.borrador ?? null) : null),
  );
  useEffect(soltarEntrega, []);
  const [ofrecido, setOfrecido] = useState<BorradorGuardado | null | undefined>(undefined);
  if (ofrecido === undefined && borrador !== undefined) setOfrecido(entregado ?? borrador);
  const [eleccion, setEleccion] = useState<'continuar' | 'cero' | null>(
    params.continuar === '1' || entregado ? 'continuar' : null,
  );
  /** La clave del mensaje del chat del que salió lo que se está editando. */
  const origen = eleccion === 'continuar' ? ofrecido?.delAsistente : undefined;
  /** La conversación del portal de la que salió: al crearlo, a esa persona le llega para aceptarlo. */
  const [sinConversacion, setSinConversacion] = useState(false);
  const conversacion = eleccion === 'continuar' && !sinConversacion ? ofrecido?.deConversacion : undefined;
  const conversacionId = conversacion?.id;
  /** Para quién dijo que era la misma persona: si cambia a quién le arrienda, se pregunta otra vez. */
  const [esLaMisma, setEsLaMisma] = useState<string | null>(null);
  /** Lo guardado en el teléfono es otro contrato: solo lo reemplaza «Guardar borrador», y avisando. */
  const guardadoAjeno = Boolean(entregado && borrador && origenDe(borrador) !== origenDe(entregado));

  const canonEditado =
    canonEscrito ?? (eleccion === 'continuar' && Boolean(ofrecido?.canonEditado));

  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    reset,
    formState: { errors, isDirty },
  } = useForm<BorradorContrato>({
    // Valida solo los campos del paso actual (las reglas viven en contratos/esquemas.ts).
    resolver: ((valores: BorradorContrato) => {
      const encontrados = erroresDePasoNuevo(pasoRef.current, valores, hoy);
      const campos = Object.keys(encontrados) as (keyof BorradorContrato)[];
      if (campos.length === 0) return { values: valores, errors: {} };
      return {
        values: {},
        errors: Object.fromEntries(
          campos.map((c) => [c, { type: 'validate', message: encontrados[c] }]),
        ),
      };
    }) as unknown as Resolver<BorradorContrato>,
    defaultValues: { ...borradorInicial(hoy), fechaFin: fechaFinPorMeses(hoy, 12) },
  });
  const valores = useWatch({ control }) as BorradorContrato;
  const primerCobro = textoPrimerCobro(usePrimerCobro(valores));
  const topeCanon = useTopeCanon(paso === PASO_NUEVO.ARRIENDO ? valores.unidadId : null);
  const llave = perfil.data?.llave_breb?.trim() || null;

  /** «Cómo te paga» llega con la llave Bre-B del perfil ya puesta. */
  const precargarLlave = useCallback(
    (destino: number) => {
      if (
        destino === PASO_NUEVO.PAGA &&
        llave &&
        !getValues('datosRecaudo') &&
        getValues('formaPago') !== 'Efectivo'
      ) {
        setValue('datosRecaudo', textoDeLlave(llave), { shouldDirty: true });
      }
    },
    [getValues, llave, setValue],
  );

  const irAPaso = useCallback(
    (nuevo: number) => {
      precargarLlave(nuevo);
      if (nuevo > 0) setAvanzo(true);
      pasoRef.current = nuevo;
      setPaso(nuevo);
    },
    [precargarLlave],
  );

  const ocupacion = useMemo(() => ocupacionPorUnidad(contratos.data ?? []), [contratos.data]);

  // Lo que viene del chat espera a los inmuebles y contratos recién pedidos: manda lo que diga el servidor.
  const actualizando = entregado !== null && (inmuebles.isFetching || contratos.isFetching);

  // El borrador que se retoma, puesto al día; el paso guardado se muestra desde que hay con qué.
  const retoma = useMemo(() => {
    if (eleccion !== 'continuar' || !ofrecido || actualizando) return null;
    if (!inmuebles.data || !contratos.data || !inquilinos.data) return null;
    const alDia = prepararRetoma(ofrecido, inmuebles.data, inquilinos.data);
    // Recién salido de la conversación, sin fecha de fin. Uno que se había dejado a medias ya la tiene y sigue en su paso.
    if (ofrecido.deConversacion && !alDia.datos.fechaFin) {
      return completarDeConversacion(alDia.datos, inmuebles.data, ocupacion, hoy);
    }
    return ofrecido.delAsistente
      ? completarDelAsistente(alDia.datos, inmuebles.data, ocupacion, hoy)
      : alDia;
  }, [
    eleccion,
    ofrecido,
    actualizando,
    inmuebles.data,
    contratos.data,
    inquilinos.data,
    ocupacion,
    hoy,
  ]);
  const [pasoRetomado, setPasoRetomado] = useState(false);
  if (retoma && !pasoRetomado) {
    setPasoRetomado(true);
    setPaso(retoma.destino);
  }

  /** Cambia campos del borrador; la duración en meses mantiene la fecha de fin al día. */
  const cambiar = useCallback(
    (parcial: Partial<BorradorContrato>) => {
      const opciones = { shouldDirty: true } as const;
      for (const [campo, valor] of Object.entries(parcial)) {
        setValue(campo as keyof BorradorContrato, valor as never, opciones);
      }
      if ('fechaInicio' in parcial || 'duracionMeses' in parcial) {
        const actual = getValues();
        if (actual.duracionMeses !== null && actual.fechaInicio) {
          setValue(
            'fechaFin',
            fechaFinPorMeses(actual.fechaInicio, actual.duracionMeses),
            opciones,
          );
        }
      }
    },
    [getValues, setValue],
  );

  const elegirUnidad = useCallback(
    (inmueble: Inmueble, unidad: UnidadInmueble) => {
      const info = ocupacion[unidad.id];
      const habiaSugerencia = sugerenciaAplicada.current;
      sugerenciaAplicada.current = Boolean(info?.fechaInicioSugerida);
      cambiar({
        ...datosDeUnidad(inmueble, unidad, getValues('canonCentavos')),
        // Si la unidad tiene un contrato, el inicio sugerido es el día siguiente a su fin; si es
        // libre y antes se había sugerido otra fecha, vuelve a hoy. El inicio dicho en el chat no se pisa.
        ...(info?.fechaInicioSugerida && !inicioDicho.current
          ? { fechaInicio: info.fechaInicioSugerida }
          : habiaSugerencia && !inicioManual.current
            ? { fechaInicio: hoy }
            : {}),
      });
    },
    [cambiar, getValues, ocupacion, hoy],
  );

  /** Cambios que hace la persona en el paso de fechas: el inicio elegido a mano no se pisa. */
  const cambiarFechas = useCallback(
    (parcial: Partial<BorradorContrato>) => {
      if ('fechaInicio' in parcial) inicioManual.current = true;
      cambiar(parcial);
    },
    [cambiar],
  );

  // Al abrir: retomar el borrador o, si se entró desde un inmueble (o una unidad), arrancar ahí.
  useEffect(() => {
    if (preseleccionHecha.current || ofrecido === undefined) return;
    if (!inmuebles.data || !contratos.data || !inquilinos.data) return;
    if ((ofrecido && eleccion === null) || actualizando) return;
    preseleccionHecha.current = true;
    const lista = inmuebles.data;
    const buscar = (unidadId: string | null | undefined) => {
      const inmueble = lista.find((i) => i.unidades.some((u) => u.id === unidadId));
      const unidad = inmueble?.unidades.find((u) => u.id === unidadId);
      return inmueble && unidad ? { inmueble, unidad } : null;
    };

    if (retoma) {
      reset(retoma.datos, { keepDefaultValues: true });
      inicioManual.current = Boolean(ofrecido?.inicioManual);
      inicioDicho.current = Boolean(ofrecido?.delAsistente && ofrecido.inicioManual);
      sugerenciaAplicada.current = Boolean(
        ocupacion[retoma.datos.unidadId ?? '']?.fechaInicioSugerida,
      );
      pasoRef.current = retoma.destino;
      precargarLlave(retoma.destino);
      return;
    }

    const pedida = buscar(params.unidadId);
    if (pedida) {
      elegirUnidad(pedida.inmueble, pedida.unidad);
    } else if (params.inmuebleId && lista.some((i) => i.id === params.inmuebleId)) {
      cambiar({ inmuebleId: params.inmuebleId });
    }
  }, [
    ofrecido,
    eleccion,
    actualizando,
    retoma,
    inmuebles.data,
    contratos.data,
    inquilinos.data,
    ocupacion,
    params.unidadId,
    params.inmuebleId,
    elegirUnidad,
    cambiar,
    precargarLlave,
    reset,
  ]);

  useEffect(() => {
    if (!resaltada) return undefined;
    const espera = setTimeout(() => setResaltada(null), MS_RESALTADO);
    return () => clearTimeout(espera);
  }, [resaltada]);

  // Atrás del sistema (gesto o botón) con algo escrito: la hoja «¿Salir del contrato?». SDK 58: el evento
  // `beforeRemove` ya no existe; la salida se bloquea con `usePreventRemove` mientras haya algo que
  // proteger (envío en curso, paso > 1 o datos).
  const prevenirSalida = !salidaLibre && (enviando || paso > 0 || isDirty);
  const permitirSalida = usePreventRemove(prevenirSalida, ({ repeat }) => {
    // Con el contrato enviándose, Atrás no hace nada (no se puede salir ni cambiar de paso).
    if (enCurso.current) return;
    abrirSalida(repeat);
  });

  function abrirSalida(repetir: (() => void) | null) {
    setErrorBorrador(null);
    setSalida({ repetir });
  }

  function volverAtrasDeLaApp() {
    if (router.canGoBack()) router.back();
    else router.replace('/inmuebles');
  }

  /** La X: sin nada escrito sale de una vez; si no, pregunta. */
  function tocarSalir() {
    if (enCurso.current) return;
    if (!prevenirSalida) volverAtrasDeLaApp();
    else abrirSalida(null);
  }

  function salir(repetir: (() => void) | null) {
    setSalida(null);
    setSalidaLibre(true);
    if (repetir) {
      repetir();
      return;
    }
    permitirSalida();
    volverAtrasDeLaApp();
  }

  async function guardarYSalir() {
    const repetir = salida?.repetir ?? null;
    const resultado = arrendadorId
      ? await guardarBorrador(arrendadorId, {
          paso: pasoRef.current,
          datos: getValues(),
          canonEditado,
          inicioManual: inicioManual.current,
          ...(origen ? { delAsistente: origen } : {}),
          ...(conversacion ? { deConversacion: conversacion } : {}),
        })
      : 'FALLO';
    if (resultado === 'GUARDADO') {
      salir(repetir);
      return;
    }
    setErrorBorrador(
      resultado === 'DEMASIADO_GRANDE'
        ? 'El borrador quedó muy largo para guardarlo. Acorta las reglas del contrato.'
        : 'No pudimos guardar el borrador en este teléfono.',
    );
  }

  async function descartarYSalir() {
    const repetir = salida?.repetir ?? null;
    if (!guardadoAjeno) await borrarBorrador();
    salir(repetir);
  }

  /** Al asistente, con un ejemplo en el campo para editar. Solo se ofrece sin nada más que la unidad elegida. */
  function escribirEnUnaFrase(unidad: string | undefined) {
    proponerTexto(duenoDe('arrendador', arrendadorId), ejemploDeContrato(unidad));
    setSalidaLibre(true);
    permitirSalida();
    router.replace('/asistente-arrendador');
  }

  function irAlExito(id: string) {
    // Se quita la protección ANTES de salir: el replace quita esta pantalla de la pila.
    setSalidaLibre(true);
    permitirSalida();
    if (!guardadoAjeno) void borrarBorrador();
    if (origen) marcarUso(origen, { tipo: 'CONTRATO_CREADO', contratoId: id });
    router.replace({
      pathname: '/contrato/[id]/creado',
      params: { id, ...(conversacionId ? { conversacion: conversacionId } : {}) },
    });
  }

  /** De la conversación ya había salido uno, y no es de ahora: se abre ese. */
  function irAlQueYaHay(id: string) {
    setSalidaLibre(true);
    permitirSalida();
    router.replace({ pathname: '/contrato/[id]', params: { id } });
  }

  /** Busca en GET /contratos el contrato que se envió; true si lo encontró (y ya navegó). */
  async function verificarSiSeCreo(): Promise<boolean | null> {
    try {
      const lista = await listarContratos();
      const id = buscarContratoCreado(getValues(), lista);
      if (id) {
        await refrescarTrasCrear();
        irAlExito(id);
        return true;
      }
      return false;
    } catch {
      return null;
    }
  }

  function mostrarErrorDelServidor(falla: unknown) {
    const destino = pasoDeErrorContrato(falla);
    setError({ mensaje: mensajeDeErrorContrato(falla), detalles: detallesDeErrorContrato(falla) });
    if (destino === 'cedula') {
      void perfil.refetch();
    } else if (destino) {
      if (destino === 'unidad') void inmuebles.refetch();
      setEditando(true);
      irAPaso(PASO_DE_ERROR[destino]);
    }
  }

  async function confirmarYCrear(superaTope = false) {
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    setIncierto(false);
    try {
      const cuerpo = construirCuerpo(getValues(), conversacionId);
      const creado = await crear.mutateAsync(
        // D-23: la confirmación solo viaja cuando la persona la acaba de dar.
        superaTope ? { ...cuerpo, confirmar_supera_tope: true } : cuerpo,
      );
      irAlExito(creado.id);
    } catch (falla) {
      if (pudoLlegar(falla)) {
        huboIntentoSinRespuesta.current = true;
        setError({ mensaje: 'No sabemos si el contrato se creó. Verificando…', detalles: [] });
        const resultado = await verificarSiSeCreo();
        if (resultado === null) {
          setIncierto(true);
          setError({
            mensaje:
              'No sabemos si el contrato se creó y no pudimos comprobarlo. Verifica antes de intentarlo de nuevo.',
            detalles: [],
          });
        } else if (resultado === false) {
          setError({ mensaje: 'No se creó. Puedes intentarlo de nuevo.', detalles: [] });
        }
      } else if (
        huboIntentoSinRespuesta.current &&
        falla instanceof ErrorApi &&
        falla.status === 409 &&
        (falla.codigo === 'CONFLICTO' || falla.codigo === 'TRASLAPE_DE_CONTRATOS')
      ) {
        // Un intento anterior pudo crear el contrato: se verifica antes de mostrar el choque.
        const resultado = await verificarSiSeCreo();
        if (resultado !== true) mostrarErrorDelServidor(falla);
      } else if (contratoQueYaSalio(falla)) {
        const id = contratoQueYaSalio(falla) as string;
        if (huboIntentoSinRespuesta.current) {
          await refrescarTrasCrear();
          irAlExito(id);
        } else irAlQueYaHay(id);
      } else if (esCodigo(falla, 'NO_PUEDES_ESCRIBIR')) {
        setError({
          mensaje: 'La conversación se cerró. Puedes hacer el contrato igual y mandarle el código para que entre.',
          detalles: [],
        });
        setSinConversacion(true);
      } else if (falla instanceof ErrorApi && falla.codigo === 'CANON_SUPERA_TOPE_LEGAL') {
        setTope({
          canonCentavos:
            numeroDe(falla.detalles, 'canon_centavos') ?? getValues('canonCentavos') ?? 0,
          topeCentavos: numeroDe(falla.detalles, 'tope_centavos'),
        });
      } else {
        mostrarErrorDelServidor(falla);
      }
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  }

  async function verificarOtraVez() {
    setEnviando(true);
    const resultado = await verificarSiSeCreo();
    setEnviando(false);
    if (resultado === false) {
      setIncierto(false);
      setError({ mensaje: 'No se creó. Puedes intentarlo de nuevo.', detalles: [] });
    }
  }

  function volverARevisar() {
    setEditando(false);
    irAPaso(PASO_NUEVO.REVISAR);
  }

  /** Atrás: también retira el error del servidor que se estaba mostrando. */
  function retroceder() {
    setError(null);
    if (editando) volverARevisar();
    else irAPaso(pasoRef.current - 1);
  }

  async function siguiente() {
    await handleSubmit(() => {
      setError(null);
      if (editando) {
        setResaltada(CLAUSULA_DE_PASO[pasoRef.current] ?? null);
        volverARevisar();
      } else {
        irAPaso(pasoRef.current + 1);
      }
    })();
  }

  function cambiarDesdeRevisar(destino: number) {
    setError(null);
    setResaltada(null);
    setEditando(true);
    irAPaso(destino);
  }

  async function pulsarCrear() {
    if (enCurso.current) return;
    // Un borrador retomado puede traer algo que ya no vale (una fecha que ya pasó, por ejemplo).
    const pendiente = primerPasoConErrores(getValues(), hoy);
    if (pendiente === null) {
      if (conversacion && esLaMisma !== quienEs) {
        setError({ mensaje: `Falta que confirmes que es ${conversacion.nombre || 'la misma persona'}.`, detalles: [] });
        return;
      }
      await confirmarYCrear();
      return;
    }
    cambiarDesdeRevisar(pendiente);
    await handleSubmit(() => undefined)();
  }

  /** A quién le arrienda, para saber si cambió. */
  const quienEs = [valores.modoInquilino, valores.inquilinoId, valores.nombre, valores.documento].join('|');

  // --- Carga previa: cédula del arrendador y datos para el asistente ---
  if (perfil.data === undefined) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Nuevo contrato" onVolver={volver} />}>
        {perfil.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="tu perfil" error={perfil.error} onReintentar={() => void perfil.refetch()} />
        )}
      </Pantalla>
    );
  }
  if (!perfil.data.cedula?.trim()) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Nuevo contrato" onVolver={volver} />}>
        <EstadoMensaje
          titulo="Falta tu cédula"
          mensaje="Para crear un contrato necesitas registrar tu cédula o NIT en tu perfil."
        >
          <Boton titulo="Ir a Mi perfil" onPress={() => router.push('/perfil')} />
        </EstadoMensaje>
      </Pantalla>
    );
  }
  if (
    inmuebles.data === undefined ||
    contratos.data === undefined ||
    inquilinos.data === undefined ||
    ofrecido === undefined ||
    (actualizando && !pasoRetomado)
  ) {
    const falla = inmuebles.error ?? contratos.error ?? inquilinos.error;
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Nuevo contrato" onVolver={volver} />}>
        {falla ? (
          <ErrorConReintento
            que="tus inmuebles y contratos"
            error={falla}
            onReintentar={() => {
              void inmuebles.refetch();
              void contratos.refetch();
              void inquilinos.refetch();
            }}
          />
        ) : (
          <Esqueleto filas={3} />
        )}
      </Pantalla>
    );
  }

  if (ofrecido && eleccion === null) {
    const { datos } = ofrecido;
    const quien =
      datos.modoInquilino === 'existente'
        ? inquilinos.data.find((q) => q.id === datos.inquilinoId)?.nombre
        : datos.nombre;
    return (
      <EleccionBorrador
        paso={ofrecido.paso + 1}
        quien={primerNombre(quien ?? '') || undefined}
        unidad={
          inmuebles.data.flatMap((i) => i.unidades).find((u) => u.id === datos.unidadId)?.nombre
        }
        onContinuar={() => setEleccion('continuar')}
        onEmpezar={() => void borrarBorrador().then(() => setEleccion('cero'))}
        onSalir={volverAtrasDeLaApp}
      />
    );
  }

  const inmueble = inmuebles.data.find((i) => i.id === valores.inmuebleId);
  const unidad = inmueble?.unidades.find((u) => u.id === valores.unidadId);
  const erroresPlanos = Object.fromEntries(
    Object.entries(errors as FieldErrors<BorradorContrato>).map(([c, e]) => [
      c,
      (e as { message?: string } | undefined)?.message,
    ]),
  ) as Partial<Record<keyof BorradorContrato, string>>;

  const conocido =
    valores.modoInquilino === 'existente'
      ? inquilinos.data.find((q) => q.id === valores.inquilinoId)
      : undefined;
  const inquilino =
    valores.modoInquilino === 'existente'
      ? {
          nombre: conocido?.nombre ?? '',
          cedula: conocido?.cedula ?? '',
          telefono: conocido?.telefono ?? '',
        }
      : {
          nombre: valores.nombre.trim(),
          cedula: documentoDe(valores),
          telefono: valores.telefono.trim(),
        };
  const vivienda = valores.plantilla !== null && esPlantillaVivienda(valores.plantilla);
  const programado = valores.fechaInicio !== '' && compararFechas(valores.fechaInicio, hoy) > 0;
  const revisando = paso === PASO_NUEVO.REVISAR;
  // En el primer paso se sigue tocando la unidad; el botón solo hace falta si ya hay una escogida.
  const conBoton = paso > PASO_NUEVO.UNIDAD || editando || unidad !== undefined;

  return (
    <>
      <Pantalla
        key={paso}
        conBorrador
        cabecera={
          <CabeceraPaso
            paso={paso}
            pregunta={preguntaDePaso(paso, valores.plantilla)}
            bajada={BAJADA_DE_PASO[paso]}
            onAtras={paso > 0 || editando ? retroceder : undefined}
            onSalir={tocarSalir}
            deshabilitada={enviando}
          >
            {revisando ? (
              <HojaContrato
                titulo={
                  valores.plantilla ? TITULO_CONTRATO[valores.plantilla] : 'Contrato de arrendamiento'
                }
                clausulas={clausulasNuevas({ valores, inmueble, unidad, inquilino }).map((x) => ({
                  nombre: x.nombre,
                  texto: x.texto,
                  testID: `resumen-${x.clave}`,
                  resaltada: x.clave === resaltada,
                  onCambiar: enviando ? undefined : () => cambiarDesdeRevisar(x.paso),
                }))}
                partes={[
                  { nombre: perfil.data.nombre, calidad: 'Arrendador' },
                  { nombre: inquilino.nombre, calidad: 'Arrendatario' },
                ]}
              />
            ) : (
              <Folio
                paso={paso}
                datos={{
                  arrendador: perfil.data.nombre,
                  unidad: unidad?.nombre ?? '',
                  direccion: unidad ? (inmueble?.direccion ?? '') : '',
                  inquilino: inquilino.nombre,
                  cedula: inquilino.cedula,
                  valores,
                }}
              />
            )}
          </CabeceraPaso>
        }
        pie={
          conBoton ? (
            <PieDelPaso
              titulo={
                editando
                  ? 'Guardar'
                  : revisando
                    ? 'Crear contrato'
                    : paso === PASO_NUEVO.REGLAS
                      ? 'Ver el contrato completo'
                      : 'Siguiente'
              }
              detalle={
                !revisando
                  ? undefined
                  : conversacion
                    ? `Se hace el PDF y le llega a ${conversacion.nombre || 'esa persona'}`
                    : 'Se hace el PDF y el código'
              }
              tituloCargando="Creando contrato…"
              cargando={enviando}
              onPrincipal={() => void (revisando ? pulsarCrear() : siguiente())}
              error={error?.mensaje}
              detalles={error?.detalles}
              onVerificar={revisando && incierto ? () => void verificarOtraVez() : undefined}
            />
          ) : undefined
        }
      >
        {paso === PASO_NUEVO.UNIDAD ? (
          <PasoQue
            unidadId={valores.unidadId}
            inmuebleId={valores.inmuebleId}
            inmuebles={inmuebles.data}
            ocupacion={ocupacion}
            renovar={async (id) =>
              (await inmuebles.refetch()).data?.flatMap((i) => i.unidades).find((u) => u.id === id)
                ?.foto_principal_url ?? null
            }
            onElegirUnidad={(donde, cual) => {
              elegirUnidad(donde, cual);
              void siguiente();
            }}
            onIrAInmuebles={() => router.push('/inmuebles')}
            onEscribirEnUnaFrase={
              iaActiva && !avanzo && eleccion !== 'continuar'
                ? () => escribirEnUnaFrase(unidad?.nombre)
                : undefined
            }
          />
        ) : null}
        {paso === PASO_NUEVO.INQUILINO ? (
          <PasoQuien
            valores={valores}
            errores={erroresPlanos}
            inquilinos={inquilinos.data}
            contratos={contratos.data}
            cambiar={cambiar}
            onElegido={() => void siguiente()}
            enConversacion={conversacion?.nombre}
          />
        ) : null}
        {paso === PASO_NUEVO.ARRIENDO ? (
          <PasoCuanto
            centavos={valores.canonCentavos}
            error={erroresPlanos.canonCentavos}
            canonBase={unidad?.canon_base_centavos ?? 0}
            editado={canonEditado}
            vivienda={vivienda}
            topeCentavos={topeCanon}
            onCambio={(canonCentavos) => {
              setCanonEscrito(true);
              cambiar({ canonCentavos });
            }}
            onUsarBase={() => {
              setCanonEscrito(false);
              cambiar({ canonCentavos: unidad?.canon_base_centavos ?? null });
            }}
            depositoCentavos={valores.depositoCentavos}
            errorDeposito={erroresPlanos.depositoCentavos}
            onDeposito={(depositoCentavos) => cambiar({ depositoCentavos })}
          />
        ) : null}
        {paso === PASO_NUEVO.FECHAS ? (
          <PasoFechas
            // Al retomar, el paso se ve un instante antes que lo guardado: con lo guardado empieza de nuevo.
            key={isDirty ? 'con-datos' : 'sin-datos'}
            valores={valores}
            errores={erroresPlanos}
            hoy={hoy}
            sugerida={unidad ? ocupacion[unidad.id]?.fechaInicioSugerida : null}
            primerCobro={primerCobro}
            cambiar={cambiarFechas}
          />
        ) : null}
        {paso === PASO_NUEVO.PAGA ? (
          <PasoPaga
            valores={valores}
            errores={erroresPlanos}
            llave={llave}
            nombreArrendador={perfil.data.nombre}
            nombreInquilino={inquilino.nombre}
            cambiar={cambiar}
          />
        ) : null}
        {paso === PASO_NUEVO.RESPALDO ? (
          <PasoRespaldo
            texto={valores.datosFiador}
            error={erroresPlanos.datosFiador}
            onCambio={(datosFiador) => cambiar({ datosFiador })}
          />
        ) : null}
        {paso === PASO_NUEVO.REGLAS ? (
          <PasoReglas
            texto={valores.condiciones}
            plantilla={valores.plantilla}
            onCambio={(condiciones) => cambiar({ condiciones })}
          />
        ) : null}
        {revisando ? (
          <AlCrearlo
            plantilla={valores.plantilla}
            inquilino={inquilino.nombre}
            fechaInicio={valores.fechaInicio}
            programado={programado}
            primerCobro={primerCobro}
            enSuConversacion={conversacion ? conversacion.nombre || 'esa persona' : undefined}
          />
        ) : null}
        {revisando && conversacion ? (
          <Casilla
            testID="es-la-misma"
            titulo={`${inquilino.nombre || 'Esta persona'} es ${conversacion.nombre || 'la persona'}, con quien hablé del anuncio`}
            detalle="Este contrato le llega solo a esa persona."
            valor={esLaMisma === quienEs}
            deshabilitado={enviando}
            onCambiar={(si) => {
              setError(null);
              setEsLaMisma(si ? quienEs : null);
            }}
          />
        ) : null}
        {paso > PASO_NUEVO.UNIDAD ? (
          <Enlace
            titulo="Guardar y seguir después"
            deshabilitado={enviando}
            onPress={() => abrirSalida(null)}
          />
        ) : null}
      </Pantalla>

      {salida ? (
        <HojaSalir
          paso={paso + 1}
          reemplaza={guardadoAjeno}
          error={errorBorrador}
          onGuardar={() => void guardarYSalir()}
          onDescartar={() => void descartarYSalir()}
          onSeguir={() => setSalida(null)}
        />
      ) : null}
      {tope ? (
        <HojaTope
          canonCentavos={tope.canonCentavos}
          topeCentavos={tope.topeCentavos}
          onBajar={(canonCentavos) => {
            setTope(null);
            setCanonEscrito(true);
            cambiar({ canonCentavos });
            setResaltada('arriendo');
          }}
          onConfirmar={() => {
            setTope(null);
            void confirmarYCrear(true);
          }}
          onCambiar={() => {
            setTope(null);
            cambiarDesdeRevisar(PASO_NUEVO.ARRIENDO);
          }}
          onCerrar={() => setTope(null)}
        />
      ) : null}
    </>
  );
}
