import { Stack, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type FieldErrors, type Resolver, useForm, useWatch } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { listarContratos } from '@/api/contratos';
import { ErrorApi, ErrorSinConexion, ErrorTimeout } from '@/api/cliente';
import {
  detallesDeErrorContrato,
  mensajeDeError,
  mensajeDeErrorContrato,
  type PasoDeError,
  pasoDeErrorContrato,
} from '@/api/errores';
import type { Inmueble, UnidadInmueble } from '@/api/inmuebles';
import { Aviso } from '@/componentes/Aviso';
import { Boton } from '@/componentes/Boton';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { PantallaConectando } from '@/componentes/PantallaConectando';
import { PantallaPila } from '@/componentes/PantallaPila';
import { useSolapamientoTeclado } from '@/componentes/v2/useSolapamientoTeclado';
import { EleccionBorrador, HojaSalir, HojaTope } from '@/componentes/v5/nuevo-contrato/Hojas';
import { Encabezado, Pie } from '@/componentes/v5/nuevo-contrato/Marco';
import { PasoArriendoV5 } from '@/componentes/v5/nuevo-contrato/PasoArriendoV5';
import { PasoFechasV5 } from '@/componentes/v5/nuevo-contrato/PasoFechasV5';
import { PasoInquilinoV5 } from '@/componentes/v5/nuevo-contrato/PasoInquilinoV5';
import { PasoPagaV5 } from '@/componentes/v5/nuevo-contrato/PasoPagaV5';
import { type FilaRevision, PasoRevisarV5 } from '@/componentes/v5/nuevo-contrato/PasoRevisarV5';
import { PasoUnidadV5 } from '@/componentes/v5/nuevo-contrato/PasoUnidadV5';
import {
  erroresDePasoNuevo,
  PASO_NUEVO,
  preguntaDePaso,
  prepararRetoma,
  primerPasoConErrores,
} from '@/componentes/v5/nuevo-contrato/pasos';
import { REGLA_PRIMER_COBRO, textoDeLlave } from '@/componentes/v5/nuevo-contrato/textos';
import { useBorradorContrato } from '@/componentes/v5/nuevo-contrato/useBorradorContrato';
import {
  useContratos,
  useCrearContrato,
  useInquilinos,
  useRefrescarTrasCrear,
} from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { usePerfil } from '@/consultas/perfil';
import { borrarBorrador, type BorradorGuardado, guardarBorrador } from '@/contratos/borrador';
import { construirCuerpo } from '@/contratos/cuerpo';
import { type BorradorContrato, borradorInicial, normalizarDocumento } from '@/contratos/esquemas';
import { fechaFinPorMeses } from '@/contratos/fechasContrato';
import { ocupacionPorUnidad } from '@/contratos/ocupacion';
import { esPlantillaVivienda, ETIQUETA_PLANTILLA, plantillaParaUnidad } from '@/contratos/plantilla';
import { buscarContratoCreado } from '@/contratos/recuperacion';
import { ETIQUETA_TIPO_UNIDAD } from '@/inmuebles/etiquetas';
import { v5 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { compararFechas, formatearFechaLarga, hoyBogota } from '@/utilidades/fechas';

const PASO_DE_ERROR: Record<Exclude<PasoDeError, 'cedula' | 'pago'>, number> = {
  unidad: PASO_NUEVO.UNIDAD,
  inquilino: PASO_NUEVO.INQUILINO,
  fechas: PASO_NUEVO.FECHAS,
};
/** La fila de «Revisar» que corresponde a cada paso. */
const FILA_DE_PASO: FilaRevision['clave'][] = [
  'unidad',
  'inquilino',
  'arriendo',
  'fechas',
  'pago',
];
/** Cuánto queda resaltada la fila que se acaba de cambiar. */
const MS_RESALTADO = 1500;

interface ErrorVisible {
  mensaje: string;
  detalles: string[];
}

interface Tope {
  canonCentavos: number;
  topeCentavos: number | null;
}

const numeroDe = (detalles: unknown, clave: string): number | null => {
  const valor = (detalles as Record<string, unknown> | null | undefined)?.[clave];
  return typeof valor === 'number' ? valor : null;
};

export default function NuevoContrato() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    inmuebleId?: string;
    unidadId?: string;
    /** «1»: se entró por «Continuar borrador» / «Continuar contrato». */
    continuar?: string;
  }>();
  const perfil = usePerfil();
  const inmuebles = useInmuebles();
  const contratos = useContratos();
  const inquilinos = useInquilinos();
  const crear = useCrearContrato();
  const refrescarTrasCrear = useRefrescarTrasCrear();
  useRefrescarAlEnfocar(perfil);
  const insets = useSafeAreaInsets();
  const teclado = useSolapamientoTeclado();

  const hoy = useMemo(() => hoyBogota(), []);
  const [paso, setPaso] = useState(0);
  const pasoRef = useRef(0);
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
  /** La persona escribió el arriendo (null: nada todavía; vale lo que traiga el borrador). */
  const [canonEscrito, setCanonEscrito] = useState<boolean | null>(null);
  /** Se está cambiando un dato desde «Revisar»: «Guardar» vuelve allá. */
  const [editando, setEditando] = useState(false);
  const [resaltada, setResaltada] = useState<FilaRevision['clave'] | null>(null);
  const [garantias, setGarantias] = useState(false);
  const [tope, setTope] = useState<Tope | null>(null);
  /** La hoja de salida; `repetir` continúa la salida que se bloqueó (gesto Atrás). */
  const [salida, setSalida] = useState<{ repetir: (() => void) | null } | null>(null);
  const [errorBorrador, setErrorBorrador] = useState<string | null>(null);

  // El borrador que había AL ABRIR (lo que se guarde o borre desde aquí ya no cambia la oferta).
  const { borrador, arrendadorId } = useBorradorContrato();
  const [ofrecido, setOfrecido] = useState<BorradorGuardado | null | undefined>(undefined);
  if (ofrecido === undefined && borrador !== undefined) setOfrecido(borrador);
  const [eleccion, setEleccion] = useState<'continuar' | 'cero' | null>(
    params.continuar === '1' ? 'continuar' : null,
  );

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
      pasoRef.current = nuevo;
      setPaso(nuevo);
    },
    [precargarLlave],
  );

  // El borrador que se retoma, puesto al día; el paso guardado se muestra desde que hay con qué.
  const retoma = useMemo(
    () =>
      eleccion === 'continuar' && ofrecido && inmuebles.data && contratos.data && inquilinos.data
        ? prepararRetoma(ofrecido, inmuebles.data, inquilinos.data)
        : null,
    [eleccion, ofrecido, inmuebles.data, contratos.data, inquilinos.data],
  );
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

  const ocupacion = useMemo(() => ocupacionPorUnidad(contratos.data ?? []), [contratos.data]);

  const elegirUnidad = useCallback(
    (inmueble: Inmueble, unidad: UnidadInmueble) => {
      const info = ocupacion[unidad.id];
      const habiaSugerencia = sugerenciaAplicada.current;
      sugerenciaAplicada.current = Boolean(info?.fechaInicioSugerida);
      cambiar({
        inmuebleId: inmueble.id,
        unidadId: unidad.id,
        plantilla: plantillaParaUnidad(unidad.tipo, unidad.uso_permitido),
        // Si la unidad tiene un contrato, el inicio sugerido es el día siguiente a su fin; si es
        // libre y antes se había sugerido otra fecha, vuelve a hoy.
        ...(info?.fechaInicioSugerida
          ? { fechaInicio: info.fechaInicioSugerida }
          : habiaSugerencia && !inicioManual.current
            ? { fechaInicio: hoy }
            : {}),
        ...(unidad.canon_base_centavos > 0 && getValues('canonCentavos') === null
          ? { canonCentavos: unidad.canon_base_centavos }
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
    if (ofrecido && eleccion === null) return;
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
        })
      : 'FALLO';
    if (resultado === 'GUARDADO') {
      salir(repetir);
      return;
    }
    setErrorBorrador(
      resultado === 'DEMASIADO_GRANDE'
        ? 'El borrador quedó muy largo para guardarlo. Acorta las condiciones particulares.'
        : 'No pudimos guardar el borrador en este teléfono.',
    );
  }

  async function descartarYSalir() {
    const repetir = salida?.repetir ?? null;
    await borrarBorrador();
    salir(repetir);
  }

  function irAlExito(id: string) {
    // Se quita la protección ANTES de salir: el replace quita esta pantalla de la pila.
    setSalidaLibre(true);
    permitirSalida();
    void borrarBorrador();
    router.replace({ pathname: '/contrato/[id]/creado', params: { id } });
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
    } else if (destino === 'pago') {
      // Lo que queda de «pago» (el depósito) se arregla aquí mismo, en «Garantías y condiciones».
      setGarantias(true);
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
      const cuerpo = construirCuerpo(getValues());
      const creado = await crear.mutateAsync(
        // D-23: la confirmación solo viaja cuando la persona la acaba de dar.
        superaTope ? { ...cuerpo, confirmar_supera_tope: true } : cuerpo,
      );
      irAlExito(creado.id);
    } catch (falla) {
      if (falla instanceof ErrorTimeout || falla instanceof ErrorSinConexion) {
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
        setResaltada(FILA_DE_PASO[pasoRef.current] ?? null);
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
      await confirmarYCrear();
      return;
    }
    if (pendiente === PASO_NUEVO.REVISAR) setGarantias(true);
    else cambiarDesdeRevisar(pendiente);
    await handleSubmit(() => undefined)();
  }

  // --- Carga previa: cédula del arrendador y datos para el asistente ---
  if (perfil.data === undefined) {
    return (
      <PantallaPila>
        <Stack.Screen options={{ headerShown: true }} />
        {perfil.isPending ? (
          <PantallaConectando />
        ) : (
          <>
            <Aviso mensaje={mensajeDeError(perfil.error)} />
            <Boton
              titulo="Reintentar"
              variante="secundario"
              ancho="completo"
              onPress={() => void perfil.refetch()}
            />
          </>
        )}
      </PantallaPila>
    );
  }
  if (!perfil.data.cedula?.trim()) {
    return (
      <PantallaPila>
        <Stack.Screen options={{ headerShown: true }} />
        <EstadoMensaje
          titulo="Falta tu cédula"
          mensaje="Para crear un contrato necesitas registrar tu cédula o NIT en tu perfil."
        >
          <Boton
            titulo="Ir a Mi perfil"
            variante="acento"
            ancho="completo"
            onPress={() => router.push('/perfil')}
          />
        </EstadoMensaje>
      </PantallaPila>
    );
  }
  if (
    inmuebles.data === undefined ||
    contratos.data === undefined ||
    inquilinos.data === undefined ||
    ofrecido === undefined
  ) {
    const falla = inmuebles.error ?? contratos.error ?? inquilinos.error;
    return (
      <PantallaPila>
        <Stack.Screen options={{ headerShown: true }} />
        {falla ? (
          <>
            <Aviso mensaje={mensajeDeError(falla)} />
            <Boton
              titulo="Reintentar"
              variante="secundario"
              ancho="completo"
              onPress={() => {
                void inmuebles.refetch();
                void contratos.refetch();
                void inquilinos.refetch();
              }}
            />
          </>
        ) : (
          <EsqueletoCarga filas={3} />
        )}
      </PantallaPila>
    );
  }

  if (ofrecido && eleccion === null) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <EleccionBorrador
          paso={ofrecido.paso + 1}
          onContinuar={() => setEleccion('continuar')}
          onEmpezar={() => void borrarBorrador().then(() => setEleccion('cero'))}
          onSalir={volverAtrasDeLaApp}
          arriba={insets.top}
        />
      </>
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

  const inquilino =
    valores.modoInquilino === 'existente'
      ? inquilinos.data.find((q) => q.id === valores.inquilinoId)
      : undefined;
  const nombreInquilino =
    valores.modoInquilino === 'existente' ? (inquilino?.nombre ?? '') : valores.nombre.trim();
  const vivienda = valores.plantilla !== null && esPlantillaVivienda(valores.plantilla);
  const canon =
    valores.canonCentavos === null ? '' : centavosAPesosTexto(valores.canonCentavos);
  const inicio = valores.fechaInicio ? formatearFechaLarga(valores.fechaInicio) : '';

  const elegido = [
    paso > PASO_NUEVO.UNIDAD ? unidad?.nombre : null,
    paso > PASO_NUEVO.INQUILINO ? nombreInquilino : null,
    paso > PASO_NUEVO.ARRIENDO && canon ? `${canon} al mes` : null,
    paso > PASO_NUEVO.FECHAS && valores.diaPago ? `paga el ${valores.diaPago}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const filas: FilaRevision[] = [
    {
      clave: 'unidad',
      ceja: 'Unidad',
      valor: unidad?.nombre ?? '',
      detalle:
        inmueble && unidad
          ? `${inmueble.direccion}, ${inmueble.ciudad} · ${ETIQUETA_TIPO_UNIDAD[unidad.tipo].toLowerCase()}`
          : '',
      paso: PASO_NUEVO.UNIDAD,
    },
    {
      clave: 'inquilino',
      ceja: 'Inquilino',
      valor: nombreInquilino,
      detalle: inquilino
        ? `CC ${inquilino.cedula} · ${inquilino.telefono}`
        : `CC ${normalizarDocumento(valores.documento)} · ${valores.telefono.trim()}`,
      paso: PASO_NUEVO.INQUILINO,
    },
    {
      clave: 'arriendo',
      ceja: 'Arriendo',
      valor: `${canon} al mes`,
      detalle:
        !vivienda && valores.depositoCentavos
          ? `Depósito ${centavosAPesosTexto(valores.depositoCentavos)}`
          : '',
      paso: PASO_NUEVO.ARRIENDO,
    },
    {
      clave: 'fechas',
      ceja: 'Fechas',
      valor: `${inicio} a ${valores.fechaFin ? formatearFechaLarga(valores.fechaFin) : ''}`,
      detalle: [
        valores.duracionMeses === null ? null : `${valores.duracionMeses} meses`,
        `paga el ${valores.diaPago} de cada mes`,
      ]
        .filter(Boolean)
        .join(' · '),
      paso: PASO_NUEVO.FECHAS,
    },
    {
      clave: 'pago',
      ceja: 'Cómo te paga',
      valor: valores.formaPago,
      detalle: valores.datosRecaudo,
      paso: PASO_NUEVO.PAGA,
    },
  ];

  const programado =
    valores.fechaInicio !== '' && compararFechas(valores.fechaInicio, hoy) > 0;
  const tipoContrato = valores.plantilla ? ` de ${ETIQUETA_PLANTILLA[valores.plantilla]}` : '';
  const efectos = [
    programado
      ? `Se crea el contrato${tipoContrato} y queda programado hasta el ${inicio}.`
      : `Se crea el contrato${tipoContrato} y queda activo.`,
    `Se genera el código para ${nombreInquilino}, válido por 7 días.`,
    REGLA_PRIMER_COBRO,
  ];

  const revisando = paso === PASO_NUEVO.REVISAR;

  return (
    <View
      ref={teclado.ref}
      onLayout={teclado.alMedir}
      collapsable={false}
      style={[estilos.pantalla, { paddingBottom: teclado.solapamiento }]}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <Encabezado
        paso={paso}
        pregunta={preguntaDePaso(paso, unidad?.nombre, valores.plantilla)}
        elegido={revisando ? '' : elegido}
        onSalir={tocarSalir}
        arriba={insets.top}
      />
      <ScrollView
        key={paso}
        style={estilos.pantalla}
        contentContainerStyle={estilos.contenido}
        keyboardShouldPersistTaps="handled"
      >
        {paso === PASO_NUEVO.UNIDAD ? (
          <PasoUnidadV5
            unidadId={valores.unidadId}
            inmuebleId={valores.inmuebleId}
            error={erroresPlanos.unidadId}
            inmuebles={inmuebles.data}
            ocupacion={ocupacion}
            onElegirUnidad={elegirUnidad}
            onIrAInmuebles={() => router.push('/inmuebles')}
          />
        ) : null}
        {paso === PASO_NUEVO.INQUILINO ? (
          <PasoInquilinoV5
            valores={valores}
            errores={erroresPlanos}
            inquilinos={inquilinos.data}
            cambiar={cambiar}
          />
        ) : null}
        {paso === PASO_NUEVO.ARRIENDO ? (
          <PasoArriendoV5
            centavos={valores.canonCentavos}
            error={erroresPlanos.canonCentavos}
            canonBase={unidad?.canon_base_centavos ?? 0}
            editado={canonEditado}
            vivienda={vivienda}
            onCambio={(canonCentavos) => {
              setCanonEscrito(true);
              cambiar({ canonCentavos });
            }}
            onUsarBase={() => {
              setCanonEscrito(false);
              cambiar({ canonCentavos: unidad?.canon_base_centavos ?? null });
            }}
          />
        ) : null}
        {paso === PASO_NUEVO.FECHAS ? (
          <PasoFechasV5
            valores={valores}
            errores={erroresPlanos}
            hoy={hoy}
            sugerida={unidad ? ocupacion[unidad.id]?.fechaInicioSugerida : null}
            cambiar={cambiarFechas}
          />
        ) : null}
        {paso === PASO_NUEVO.PAGA ? (
          <PasoPagaV5
            valores={valores}
            errores={erroresPlanos}
            llave={llave}
            nombreArrendador={perfil.data.nombre}
            cambiar={cambiar}
          />
        ) : null}
        {revisando ? (
          <PasoRevisarV5
            filas={filas}
            resaltada={resaltada}
            onCambiar={cambiarDesdeRevisar}
            efectos={efectos}
            valores={valores}
            errores={erroresPlanos}
            cambiar={cambiar}
            vivienda={vivienda}
            garantiasAbiertas={garantias}
            onAlternarGarantias={() => setGarantias((abiertas) => !abiertas)}
          />
        ) : null}
      </ScrollView>
      <Pie
        onAtras={paso > 0 || editando ? retroceder : undefined}
        atrasDeshabilitado={enviando}
        titulo={editando ? 'Guardar' : revisando ? 'Crear contrato' : 'Siguiente'}
        tituloCargando="Creando contrato…"
        cargando={enviando}
        onPrincipal={() => void (revisando ? pulsarCrear() : siguiente())}
        error={error?.mensaje}
        detalles={error?.detalles}
        onVerificar={revisando && incierto ? () => void verificarOtraVez() : undefined}
        abajo={teclado.solapamiento > 0 ? 0 : insets.bottom}
      />

      {salida ? (
        <HojaSalir
          paso={paso + 1}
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
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24, gap: 14 },
});
