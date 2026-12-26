// Quien arrienda abre lo que le mandó quien vive ahí: lo mira, marca qué pagos recibió, revisa los datos y lo envía. No
// se crea nada hasta que esa persona diga que sí. El código y lo escrito viven solo en memoria.
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorApi } from '../../../api/cliente';
import { esCodigo, mensajeDeErrorEnvio } from '../../../api/errores';
import {
  abrirInvitacion,
  type InvitacionAbierta,
  tomarInvitacion,
} from '../../../api/invitaciones';
import { useContratos } from '../../../consultas/contratos';
import { useInmuebles } from '../../../consultas/inmuebles';
import { useEnvio } from '../../../consultas/useEnvio';
import type { DatosExistente } from '../../../existente/reglas';
import { cuentasDesde, textoAcuerdo } from '../../../existente/reglas';
import {
  codigoDeInvitacion,
  cuerpoTomar,
  datosDeInvitacion,
  pagosPorFuera,
  PASO_DE_INVITACION,
} from '../../../invitacion/reglas';
import { dibujoDeArreglo } from '../../../mantenimiento/presentacion';
import { medioDe } from '../../../miArriendo/textos';
import { conMayuscula, mesDelPeriodo, mesesDe } from '../../../pagos/presentacion';
import { useSesion } from '../../../sesion/SesionProvider';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { confirmarAccion } from '../../contratos/AccionesContrato';
import { useAtrasDelTelefono } from '../../navegacion/useAtrasDelTelefono';
import { useVolver } from '../../navegacion/useVolver';
import { usePegarCodigo } from '../acceso/usePegarCodigo';
import { Enlace } from '../Acciones';
import { enDosLineas } from '../arreglos/FilaDeArreglo';
import { Boton } from '../Boton';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { FotosPorZona } from '../contratos/FotosPorZona';
import { LineaResultado, ResultadoAccion } from '../contratos/ResultadoAccion';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { RegistrarArriendo } from '../existente/RegistrarArriendo';
import { AvisoV6, Fila, Pasos } from '../Listas';
import { Casilla } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { VerMas } from '../VerMas';

type Momento = 'PEGAR' | 'MIRAR' | 'DATOS' | 'REVISAR' | 'ESPERAR';

const mesDe = (mes: string) => mesDelPeriodo(`${mes.slice(0, 7)}-01`);

function Atras({ alTocar }: { alTocar: () => void }) {
  useAtrasDelTelefono(alTocar);
  return null;
}

export function TomarInvitacion() {
  const [momento, setMomento] = useState<Momento>('PEGAR');
  const [codigo, setCodigo] = useState('');
  const [invitacion, setInvitacion] = useState<InvitacionAbierta | null>(null);
  const [recibidos, setRecibidos] = useState<ReadonlySet<string>>(() => new Set());
  const [datos, setDatos] = useState<DatosExistente | null>(null);
  /** A dónde volver en el formulario, y por qué. */
  const [corregir, setCorregir] = useState<{ paso: number; error: string | null }>({
    paso: 0,
    error: null,
  });
  const [errorPagos, setErrorPagos] = useState<string | null>(null);

  /** Lo marcado y lo escrito viven solo aquí: dejarlo todo pregunta antes. */
  function dejar() {
    const salir = () => setMomento('PEGAR');
    const intacta =
      recibidos.size === 0 &&
      invitacion !== null &&
      JSON.stringify(datos) === JSON.stringify(datosDeInvitacion(invitacion));
    if (intacta) salir();
    else {
      confirmarAccion(
        '¿Dejar esta invitación?',
        'Se pierde lo que marcaste y escribiste.',
        'Dejarla',
        salir,
      );
    }
  }

  if (momento === 'PEGAR' || !invitacion || !datos) {
    return (
      <Pegar
        onAbierta={(suyo, abierta) => {
          setCodigo(suyo);
          setInvitacion(abierta);
          setRecibidos(new Set());
          setErrorPagos(null);
          setDatos(datosDeInvitacion(abierta));
          setMomento('MIRAR');
        }}
      />
    );
  }
  switch (momento) {
    case 'MIRAR':
      return (
        <Mirar
          invitacion={invitacion}
          recibidos={recibidos}
          onRecibidos={(ids) => {
            setErrorPagos(null);
            setRecibidos(ids);
          }}
          error={errorPagos}
          onVolver={dejar}
          onSeguir={() => {
            setErrorPagos(null);
            setCorregir({ paso: 0, error: null });
            setMomento('DATOS');
          }}
          renovar={async () => setInvitacion(await abrirInvitacion(codigo))}
        />
      );
    case 'DATOS':
      return (
        <Datos
          invitacion={invitacion}
          recibidos={recibidos}
          datos={datos}
          corregir={corregir}
          onVolver={(escritos) => {
            if (escritos) setDatos(escritos);
            setMomento('MIRAR');
          }}
          onRevisar={(nuevos) => {
            setDatos(nuevos);
            setMomento('REVISAR');
          }}
        />
      );
    case 'REVISAR':
      return (
        <Revisar
          invitacion={invitacion}
          codigo={codigo}
          recibidos={recibidos}
          datos={datos}
          onCorregir={(paso, error) => {
            setCorregir({ paso, error });
            setMomento('DATOS');
          }}
          onPagos={(error) => {
            setErrorPagos(error);
            setMomento('MIRAR');
          }}
          onEnviada={() => setMomento('ESPERAR')}
          renovar={async () => {
            const nueva = await abrirInvitacion(codigo);
            const quedan = new Set(nueva.pagos.map((p) => p.id));
            setInvitacion(nueva);
            setRecibidos((antes) => new Set([...antes].filter((id) => quedan.has(id))));
          }}
        />
      );
    default:
      return (
        <Esperar
          nombre={invitacion.inquilino}
          pagos={recibidos.size}
          onCorregir={() => setMomento('REVISAR')}
        />
      );
  }
}

