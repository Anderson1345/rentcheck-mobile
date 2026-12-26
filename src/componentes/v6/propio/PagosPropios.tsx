// Los meses que anotó quien vive ahí, y los pagos de cada uno. Un mes sin nada dice «Sin anotar», con la ventana oscura.
import { useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import {
  anotarPagoPropio,
  anularPagoPropio,
  type MiArriendo,
  obtenerFotoDePago,
  type PagoPropio,
} from '../../../api/miArriendo';
import { useEnvio } from '../../../consultas/useEnvio';
import {
  comoVaElPago,
  medioDe,
  quienArrienda,
  TEXTO_VENTANA_PROPIA,
  ventanasPropias,
} from '../../../miArriendo/textos';
import { sumarMeses } from '../../../contratos/fechasContrato';
import { conMayuscula, mesDelPeriodo } from '../../../pagos/presentacion';
import { BorradorIdempotente } from '../../../utilidades/borradorIdempotente';
import type { Comprobante } from '../../../utilidades/comprobante';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { CampoDinero } from '../../CampoDinero';
import { CampoTexto } from '../../CampoTexto';
import { confirmarAccion } from '../../contratos/AccionesContrato';
import { useVolver } from '../../navegacion/useVolver';
import { SelectorComprobante } from '../../pagos/SelectorComprobante';
import { Enlace } from '../Acciones';
import { useArchivoFirmado } from '../ArchivoFirmado';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { Fachada, LeyendaVentanas } from '../Escena';
import { Formulario, GrupoCampos } from '../Formulario';
import { AvisoV6, Fila } from '../Listas';
import { BarraOpciones, Opciones } from '../Opciones';
import { CampoCuando, type Cuando, fechaDeCuando } from '../pagos/CamposDePago';
import { Grupo, Pantalla } from '../Pantalla';
import { RespuestaPuesta } from '../RespuestaPuesta';
import { Apoyo, Cuerpo } from '../Textos';
import { VerMas } from '../VerMas';
import { QuienLoVe } from './ConPropio';
import { rutaPropia } from './rutas';

const MESES_A_LA_VISTA = 12;

const nombreDeMes = (mes: string) => conMayuscula(mesDelPeriodo(`${mes}-01`));

/** `raiz`: en la pestaña Mis pagos; sin él, una pantalla con «Volver». */
export function PagosPropios({
  arriendo: a,
  raiz,
  refrescando,
  onRefrescar,
}: {
  arriendo: MiArriendo;
  raiz?: string;
  refrescando?: boolean;
  onRefrescar?: () => void;
}) {
  const router = useRouter();
  const volver = useVolver(rutaPropia(a.id));
  const [todos, setTodos] = useState(false);
  const ventanas = ventanasPropias(a.meses);
  const ocultos = todos ? 0 : Math.max(0, ventanas.length - MESES_A_LA_VISTA);
  const sinAnotar = a.meses.filter((m) => m.estado === 'SIN_ANOTAR').length;
  return (
    <Pantalla
      testID="pagos-propios"
      enPestana={raiz !== undefined}
      refrescando={refrescando}
      onRefrescar={onRefrescar}
      cabecera={
        <CabeceraMomento
          tema="cielo"
          recta
          raiz={raiz}
          onVolver={raiz === undefined ? volver : undefined}
          titulo={a.lugar}
          bajada={
            sinAnotar === 0
              ? 'Tienes todos los meses anotados'
              : sinAnotar === 1
                ? 'Hay 1 mes sin anotar'
                : `Hay ${sinAnotar} meses sin anotar`
          }
        >
          <Fachada
            textos={TEXTO_VENTANA_PROPIA}
            ventanas={ventanas.slice(ocultos)}
            onElegir={(mes) => router.push(rutaPropia(a.id, 'mes', { mes }))}
          />
        </CabeceraMomento>
      }
      pie={
        a.estado === 'ACTIVO' ? (
          <Boton
            testID="anotar-pago-propio"
            icono="mas"
            titulo="Anotar un pago"
            onPress={() => router.push(rutaPropia(a.id, 'pago'))}
          />
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos />
      <Grupo>
        <LeyendaVentanas textos={TEXTO_VENTANA_PROPIA} clases={['pago', 'futuro']} />
        {ocultos > 0 ? (
          <Enlace titulo="Ver meses anteriores" onPress={() => setTodos(true)} />
        ) : null}
      </Grupo>
      <QuienLoVe arriendo={a} />
    </Pantalla>
  );
}

export function MesPropioPantalla({ arriendo: a, mes }: { arriendo: MiArriendo; mes: string }) {
  const router = useRouter();
  const volver = useVolver(rutaPropia(a.id, 'pagos'));
  const suyos = a.pagos.filter((p) => p.mes.slice(0, 7) === mes);
  const vigentes = suyos.filter((p) => !p.anulado_en);
  const anulados = suyos.filter((p) => p.anulado_en);
  const cerrado = a.estado !== 'ACTIVO';
  // Lo suma el servidor.
  const cuanto = a.meses.find((m) => m.mes === mes)?.anotado_centavos;
  return (
    <Pantalla
      testID="mes-propio"
      cabecera={
        <CabeceraTitulo
          titulo={`${nombreDeMes(mes)} de ${mes.slice(0, 4)}`}
          bajada={
            vigentes.length === 0
              ? 'Sin anotar'
              : cuanto === undefined
                ? undefined
                : `Anotaste ${centavosAPesosTexto(cuanto)}`
          }
          onVolver={volver}
        />
      }
      pie={
        cerrado ? undefined : (
          <Boton
            testID="anotar-de-ese-mes"
            titulo={vigentes.length === 0 ? 'Anotar que pagué' : 'Anotar otro pago'}
            onPress={() => router.push(rutaPropia(a.id, 'pago', { mes }))}
          />
        )
      }
    >
      <QuienLoVe arriendo={a} />
      {vigentes.length === 0 ? <Cuerpo>No has anotado nada de este mes.</Cuerpo> : null}
      {vigentes.map((p) => (
        <UnPago key={p.id} arriendoId={a.id} pago={p} cerrado={cerrado} />
      ))}
      {anulados.length > 0 ? (
        <VerMas testID="ver-anulados" titulo={`Ver los anulados (${anulados.length})`}>
          {anulados.map((p) => (
            <UnPago key={p.id} arriendoId={a.id} pago={p} cerrado />
          ))}
        </VerMas>
      ) : null}
    </Pantalla>
  );
}

function UnPago({
  arriendoId,
  pago: p,
  cerrado,
}: {
  arriendoId: string;
  pago: PagoPropio;
  cerrado: boolean;
}) {
  const envio = useEnvio('inquilino');
  const { abrir, trabajando, vista } = useArchivoFirmado({
    descripcion: 'La foto de tu pago',
    nombre: 'pago-anotado',
    obtenerFresco: async () => ({
      url: (await obtenerFotoDePago(arriendoId, p.id)).foto_url,
      tipo: 'IMAGEN',
    }),
  });
  return (
    <Grupo testID={`pago-propio-${p.id}`}>
      <Fila
        dibujo="billetes"
        titulo={centavosAPesosTexto(p.valor_centavos)}
        detalle={[
          `El ${formatearFechaLarga(p.fecha)}, ${medioDe(p.medio)}`,
          comoVaElPago(p),
        ].join('\n')}
      />
      {p.nota ? <Cuerpo>{`«${p.nota}»`}</Cuerpo> : null}
      {p.con_foto ? (
        <Enlace
          alInicio
          testID={`foto-${p.id}`}
          titulo={trabajando ? 'Abriendo…' : 'Ver la foto'}
          onPress={abrir}
        />
      ) : null}
      {vista}
      {envio.error ? <Aviso mensaje={envio.error} /> : null}
      {cerrado || p.pago_id ? null : (
        <Enlace
          alInicio
          testID={`anular-${p.id}`}
          titulo={envio.enviando ? 'Anulando…' : 'Está mal: anularlo'}
          deshabilitado={envio.enviando}
          onPress={() =>
            confirmarAccion(
              '¿Anular esta anotación?',
              'No se borra: queda como anulada. Después puedes anotarla bien.',
              'Anularla',
              () => void envio.enviar(() => anularPagoPropio(arriendoId, p.id)),
            )
          }
        />
      )}
    </Grupo>
  );
}

const MEDIOS = (['EFECTIVO', 'TRANSFERENCIA', 'OTRO'] as const).map((clave) => ({
  clave,
  etiqueta: { EFECTIVO: 'Efectivo', TRANSFERENCIA: 'Transferencia', OTRO: 'Otro' }[clave],
}));

export function AnotarPagoPropio({
  arriendo: a,
  mes: pedido,
}: {
  arriendo: MiArriendo;
  mes?: string;
}) {
  const router = useRouter();
  const envio = useEnvio('inquilino');
  const [borrador] = useState(() => new BorradorIdempotente());
  const [hoy] = useState(() => hoyBogota());
  // Sin decir cuál, el más viejo sin anotar; si están todos, el de ahora.
  const [mes, setMes] = useState(
    () =>
      pedido ??
      [...a.meses].reverse().find((m) => m.estado === 'SIN_ANOTAR')?.mes ??
      a.meses[0]?.mes ??
      hoy.slice(0, 7),
  );
  const [valor, setValor] = useState<number | null>(a.valor_centavos);
  const [cuando, setCuando] = useState<Cuando>('HOY');
  const [otroDia, setOtroDia] = useState(hoy);
  const [medio, setMedio] = useState<(typeof MEDIOS)[number]['clave'] | null>(null);
  const [foto, setFoto] = useState<Comprobante | null>(null);
  const [nota, setNota] = useState('');
  const [errores, setErrores] = useState<{ valor?: string; medio?: string }>({});
  const quien = quienArrienda(a.nombre_arrendador);
  const conAnio = a.meses.length > 12;

  function guardar() {
    const nuevos = {
      ...(valor !== null && valor > 0 ? {} : { valor: 'Escribe cuánto pagaste.' }),
      ...(medio ? {} : { medio: 'Escoge cómo pagaste.' }),
    };
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0 || valor === null || !medio) return;
    const cuerpo = {
      mes,
      valor_centavos: valor,
      fecha: fechaDeCuando(cuando, hoy, otroDia),
      medio,
      ...(nota.trim() ? { nota: nota.trim() } : {}),
    };
    const clave = borrador.claveParaEnvio([a.id, JSON.stringify(cuerpo)], foto?.uri ?? null);
    void envio.enviar(() => anotarPagoPropio(a.id, cuerpo, foto, clave), {
      alExito: () => router.back(),
    });
  }

  let error: ReactNode = null;
  if (errores.medio) error = <Aviso mensaje={errores.medio} />;
  return (
    <Formulario
      titulo="Anota tu pago"
      bajada={a.lugar}
      respaldo={rutaPropia(a.id)}
      accion={{ titulo: 'Guardar', onPress: guardar }}
      enviando={envio.enviando}
      error={envio.error}
    >
      <CampoDinero
        grande
        etiqueta="¿Cuánto pagaste?"
        valorCentavos={valor}
        onCambio={(v) => {
          setValor(v);
          setErrores((e) => ({ ...e, valor: undefined }));
        }}
        error={errores.valor}
      />
      <GrupoCampos>
        <RespuestaPuesta
          testID="respuesta-mes"
          pregunta="Es el pago de"
          respuesta={`${nombreDeMes(mes)} de ${mes.slice(0, 4)}`}
        >
          {(cerrar) => (
            <Opciones
              testID="mes"
              accessibilityLabel="Es el pago de"
              opciones={a.meses.map((m) => ({
                clave: m.mes,
                etiqueta: conAnio
                  ? `${mesDelPeriodo(`${m.mes}-01`)} ${m.mes.slice(0, 4)}`
                  : mesDelPeriodo(`${m.mes}-01`),
              }))}
              elegida={mes}
              onElegir={(m) => {
                setMes(m);
                cerrar();
              }}
            />
          )}
        </RespuestaPuesta>
        <CampoCuando
          pregunta="Lo pagaste"
          cuando={cuando}
          onCuando={setCuando}
          otroDia={otroDia}
          onOtroDia={setOtroDia}
          hoy={hoy}
          minimo={sumarMeses(`${a.desde.slice(0, 7)}-01`, -2)}
        />
      </GrupoCampos>
      <GrupoCampos titulo="¿Cómo?">
        <BarraOpciones
          testID="medio"
          rol="radio"
          accessibilityLabel="Cómo pagaste"
          opciones={MEDIOS}
          activa={medio}
          onCambiar={(m) => {
            setMedio(m);
            setErrores((e) => ({ ...e, medio: undefined }));
          }}
        />
        {error}
      </GrupoCampos>
      <GrupoCampos titulo="Guarda una prueba (opcional)">
        <SelectorComprobante soloFoto que="pago" valor={foto} onCambio={setFoto} />
      </GrupoCampos>
      <CampoTexto
        etiqueta="Una nota para ti (opcional)"
        valor={nota}
        onCambio={setNota}
        multiline
        maxLength={300}
      />
      <AvisoV6
        dibujo="candado"
        titulo="Es tu anotación"
        texto={`Si después ${quien} entra con su cuenta y acepta este pago, sale el recibo.`}
      />
      <Apoyo>La foto y la nota no se comparten con nadie.</Apoyo>
    </Formulario>
  );
}
