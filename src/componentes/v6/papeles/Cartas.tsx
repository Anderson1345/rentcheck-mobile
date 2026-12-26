// «Cartas guardadas»: cartas, respuestas de empresas y otros papeles del arriendo. Los ven los dos. Nada se borra: quien
// guardó uno lo puede retirar, y queda el motivo.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { esCodigo } from '../../../api/errores';
import {
  guardarSoporte,
  retirarSoporte,
  type Soporte,
  type TipoSoporte,
} from '../../../api/papeles';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useSoportes } from '../../../consultas/papeles';
import { useEnvio } from '../../../consultas/useEnvio';
import {
  dibujoDeSoporte,
  nombreDeTipo,
  quienLoGuardo,
  soportePropio,
  TIPOS_SOPORTE,
} from '../../../papeles/textos';
import { BorradorIdempotente } from '../../../utilidades/borradorIdempotente';
import type { Comprobante } from '../../../utilidades/comprobante';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { useVolver } from '../../navegacion/useVolver';
import { SelectorComprobante } from '../../pagos/SelectorComprobante';
import { Enlace } from '../Acciones';
import { useArchivoFirmado } from '../ArchivoFirmado';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { PieDecision } from '../contratos/PieDecision';
import { ErrorConReintento } from '../ErrorConReintento';
import { EstadoVacio } from '../EstadoVacio';
import { Esqueleto } from '../Esqueleto';
import { Formulario, GrupoCampos } from '../Formulario';
import { HojaInferior } from '../HojaInferior';
import { Dato, Fila } from '../Listas';
import { Opciones } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { VerMas } from '../VerMas';

const MAXIMO_TITULO = 80;
const MAXIMO_MOTIVO = 200;

export function Cartas({ arriendo }: { arriendo: Arriendo }) {
  const router = useRouter();
  const { rol, contratoId, otra } = arriendo;
  const consulta = useSoportes(rol, contratoId);
  useRefrescarAlEnfocar(consulta);
  const volver = useVolver(rutaArriendo(arriendo, null));
  const todos = consulta.data?.soportes ?? [];
  const guardados = todos.filter((s) => !s.retirado_en);
  const retirados = todos.filter((s) => s.retirado_en);
  const maximo = consulta.data?.maximo ?? 0;
  const lleno = consulta.data !== undefined && guardados.length >= maximo;
  const fila = (s: Soporte) => (
    <Fila
      key={s.id}
      testID={`carta-${s.id}`}
      dibujo={dibujoDeSoporte(s.tipo)}
      titulo={s.titulo}
      detalle={
        s.retirado_en
          ? `Se retiró el ${formatearFechaLarga(s.retirado_en)}`
          : quienLoGuardo(s, rol, otra)
      }
      onPress={() => router.push(rutaArriendo(arriendo, 'carta', { soporteId: s.id }))}
    />
  );
  return (
    <Pantalla
      testID="cartas"
      cabecera={
        <CabeceraTitulo
          titulo="Cartas guardadas"
          bajada="Cartas, respuestas y otros papeles. Los ven los dos"
          onVolver={volver}
        />
      }
      pie={
        consulta.data ? (
          <Boton
            testID="guardar-un-papel"
            icono="mas"
            titulo="Guardar un papel"
            detalle={lleno ? `Ya hay ${maximo}. Retira alguno para guardar otro` : undefined}
            deshabilitado={lleno}
            onPress={() => router.push(rutaArriendo(arriendo, 'guardar-carta'))}
          />
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos={consulta.data !== undefined} />
      {consulta.data === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento
            que="los papeles"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )
      ) : guardados.length === 0 ? (
        <EstadoVacio
          dibujo="sobre"
          titulo="Todavía no hay papeles"
          detalle="Guarda aquí la foto o el PDF de una carta para tenerla con el arriendo."
        />
      ) : (
        <Grupo>{guardados.map(fila)}</Grupo>
      )}
      {retirados.length > 0 ? (
        <VerMas testID="ver-retirados" titulo={`Ver los retirados (${retirados.length})`}>
          {retirados.map(fila)}
        </VerMas>
      ) : null}
      {todos.length > 0 ? (
        <Apoyo>No se borran. Si uno está mal, quien lo guardó lo retira y queda el motivo.</Apoyo>
      ) : null}
    </Pantalla>
  );
}