function Pegar({
  onAbierta,
}: {
  onAbierta: (codigo: string, invitacion: InvitacionAbierta) => void;
}) {
  const router = useRouter();
  const volver = useVolver('/contrato/ya-vive' as Href);
  const envio = useEnvio('arrendador');
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | undefined>();
  const escribir = (nuevo: string) => {
    anotarCambio();
    setTexto(nuevo);
    setError(undefined);
    envio.setError(null);
  };
  const { pegar, anotarCambio } = usePegarCodigo({ alPegar: escribir, alFallar: setError });

  function abrir() {
    const codigo = codigoDeInvitacion(texto);
    if (!codigo) {
      setError('Pega el enlace completo o el código que te mandaron.');
      return;
    }
    anotarCambio();
    void envio.enviar(() => abrirInvitacion(codigo), {
      alExito: (abierta) => onAbierta(codigo, abierta),
    });
  }

  return (
    <Pantalla
      testID="pegar-invitacion"
      cabecera={
        <CabeceraMomento
          tema="menta"
          dibujo="sobre"
          titulo="Abre la invitación"
          bajada="Te la mandó quien vive en tu lugar"
          onVolver={volver}
        />
      }
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <Boton
            testID="abrir-invitacion"
            titulo="Abrirla"
            cargando={envio.enviando}
            tituloCargando="Abriendo…"
            onPress={abrir}
          />
        </>
      }
    >
      <CampoTexto
        etiqueta="El enlace o el código"
        valor={texto}
        onCambio={escribir}
        error={error}
        autoCapitalize="none"
        multiline
        maxLength={1000}
      />
      <Boton
        testID="pegar"
        variante="secundario"
        icono="copiar"
        titulo="Pegar"
        onPress={() => void pegar()}
      />
      <Apoyo>Abrirla no compromete a nada: primero ves lo que te compartieron.</Apoyo>
      <Enlace
        testID="ver-tomadas"
        titulo="Ver las que ya tomaste"
        onPress={() => router.push('/invitaciones' as Href)}
      />
    </Pantalla>
  );
}

