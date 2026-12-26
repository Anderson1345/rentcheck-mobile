// Los arreglos que anota quien vive ahí en «Mi arriendo»: qué pasó, cuándo avisó y cuándo quedó. No le avisa a nadie.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import {
  agregarFotoDeDano,
  anotarDano,
  borrarFotoPropia,
  corregirDano,
  type CuerpoDanoPropio,
  type DanoPropio,
  type MiArriendo,
} from '../../../api/miArriendo';
import type { ArchivoFoto } from '../../../api/inmuebles';
import { useDanosPropios } from '../../../consultas/miArriendo';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useEnvio } from '../../../consultas/useEnvio';
import { sumarMeses } from '../../../contratos/fechasContrato';
import { dibujoDeArreglo } from '../../../mantenimiento/presentacion';
import { BorradorIdempotente } from '../../../utilidades/borradorIdempotente';
import { useFotoLista } from '../../../utilidades/useFotoLista';
import { diaDeNegocio, formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { confirmarAccion } from '../../contratos/AccionesContrato';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { OpcionesFoto } from '../../inmuebles/OpcionesFoto';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { enDosLineas } from '../arreglos/FilaDeArreglo';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { FotosPorZona, textoFotos } from '../contratos/FotosPorZona';
import { ErrorConReintento } from '../ErrorConReintento';
import { EstadoVacio } from '../EstadoVacio';
import { Esqueleto } from '../Esqueleto';
import { Formulario, GrupoCampos } from '../Formulario';
import { Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo } from '../Textos';
import { QuienLoVe } from './ConPropio';
import { rutaPropia } from './rutas';

const MAXIMO_FOTOS = 5;

const comoVaElDano = (d: DanoPropio) =>
  [
    d.arreglado_el
      ? `Quedó el ${formatearFechaLarga(d.arreglado_el)}`
      : d.avisado_el
        ? `Lo avisaste el ${formatearFechaLarga(d.avisado_el)}`
        : 'Sin decir cuándo avisaste',
    d.fotos.length > 0 ? textoFotos(d.fotos.length) : null,
  ]
    .filter(Boolean)
    .join('\n');

export function DanosPropios({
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
  const consulta = useDanosPropios(a.id);
  useRefrescarAlEnfocar(consulta);
  const danos = consulta.data;
  return (
    <Pantalla
      testID="danos-propios"
      enPestana={raiz !== undefined}
      refrescando={refrescando}
      onRefrescar={onRefrescar}
      cabecera={
        <CabeceraMomento
          tema="durazno"
          dibujo="herramientas"
          raiz={raiz}
          onVolver={raiz === undefined ? volver : undefined}
          titulo={raiz === undefined ? 'Arreglos' : a.lugar}
          bajada="Lo que se dañó y cuándo avisaste"
        />
      }
      pie={
        a.estado === 'ACTIVO' ? (
          <Boton
            testID="anotar-dano"
            icono="mas"
            titulo="Anotar un daño"
            onPress={() => router.push(rutaPropia(a.id, 'dano'))}
          />
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos={danos !== undefined} />
      <QuienLoVe arriendo={a} />
      {danos === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento
            que="lo que anotaste"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )
      ) : danos.length === 0 ? (
        <EstadoVacio
          dibujo="herramientas"
          titulo="No has anotado ninguno"
          detalle="Anota lo que se dañe, con fotos y el día en que avisaste."
        />
      ) : (
        <Grupo>
          {danos.map((d) => (
            <Fila
              key={d.id}
              testID={`dano-${d.id}`}
              dibujo={dibujoDeArreglo(d.que_paso)}
              titulo={enDosLineas(d.que_paso)}
              detalle={comoVaElDano(d)}
              tono={d.arreglado_el ? 'verde' : 'apoyo'}
              onPress={() => router.push(rutaPropia(a.id, 'dano', { danoId: d.id }))}
            />
          ))}
        </Grupo>
      )}
    </Pantalla>
  );
}

export function UnDano({ arriendo: a, danoId }: { arriendo: MiArriendo; danoId?: string }) {
  const volver = useVolver(rutaPropia(a.id, 'danos'));
  const consulta = useDanosPropios(a.id);
  // El que se acaba de anotar: sigue aquí para ponerle fotos.
  const [nuevo, setNuevo] = useState<DanoPropio | null>(null);
  const id = danoId ?? nuevo?.id;
  const dano = id ? (consulta.data?.find((d) => d.id === id) ?? nuevo) : null;
  if (danoId && !dano) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Un arreglo" onVolver={volver} />}>
        {consulta.data ? (
          <EstadoVacio dibujo="herramientas" titulo="No encontramos lo que anotaste" />
        ) : consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento
            que="lo que anotaste"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )}
      </Pantalla>
    );
  }
  return (
    <Dano
      key={dano?.id ?? 'nuevo'}
      arriendo={a}
      dano={dano ?? null}
      recienAnotado={nuevo !== null}
      onAnotado={setNuevo}
      renovar={() => void consulta.refetch({ cancelRefetch: false })}
    />
  );
}