export function GuardarCarta({
  arriendo,
  tipo: inicial,
}: {
  arriendo: Arriendo;
  tipo?: TipoSoporte;
}) {
  const router = useRouter();
  const { rol, contratoId, otra } = arriendo;
  const envio = useEnvio(rol);
  const [borrador] = useState(() => new BorradorIdempotente());
  const [hoy] = useState(() => hoyBogota());
  const [tipo, setTipo] = useState<TipoSoporte | null>(inicial ?? null);
  const [archivo, setArchivo] = useState<Comprobante | null>(null);
  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState('');
  const [errores, setErrores] = useState<{
    tipo?: string;
    archivo?: string;
    titulo?: string;
    fecha?: string;
  }>({});
  const limpiar = (campo: keyof typeof errores) =>
    setErrores((e) => ({ ...e, [campo]: undefined }));

  function guardar() {
    const nuevos = {
      ...(archivo ? {} : { archivo: 'Pon la foto o el PDF.' }),
      ...(tipo ? {} : { tipo: 'Escoge qué es.' }),
      ...(titulo.trim() ? {} : { titulo: 'Ponle un nombre para encontrarlo.' }),
      ...(fecha ? {} : { fecha: 'Escoge la fecha que dice el papel.' }),
    };
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0 || !archivo || !tipo) return;
    const datos = { tipo, titulo: titulo.trim(), fecha_documento: fecha };
    const clave = borrador.claveParaEnvio([contratoId, tipo, datos.titulo, fecha], archivo.uri);
    void envio.enviar(() => guardarSoporte(rol, contratoId, datos, archivo, clave), {
      alExito: () => router.back(),
    });
  }

  return (
    <Formulario
      titulo="Guardar un papel"
      bajada={`${otra} también lo ve`}
      respaldo={rutaArriendo(arriendo, 'cartas')}
      accion={{ titulo: 'Guardar', onPress: guardar }}
      enviando={envio.enviando}
      error={envio.error}
    >
      <SelectorComprobante
        que="papel"
        valor={archivo}
        error={errores.archivo}
        onCambio={(a) => {
          setArchivo(a);
          limpiar('archivo');
        }}
      />
      <GrupoCampos titulo="¿Qué es?">
        <Opciones
          testID="tipo"
          accessibilityLabel="Qué es"
          opciones={TIPOS_SOPORTE}
          elegida={tipo}
          onElegir={(t) => {
            setTipo(t);
            limpiar('tipo');
          }}
        />
        {errores.tipo ? <Aviso mensaje={errores.tipo} /> : null}
      </GrupoCampos>
      <CampoTexto
        etiqueta="¿Cómo se llama?"
        valor={titulo}
        onCambio={(t) => {
          setTitulo(t);
          limpiar('titulo');
        }}
        error={errores.titulo}
        maxLength={MAXIMO_TITULO}
        ayuda="Por ejemplo: «Carta de la administración»"
      />
      <SelectorFecha
        etiqueta="¿Qué fecha dice?"
        valor={fecha}
        hoy={hoy}
        maximo={hoy}
        error={errores.fecha}
        onCambio={(f) => {
          setFecha(f);
          limpiar('fecha');
        }}
      />
    </Formulario>
  );
}