function Mirar({
  invitacion: i,
  recibidos,
  onRecibidos,
  error,
  onVolver,
  onSeguir,
  renovar,
}: {
  invitacion: InvitacionAbierta;
  recibidos: ReadonlySet<string>;
  onRecibidos: (ids: ReadonlySet<string>) => void;
  /** Algo de los pagos que el servidor no aceptó. */
  error: string | null;
  onVolver: () => void;
  onSeguir: () => void;
  /** Las fotos se piden otra vez: sus direcciones caducan. */
  renovar: () => Promise<void>;
}) {
  useAtrasDelTelefono(onVolver);
  const conAnio = new Set(i.pagos.map((p) => p.mes.slice(0, 4))).size > 1;
  const cambiar = (id: string) => {
    const nuevo = new Set(recibidos);
    if (!nuevo.delete(id)) nuevo.add(id);
    onRecibidos(nuevo);
  };
  const todos = i.pagos.length > 0 && recibidos.size === i.pagos.length;
  return (
    <Pantalla
      testID="mirar-invitacion"
      cabecera={
        <CabeceraMomento
          tema="menta"
          dibujo="sobre"
          titulo={`${i.inquilino} te invitó a llevar su arriendo`}
          bajada={`«${i.lugar}», ${centavosAPesosTexto(i.para_llenar.canon_centavos)} cada mes`}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          {error ? <Aviso mensaje={error} /> : null}
          <Boton
            testID="seguir-invitacion"
            titulo="Seguir"
            detalle={
              i.pagos.length === 0
                ? undefined
                : recibidos.size === 0
                  ? 'No marcaste ningún pago'
                  : `Marcaste ${recibidos.size} de ${i.pagos.length}`
            }
            onPress={onSeguir}
          />
        </>
      }
    >
      <Grupo testID="pagos-compartidos">
        <Seccion>¿Cuáles de estos pagos recibiste?</Seccion>
        {i.pagos.length === 0 ? <Cuerpo>{`${i.inquilino} no ha anotado pagos.`}</Cuerpo> : null}
        {i.pagos.map((p) => (
          <Casilla
            key={p.id}
            testID={`recibi-${p.id}`}
            titulo={`${conMayuscula(mesDe(p.mes))}${conAnio ? ` de ${p.mes.slice(0, 4)}` : ''}, ${centavosAPesosTexto(p.valor_centavos)}`}
            detalle={[
              `El ${formatearFechaLarga(p.fecha)}, ${medioDe(p.medio)}`,
              p.desde_el_enlace === 'MARCADO' ? 'Se marcó desde el enlace' : null,
            ]
              .filter(Boolean)
              .join('. ')}
            valor={recibidos.has(p.id)}
            onCambiar={() => cambiar(p.id)}
          />
        ))}
        {i.pagos.length > 1 ? (
          <Enlace
            alInicio
            testID="recibi-todos"
            titulo={todos ? 'No marcar ninguno' : 'Los recibí todos'}
            onPress={() => onRecibidos(todos ? new Set() : new Set(i.pagos.map((p) => p.id)))}
          />
        ) : null}
        <Apoyo>
          Si {i.inquilino} dice que sí, los que marques quedan con recibo a tu nombre. Los que no,
          no entran a las cuentas.
        </Apoyo>
      </Grupo>
      {i.fotos && i.fotos.length > 0 ? (
        <VerMas testID="ver-fotos" titulo={`Ver las fotos del lugar (${i.fotos.length})`}>
          <FotosPorZona
            fotos={i.fotos.map((f) => ({
              id: f.id,
              zona: f.espacio ?? 'Otra',
              creado_en: f.subida_en,
              foto_url: f.foto_url,
            }))}
            onRenovar={() => void renovar().catch(() => undefined)}
          />
        </VerMas>
      ) : null}
      {i.danos && i.danos.length > 0 ? (
        <VerMas testID="ver-danos" titulo={`Ver los arreglos (${i.danos.length})`}>
          {i.danos.map((d) => (
            <Grupo key={d.id}>
              <Fila
                dibujo={dibujoDeArreglo(d.que_paso)}
                titulo={enDosLineas(d.que_paso)}
                detalle={
                  d.arreglado_el
                    ? `Quedó el ${formatearFechaLarga(d.arreglado_el)}`
                    : d.avisado_el
                      ? `Dice que avisó el ${formatearFechaLarga(d.avisado_el)}`
                      : undefined
                }
              />
              <FotosPorZona
                fotos={d.fotos.map((f) => ({
                  id: f.id,
                  zona: 'Del daño',
                  creado_en: f.subida_en,
                  foto_url: f.foto_url,
                }))}
                onRenovar={() => void renovar().catch(() => undefined)}
              />
            </Grupo>
          ))}
        </VerMas>
      ) : null}
    </Pantalla>
  );
}

