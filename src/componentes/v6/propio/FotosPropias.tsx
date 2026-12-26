// Cómo recibió el lugar quien vive ahí, en «Mi arriendo»: una foto a la vez, por lugar. Quedan con la fecha en que se
// guardaron y se pueden borrar: son solo suyas.
import { useState } from 'react';

import { borrarFotoPropia, guardarFotoPropia, type MiArriendo } from '../../../api/miArriendo';
import type { ArchivoFoto } from '../../../api/inmuebles';
import { useFotosPropias } from '../../../consultas/miArriendo';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useEnvio } from '../../../consultas/useEnvio';
import { validarZona, type ZonaChip } from '../../../contratos/zonas';
import { BorradorIdempotente } from '../../../utilidades/borradorIdempotente';
import { useFotoLista } from '../../../utilidades/useFotoLista';
import { Aviso } from '../../Aviso';
import { confirmarAccion } from '../../contratos/AccionesContrato';
import { OpcionesFoto } from '../../inmuebles/OpcionesFoto';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { CabeceraTitulo } from '../Cabeceras';
import { EscogerZona } from '../contratos/EscogerZona';
import { FotosPorZona, textoFotos } from '../contratos/FotosPorZona';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { QuienLoVe } from './ConPropio';
import { rutaPropia } from './rutas';

const MAXIMO = 60;

export function FotosPropias({ arriendo: a }: { arriendo: MiArriendo }) {
  const volver = useVolver(rutaPropia(a.id));
  const consulta = useFotosPropias(a.id);
  useRefrescarAlEnfocar(consulta);
  const envio = useEnvio('inquilino');
  const [borrador] = useState(() => new BorradorIdempotente());
  const [zona, setZona] = useState<ZonaChip | null>(null);
  const [otra, setOtra] = useState('');
  const [errorZona, setErrorZona] = useState<string | null>(null);
  const fotoLista = useFotoLista();
  const [ultima, setUltima] = useState<{ archivo: ArchivoFoto; espacio: string } | null>(null);
  const fotos = consulta.data ?? [];
  const cerrado = a.estado !== 'ACTIVO';
  const renovar = () => void consulta.refetch({ cancelRefetch: false });

  function espacio(): string | null {
    const resultado = validarZona(zona, otra);
    setErrorZona(resultado.error ?? null);
    return resultado.zona ?? null;
  }

  function subir(archivo: ArchivoFoto, donde = espacio()) {
    if (!donde) return;
    setUltima({ archivo, espacio: donde });
    void envio.enviar(
      async () =>
        guardarFotoPropia(
          a.id,
          donde,
          await fotoLista(archivo),
          borrador.claveParaEnvio([a.id, donde], archivo.uri),
        ),
      {
        alExito: () => {
          borrador.reiniciar();
          setUltima(null);
        },
      },
    );
  }

  return (
    <Pantalla
      testID="fotos-propias"
      cabecera={
        <CabeceraTitulo
          titulo="Cómo recibiste el lugar"
          bajada={fotos.length > 0 ? textoFotos(fotos.length) : 'Ponlas hoy: así quedan con fecha'}
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos={consulta.data !== undefined} />
      <QuienLoVe arriendo={a} />
      {cerrado || fotos.length >= MAXIMO ? null : (
        <Grupo>
          <Seccion>Toca un lugar y agrega la foto</Seccion>
          <EscogerZona
            elegida={zona}
            onElegir={(z) => {
              setZona(z);
              setErrorZona(null);
            }}
            otra={otra}
            onOtra={setOtra}
            error={errorZona}
            lugares={fotos.map((f) => f.espacio ?? '')}
          />
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          {envio.error && ultima ? (
            <Enlace
              alInicio
              titulo="Probar otra vez"
              onPress={() => subir(ultima.archivo, ultima.espacio)}
            />
          ) : null}
          {envio.enviando ? <Aviso tono="informacion" mensaje="Guardando la foto…" /> : null}
          <OpcionesFoto
            deshabilitado={envio.enviando}
            onElegida={(archivo) => subir(archivo)}
            antesDeElegir={() => espacio() !== null}
          />
        </Grupo>
      )}
      {consulta.data === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={2} />
        ) : (
          <ErrorConReintento
            que="tus fotos"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )
      ) : fotos.length === 0 ? (
        <Cuerpo>Aún no hay fotos.</Cuerpo>
      ) : (
        <Grupo>
          <FotosPorZona
            fotos={fotos.map((f) => ({
              id: f.id,
              zona: f.espacio ?? 'Otra',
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
                      () => void envio.enviar(() => borrarFotoPropia(a.id, id)),
                    )
            }
          />
          <Apoyo>La fecha es la del día en que la guardaste.</Apoyo>
        </Grupo>
      )}
    </Pantalla>
  );
}
