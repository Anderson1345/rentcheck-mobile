// Todo lo de un arriendo en un PDF, o en un ZIP con los originales, para los dos roles. Qué trae, cuántas páginas y
// cuántos se pueden pedir todavía lo dice el servidor. Puede tardar: se avisa y se puede cancelar.
import { useEffect, useRef, useState } from 'react';

import { ErrorCancelado, pudoLlegar, TIMEOUT_EXPEDIENTE_MS } from '../../../api/cliente';
import { mensajeDeErrorDescarga } from '../../../api/errores';
import {
  type FiltroExpediente,
  rutaExpediente,
  type SeccionExpediente,
  type VistaPreviaExpediente,
} from '../../../api/papeles';
import { usePreviaDeExpediente } from '../../../consultas/papeles';
import { sumarMeses } from '../../../contratos/fechasContrato';
import { mesYAnio } from '../../../contratos/presentacion';
import { conMayuscula } from '../../../pagos/presentacion';
import { descargarConSesionYCompartir, ErrorDescarga } from '../../../utilidades/documentos';
import { hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { Dibujo } from '../Dibujo';
import type { NombreDibujo } from '../dibujos';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { GrupoCampos } from '../Formulario';
import { AvisoV6 } from '../Listas';
import { BarraOpciones, Interruptor } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { RespuestaPuesta } from '../RespuestaPuesta';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';
import { Apoyo, Seccion } from '../Textos';

const DIBUJO: Record<SeccionExpediente, NombreDibujo> = {
  CONTRATO: 'contrato',
  PAGOS: 'billetes',
  AVISOS_COBRO: 'celular',
  SERVICIOS: 'factura',
  ARREGLOS: 'herramientas',
  ENTREGA: 'camara',
  DESACUERDOS: 'balanza',
  ACUERDOS: 'calendario',
  SOPORTES: 'sobre',
};

type Meses = 'TODO' | 'TRES' | 'DOCE' | 'OTROS';
const MESES: readonly { clave: Meses; etiqueta: string }[] = [
  { clave: 'TODO', etiqueta: 'Todos' },
  { clave: 'TRES', etiqueta: 'Los 3 últimos' },
  { clave: 'DOCE', etiqueta: 'Los 12 últimos' },
  { clave: 'OTROS', etiqueta: 'Escoger' },
];

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que hay en una sección. Con 0 sale en el PDF y dice que no hay nada: aquí también. */
function queTrae(s: VistaPreviaExpediente['secciones'][number], conArchivos: boolean): string {
  if (s.cantidad === 0) return 'No hay nada guardado';
  return [
    cuantos(s.cantidad, 'registro', 'registros'),
    s.fotos > 0 ? cuantos(s.fotos, 'foto', 'fotos') : null,
    conArchivos && s.archivos > 0 ? cuantos(s.archivos, 'archivo', 'archivos') : null,
  ]
    .filter(Boolean)
    .join(', ');
}

export function Expediente({ arriendo }: { arriendo: Arriendo }) {
  const { rol, contratoId, otra, lugar } = arriendo;
  const volver = useVolver(rutaArriendo(arriendo, null));
  const [hoy] = useState(() => hoyBogota());
  const [fuera, setFuera] = useState<ReadonlySet<SeccionExpediente>>(() => new Set());
  const [meses, setMeses] = useState<Meses>('TODO');
  const [desde, setDesde] = useState(`${arriendo.primerMes}-01`);
  const [hasta, setHasta] = useState(hoy);
  const [formato, setFormato] = useState<'pdf' | 'zip'>('pdf');
  const [bajando, setBajando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const control = useRef<AbortController | null>(null);
  // Al salir de la pantalla se deja de esperar.
  useEffect(() => () => control.current?.abort(), []);

  const mes = (dia: string) => dia.slice(0, 7);
  const rango =
    meses === 'TODO'
      ? { desde: null, hasta: null }
      : meses === 'OTROS'
        ? { desde: mes(desde), hasta: mes(hasta) }
        : {
            desde: mes(sumarMeses(`${mes(hoy)}-01`, meses === 'TRES' ? -2 : -11)),
            hasta: mes(hoy),
          };
  const alReves = rango.desde !== null && rango.hasta !== null && rango.desde > rango.hasta;
  // Las secciones se escogen de lo que hay en esos meses; las páginas, de lo escogido.
  const todas = usePreviaDeExpediente(
    rol,
    contratoId,
    alReves ? null : { secciones: null, ...rango },
  );
  const secciones = todas.data?.secciones ?? [];
  const elegidas = secciones.map((s) => s.seccion).filter((s) => !fuera.has(s));
  const filtro: FiltroExpediente = {
    secciones: elegidas.length === secciones.length ? null : elegidas,
    ...rango,
  };
  const escogidas = usePreviaDeExpediente(
    rol,
    contratoId,
    todas.data && elegidas.length > 0 && !alReves ? filtro : null,
  );
  const previa = escogidas.isPlaceholderData ? undefined : escogidas.data;
  const quedan = todas.data?.quedan_por_pedir;

  async function crear() {
    if (control.current) return;
    const mio = new AbortController();
    control.current = mio;
    setBajando(true);
    setMensaje(null);
    try {
      await descargarConSesionYCompartir(
        rutaExpediente(rol, contratoId, formato, filtro),
        `expediente.${formato}`,
        'Todo lo del arriendo',
        {
          tiempo: TIMEOUT_EXPEDIENTE_MS,
          senal: mio.signal,
          unaVez: true,
          ...(formato === 'zip'
            ? { acepta: 'application/zip', mimeType: 'application/zip', uti: 'public.zip-archive' }
            : {}),
        },
      );
    } catch (falla) {
      if (!(falla instanceof ErrorCancelado)) {
        setMensaje(
          falla instanceof ErrorDescarga
            ? 'No pudimos abrir el archivo. Inténtalo de nuevo.'
            : pudoLlegar(falla)
              ? 'No alcanzó a bajar. Puede contar como uno de los de esta hora.'
              : mensajeDeErrorDescarga(falla),
        );
      }
    } finally {
      control.current = null;
      setBajando(false);
      // Cuántos quedan esta hora ya cambió.
      void todas.refetch();
    }
  }

  const cambiar = (s: SeccionExpediente) =>
    setFuera((f) => {
      const nuevo = new Set(f);
      if (!nuevo.delete(s)) nuevo.add(s);
      return nuevo;
    });

  return (
    <Pantalla
      testID="expediente"
      cabecera={
        <CabeceraMomento
          tema="ambarSuave"
          dibujo="carpeta"
          titulo={
            rol === 'arrendador' ? `Todo lo de ${otra} en un PDF` : 'Todo tu arriendo en un PDF'
          }
          bajada={
            previa
              ? `Unas ${cuantos(previa.paginas, 'página', 'páginas')}, en orden de fecha`
              : lugar
          }
          onVolver={volver}
        />
      }
      pie={
        <>
          {mensaje ? <Aviso mensaje={mensaje} /> : null}
          <Boton
            testID="crear-expediente"
            titulo={formato === 'pdf' ? 'Crear el PDF' : 'Crear el ZIP'}
            detalle={
              quedan === undefined
                ? undefined
                : quedan === 0
                  ? 'Ya pediste los de esta hora. Inténtalo más tarde'
                  : `Puedes pedir ${quedan} más en esta hora`
            }
            icono="compartir"
            cargando={bajando}
            tituloCargando="Armándolo…"
            deshabilitado={quedan === undefined || quedan === 0 || elegidas.length === 0 || alReves}
            onPress={() => void crear()}
          />
          {bajando ? (
            <Enlace
              testID="cancelar-expediente"
              titulo="Cancelar"
              onPress={() => control.current?.abort()}
            />
          ) : null}
        </>
      }
    >
      <AvisoSinConexion hayDatos={todas.data !== undefined} />
      {bajando ? (
        <Aviso
          tono="informacion"
          mensaje="Puede tardar hasta tres minutos si hay muchas fotos. No cierres la app."
        />
      ) : null}
      <GrupoCampos>
        <RespuestaPuesta
          testID="respuesta-meses"
          pregunta="Qué meses"
          respuesta={
            rango.desde && rango.hasta && !alReves
              ? rango.desde === rango.hasta
                ? conMayuscula(mesYAnio(`${rango.desde}-01`))
                : `De ${mesYAnio(`${rango.desde}-01`)} a ${mesYAnio(`${rango.hasta}-01`)}`
              : 'Todos'
          }
          conListo={meses === 'OTROS'}
          abierta={alReves}
        >
          {(cerrar) => (
            <>
              <BarraOpciones
                testID="meses"
                rol="radio"
                accessibilityLabel="Qué meses"
                opciones={MESES}
                activa={meses}
                onCambiar={(m) => {
                  setMeses(m);
                  if (m !== 'OTROS') cerrar();
                }}
              />
              {meses === 'OTROS' ? (
                <>
                  <SelectorFecha
                    etiqueta="Desde el mes de"
                    valor={desde}
                    hoy={hoy}
                    maximo={hoy}
                    onCambio={setDesde}
                  />
                  <SelectorFecha
                    etiqueta="Hasta el mes de"
                    valor={hasta}
                    hoy={hoy}
                    maximo={hoy}
                    error={alReves ? 'Tiene que ser después del primero.' : undefined}
                    onCambio={setHasta}
                  />
                  <Apoyo>Cada mes va completo.</Apoyo>
                </>
              ) : null}
            </>
          )}
        </RespuestaPuesta>
        <RespuestaPuesta
          testID="respuesta-formato"
          pregunta="Cómo"
          respuesta={formato === 'pdf' ? 'Un solo PDF' : 'El PDF y los originales, en un ZIP'}
        >
          {(cerrar) => (
            <BarraOpciones
              testID="formato"
              rol="radio"
              accessibilityLabel="Cómo"
              opciones={[
                { clave: 'pdf', etiqueta: 'PDF' },
                { clave: 'zip', etiqueta: 'ZIP con originales' },
              ]}
              activa={formato}
              onCambiar={(f) => {
                setFormato(f);
                cerrar();
              }}
            />
          )}
        </RespuestaPuesta>
      </GrupoCampos>
      <Grupo testID="secciones">
        <Seccion>¿Qué quieres incluir?</Seccion>
        {todas.data === undefined ? (
          todas.isPending ? (
            <Esqueleto filas={5} />
          ) : (
            <ErrorConReintento
              que="lo que hay guardado"
              error={todas.error}
              onReintentar={() => void todas.refetch()}
            />
          )
        ) : (
          secciones.map((s) => (
            <Interruptor
              key={s.seccion}
              testID={`seccion-${s.seccion}`}
              imagen={<Dibujo nombre={DIBUJO[s.seccion] ?? 'carpeta'} tamano={62} />}
              titulo={s.titulo}
              detalle={queTrae(s, formato === 'zip')}
              valor={!fuera.has(s.seccion)}
              deshabilitado={bajando}
              onCambiar={() => cambiar(s.seccion)}
            />
          ))
        )}
        {todas.data && elegidas.length === 0 ? <Aviso mensaje="Deja al menos una cosa." /> : null}
      </Grupo>
      <AvisoV6
        dibujo="balanza"
        titulo="Sirve para mostrar qué pasó"
        texto="En una conciliación o ante un juez. No reemplaza los originales ni a un abogado."
      />
    </Pantalla>
  );
}