export function VerCarta({ arriendo, soporteId }: { arriendo: Arriendo; soporteId: string }) {
  const { rol, contratoId, otra } = arriendo;
  const consulta = useSoportes(rol, contratoId);
  const volver = useVolver(rutaArriendo(arriendo, 'cartas'));
  const soporte = consulta.data?.soportes.find((s) => s.id === soporteId);
  const envio = useEnvio(rol);
  const [retirando, setRetirando] = useState(false);
  const [entiendo, setEntiendo] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | undefined>();
  const { abrir, trabajando, vista } = useArchivoFirmado({
    descripcion: soporte?.titulo ?? 'Papel guardado',
    nombre: 'papel-del-arriendo',
    obtenerFresco: async () => {
      const s = (await consulta.refetch({ throwOnError: true })).data?.soportes.find(
        (x) => x.id === soporteId,
      );
      return s ? { url: s.archivo_url, tipo: s.archivo_tipo } : null;
    },
  });
  if (!soporte) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Un papel" onVolver={volver} />}>
        {consulta.data ? (
          <EstadoVacio dibujo="sobre" titulo="No encontramos ese papel" />
        ) : consulta.isPending ? (
          <Esqueleto filas={2} />
        ) : (
          <ErrorConReintento
            que="ese papel"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )}
      </Pantalla>
    );
  }
  const suyo = soportePropio(soporte, rol);
  const seAbre = soporte.archivo_url !== null;

  function retirar() {
    if (!motivo.trim()) {
      setError('Cuenta por qué lo retiras.');
      return;
    }
    void envio.enviar(() => retirarSoporte(rol, contratoId, soporteId, motivo), {
      alExito: () => setRetirando(false),
      // Desde otro celular ya lo había retirado: debajo se ve cuándo y por qué.
      atender: (falla) => {
        if (!esCodigo(falla, 'SOPORTE_YA_RETIRADO')) return false;
        setRetirando(false);
        return true;
      },
    });
  }

  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo={soporte.titulo}
          bajada={quienLoGuardo(soporte, rol, otra)}
          onVolver={volver}
        />
      }
      pie={
        seAbre ? (
          <Boton
            testID="ver-el-papel"
            titulo="Ver el papel"
            cargando={trabajando}
            tituloCargando="Abriendo…"
            onPress={abrir}
          />
        ) : undefined
      }
    >
      {vista}
      <Grupo>
        <Dato nombre="Qué es" valor={nombreDeTipo(soporte.tipo)} />
        <Dato nombre="Fecha del papel" valor={formatearFechaLarga(soporte.fecha_documento)} />
      </Grupo>
      {soporte.retirado_en ? (
        <Grupo testID="retirado">
          <Seccion>{`Se retiró el ${formatearFechaLarga(soporte.retirado_en)}`}</Seccion>
          {soporte.motivo_retiro ? <Cuerpo>{`«${soporte.motivo_retiro}»`}</Cuerpo> : null}
        </Grupo>
      ) : null}
      {!seAbre ? (
        <Apoyo>
          {soporte.retirado_en && !suyo
            ? 'Solo lo puede abrir quien lo guardó.'
            : 'El archivo no está disponible.'}
        </Apoyo>
      ) : null}
      {suyo && !soporte.retirado_en ? (
        <Enlace testID="retirar-carta" titulo="Retirarlo" onPress={() => setRetirando(true)} />
      ) : null}
      <HojaInferior
        visible={retirando}
        onCerrar={() => {
          if (!envio.enviando) setRetirando(false);
        }}
        accessibilityLabel="Retirar el papel"
        testID="hoja-retirar"
      >
        <Grupo>
          <Seccion>¿Por qué lo retiras?</Seccion>
          <CampoTexto
            etiqueta="El motivo"
            valor={motivo}
            onCambio={(t) => {
              setMotivo(t);
              setError(undefined);
            }}
            error={error}
            ayuda={`${otra} lo va a leer y ya no podrá abrirlo. No se puede deshacer.`}
            multiline
            maxLength={MAXIMO_MOTIVO}
          />
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <PieDecision
            marcada={entiendo}
            onMarcar={setEntiendo}
            titulo="Retirarlo"
            variante="rojo"
            enviando={envio.enviando}
            onConfirmar={retirar}
          />
        </Grupo>
      </HojaInferior>
    </Pantalla>
  );
}