function Datos({
  invitacion,
  recibidos,
  datos,
  corregir,
  onVolver,
  onRevisar,
}: {
  invitacion: InvitacionAbierta;
  recibidos: ReadonlySet<string>;
  datos: DatosExistente;
  corregir: { paso: number; error: string | null };
  /** Con lo escrito, si alcanzó a escribir. */
  onVolver: (escritos?: DatosExistente) => void;
  onRevisar: (datos: DatosExistente) => void;
}) {
  const { usuario } = useSesion();
  const inmuebles = useInmuebles();
  const contratos = useContratos();
  if (inmuebles.data === undefined || contratos.data === undefined) {
    const falla = [inmuebles, contratos].find((q) => q.data === undefined && q.error);
    return (
      <Pantalla
        cabecera={<CabeceraTitulo titulo="¿Quién vive ahí?" onVolver={() => onVolver()} />}
      >
        <Atras alTocar={() => onVolver()} />
        {falla ? (
          <ErrorConReintento
            que="tus inmuebles y contratos"
            error={falla.error}
            onReintentar={() => void Promise.all([inmuebles.refetch(), contratos.refetch()])}
          />
        ) : (
          <Esqueleto filas={4} />
        )}
      </Pantalla>
    );
  }
  return (
    <RegistrarArriendo
      arrendadorId={usuario?.id ?? ''}
      inicial={{ paso: corregir.paso, datos, clave: null }}
      inmuebles={inmuebles.data}
      contratos={contratos.data}
      // Quien vive ahí ya se sabe: es quien invitó.
      inquilinos={[]}
      onSalir={onVolver}
      invitacion={{
        error: corregir.error,
        onRevisar,
        revisarDesde: (d) => {
          const fuera = pagosPorFuera(invitacion, recibidos, d, hoyBogota());
          return fuera.length > 0
            ? `Marcaste ${fuera.length === 1 ? 'el pago' : 'los pagos'} de ${mesesDe(fuera)}: las cuentas tienen que ir desde ese mes o antes.`
            : null;
        },
      }}
    />
  );
}