function Dano({
  arriendo: a,
  dano,
  recienAnotado,
  onAnotado,
  renovar,
}: {
  arriendo: MiArriendo;
  dano: DanoPropio | null;
  recienAnotado: boolean;
  onAnotado: (dano: DanoPropio) => void;
  renovar: () => void;
}) {
  const router = useRouter();
  const envio = useEnvio('inquilino');
  const [borrador] = useState(() => new BorradorIdempotente());
  const [hoy] = useState(() => hoyBogota());
  const [quePaso, setQuePaso] = useState(dano?.que_paso ?? '');
  const [avisado, setAvisado] = useState(dano?.avisado_el ? diaDeNegocio(dano.avisado_el) : '');
  const [como, setComo] = useState(dano?.avisado_como ?? '');
  const [arreglado, setArreglado] = useState(
    dano?.arreglado_el ? diaDeNegocio(dano.arreglado_el) : '',
  );
  const [error, setError] = useState<string | undefined>();
  const cerrado = a.estado !== 'ACTIVO';
  const minimo = sumarMeses(`${a.desde.slice(0, 7)}-01`, -12);

  function guardar() {
    if (cerrado) return router.back();
    if (!quePaso.trim()) return setError('Cuenta qué pasó.');
    const cuerpo: CuerpoDanoPropio = {
      que_paso: quePaso.trim(),
      ...(avisado ? { avisado_el: avisado } : {}),
      ...(avisado && (como.trim() || dano?.avisado_como) ? { avisado_como: como.trim() } : {}),
      ...(arreglado ? { arreglado_el: arreglado } : {}),
    };
    if (dano) {
      return void envio.enviar(() => corregirDano(a.id, dano.id, cuerpo), {
        alExito: () => router.back(),
      });
    }
    const clave = borrador.claveParaEnvio([a.id, JSON.stringify(cuerpo)], null);
    return void envio.enviar(() => anotarDano(a.id, cuerpo, clave), { alExito: onAnotado });
  }

  return (
    <Formulario
      titulo={dano ? 'Lo que se dañó' : '¿Qué se dañó?'}
      bajada="No le avisa a nadie: es para ti"
      respaldo={rutaPropia(a.id, 'danos')}
      accion={{
        titulo: cerrado ? 'Volver' : recienAnotado ? 'Listo' : 'Guardar',
        onPress: guardar,
      }}
      enviando={envio.enviando}
      error={envio.error}
    >
      {recienAnotado ? (
        <Aviso tono="exito" mensaje="Quedó anotado. Ahora puedes ponerle fotos." />
      ) : null}
      <CampoTexto
        etiqueta="¿Qué pasó?"
        valor={quePaso}
        onCambio={(t) => {
          setQuePaso(t);
          setError(undefined);
        }}
        error={error}
        editable={!cerrado}
        multiline
        maxLength={1000}
      />
      <GrupoCampos>
        <SelectorFecha
          etiqueta="¿Qué día avisaste? (opcional)"
          valor={avisado}
          hoy={hoy}
          minimo={minimo}
          maximo={hoy}
          onCambio={setAvisado}
        />
        {/* Una fecha que ya se guardó se cambia, pero el servidor no la quita. */}
        {avisado && !dano?.avisado_el ? (
          <Enlace alInicio titulo="Quitar esa fecha" onPress={() => setAvisado('')} />
        ) : null}
        {avisado ? (
          <CampoTexto
            etiqueta="¿Cómo le avisaste? (opcional)"
            valor={como}
            onCambio={setComo}
            placeholder="Por WhatsApp, en persona…"
            maxLength={80}
          />
        ) : null}
        <SelectorFecha
          etiqueta="¿Qué día quedó arreglado? (opcional)"
          valor={arreglado}
          hoy={hoy}
          minimo={avisado || minimo}
          maximo={hoy}
          onCambio={setArreglado}
        />
        {arreglado && !dano?.arreglado_el ? (
          <Enlace alInicio titulo="Quitar esa fecha" onPress={() => setArreglado('')} />
        ) : null}
      </GrupoCampos>
      {dano ? (
        <FotosDelDano arriendoId={a.id} dano={dano} cerrado={cerrado} renovar={renovar} />
      ) : (
        <Apoyo>Después de guardarlo le puedes poner hasta 5 fotos.</Apoyo>
      )}
    </Formulario>
  );
}

function FotosDelDano({
  arriendoId,
  dano,
  cerrado,
  renovar,
}: {
  arriendoId: string;
  dano: DanoPropio;
  cerrado: boolean;
  renovar: () => void;
}) {
  const envio = useEnvio('inquilino');
  const [borrador] = useState(() => new BorradorIdempotente());
  const fotoLista = useFotoLista();
  const [ultima, setUltima] = useState<ArchivoFoto | null>(null);
  const subir = (archivo: ArchivoFoto) => {
    setUltima(archivo);
    void envio.enviar(
      async () =>
        agregarFotoDeDano(
          arriendoId,
          dano.id,
          await fotoLista(archivo),
          borrador.claveParaEnvio([dano.id], archivo.uri),
        ),
      {
        alExito: () => {
          borrador.reiniciar();
          setUltima(null);
          renovar();
        },
      },
    );
  };
  return (
    <GrupoCampos titulo="Fotos">
      <FotosPorZona
        fotos={dano.fotos.map((f) => ({
          id: f.id,
          zona: 'Del daño',
          creado_en: f.subida_en,
          foto_url: f.foto_url,
        }))}
        onRenovar={renovar}
        onQuitar={
          cerrado
            ? undefined
            : ({ id }) =>
                confirmarAccion(
                  '¿Quitar esta foto?',
                  'Se borra y no se puede recuperar.',
                  'Quitarla',
                  () =>
                    void envio.enviar(() => borrarFotoPropia(arriendoId, id), { alExito: renovar }),
                )
        }
      />
      {envio.error ? <Aviso mensaje={envio.error} /> : null}
      {envio.error && ultima ? (
        <Enlace alInicio titulo="Probar otra vez" onPress={() => subir(ultima)} />
      ) : null}
      {envio.enviando ? <Aviso tono="informacion" mensaje="Guardando…" /> : null}
      {cerrado || dano.fotos.length >= MAXIMO_FOTOS ? null : (
        <OpcionesFoto deshabilitado={envio.enviando} onElegida={subir} />
      )}
    </GrupoCampos>
  );
}