function Revisar({
  invitacion: i,
  codigo,
  recibidos,
  datos: d,
  onCorregir,
  onPagos,
  onEnviada,
  renovar,
}: {
  invitacion: InvitacionAbierta;
  codigo: string;
  recibidos: ReadonlySet<string>;
  datos: DatosExistente;
  onCorregir: (paso: number, error: string | null) => void;
  onPagos: (error: string | null) => void;
  onEnviada: () => void;
  /** Vuelve a pedir lo compartido y suelta lo que ya no está. */
  renovar: () => Promise<void>;
}) {
  const envio = useEnvio('arrendador');
  useAtrasDelTelefono(() => {
    if (!envio.enviando) onCorregir(2, null);
  });
  const [hoy] = useState(() => hoyBogota());
  const inmuebles = useInmuebles().data ?? [];
  const casa = inmuebles.find((x) => x.unidades?.some((u) => u.id === d.unidadId));
  const unidad = casa?.unidades?.find((u) => u.id === d.unidadId);
  const donde =
    d.lugar === 'MIO'
      ? [unidad?.nombre, casa?.direccion].filter(Boolean).join(', ')
      : [d.lugarNombre, d.direccion, d.ciudad]
          .map((t) => t.trim())
          .filter(Boolean)
          .join(', ');
  const primero = cuentasDesde(d, hoy);
  async function tomar() {
    try {
      return await tomarInvitacion(i.id, cuerpoTomar(d, codigo, [...recibidos], hoy));
    } catch (falla) {
      // Anuló uno de los que se marcaron mientras se escribía: se ven los que quedan, sin perder los datos.
      if (esCodigo(falla, 'PAGO_NO_COMPARTIDO')) await renovar();
      throw falla;
    }
  }
  const enviar = () =>
    void envio.enviar(tomar, {
      alExito: onEnviada,
      atender: (falla) => {
        if (esCodigo(falla, 'PAGO_NO_COMPARTIDO')) {
          onPagos(`${i.inquilino} quitó uno de los pagos que marcaste. Mira los que quedan.`);
          return true;
        }
        // Aquí no es que alguien ya haya pagado: son dos de los que se marcaron.
        if (esCodigo(falla, 'PERIODO_YA_PAGADO')) {
          onPagos('Marcaste dos pagos completos del mismo mes. Deja solo uno.');
          return true;
        }
        const paso =
          falla instanceof ErrorApi && falla.codigo ? PASO_DE_INVITACION[falla.codigo] : undefined;
        if (paso === undefined) return false;
        onCorregir(paso, mensajeDeErrorEnvio(falla, true));
        return true;
      },
    });
  return (
    <Pantalla
      testID="revisar-invitacion"
      cabecera={
        <CabeceraTitulo
          titulo="Revisa los datos"
          bajada={`${i.inquilino} los va a ver antes de decir que sí`}
          onVolver={() => onCorregir(2, null)}
        />
      }
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <Boton
            testID="enviar-invitacion"
            titulo={`Enviárselo a ${i.inquilino}`}
            cargando={envio.enviando}
            tituloCargando="Enviando…"
            onPress={enviar}
          />
        </>
      }
    >
      <Pasos
        sueltos
        pasos={[
          { dibujo: 'casa', cuando: 'Dónde queda', que: donde },
          {
            dibujo: 'cedula',
            cuando: 'Quién vive ahí',
            que: `${d.nombre.trim()}, ${d.telefono.trim()}`,
          },
          {
            dibujo: 'billetes',
            cuando: 'Paga al mes',
            que: `${centavosAPesosTexto(d.canonCentavos ?? 0)}, el día ${d.diaPago}`,
          },
          { dibujo: 'calendario', cuando: 'Empezó', que: formatearFechaLarga(d.inicio) },
          ...(d.fin
            ? [
                {
                  dibujo: 'calendario_ok',
                  cuando: 'Va hasta',
                  que: formatearFechaLarga(d.fin),
                } as const,
              ]
            : []),
          {
            dibujo: 'contrato',
            cuando: 'Cómo lo acordaron',
            que: textoAcuerdo(d.acuerdo) ?? 'De palabra',
          },
          {
            dibujo: 'cuaderno',
            cuando: 'Las cuentas van desde',
            que: `${conMayuscula(mesDelPeriodo(primero))} de ${primero.slice(0, 4)}`,
          },
          ...(d.debe && d.saldoCentavos
            ? [
                {
                  dibujo: 'monedas',
                  cuando: 'Dices que ya debía',
                  que: centavosAPesosTexto(d.saldoCentavos),
                } as const,
              ]
            : []),
          {
            dibujo: 'medalla',
            cuando: 'Pagos que recibiste',
            que: recibidos.size === 0 ? 'Ninguno' : `${recibidos.size} de ${i.pagos.length}`,
          },
        ]}
      />
      <View style={estilos.enlaces}>
        <Boton
          testID="corregir-datos"
          variante="secundario"
          titulo="Corregir los datos"
          onPress={() => onCorregir(0, null)}
        />
        <Enlace testID="corregir-pagos" titulo="Cambiar los pagos" onPress={() => onPagos(null)} />
      </View>
      <AvisoV6
        dibujo="reloj"
        titulo="Todavía no se crea nada"
        texto={`Primero ${i.inquilino} tiene que decir que sí eres quien le arrienda.`}
      />
    </Pantalla>
  );
}

function Esperar({
  nombre,
  pagos,
  onCorregir,
}: {
  nombre: string;
  pagos: number;
  onCorregir: () => void;
}) {
  const router = useRouter();
  return (
    <ResultadoAccion
      dibujo="reloj"
      titulo={`Falta que ${nombre} diga que sí`}
      acciones={
        <>
          <Boton
            testID="invitacion-lista"
            titulo="Listo"
            onPress={() => router.dismissTo('/contratos-arrendador')}
          />
          <Boton
            testID="corregir-enviada"
            variante="secundario"
            titulo="Corregir algo"
            onPress={onCorregir}
          />
        </>
      }
    >
      <LineaResultado>
        {`Le avisamos. Cuando acepte, el arriendo aparece en tus Contratos${
          pagos === 0
            ? '.'
            : ` con ${pagos === 1 ? '1 pago y su recibo' : `${pagos} pagos y sus recibos`}.`
        }`}
      </LineaResultado>
    </ResultadoAccion>
  );
}

const estilos = StyleSheet.create({ enlaces: { gap: 4 } });
