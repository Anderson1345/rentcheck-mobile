// Los paz y salvo de un contrato (N1-A): la lista con enviar y comprobar, que comparten el arrendador (contrato,
// paz-y-salvo, donde también se crean) y el inquilino (solo lectura). La fecha de corte es un día calendario.
import { useState } from 'react';
import { View } from 'react-native';

import {
  obtenerPazYSalvoInquilino,
  type PazYSalvo,
  type PazYSalvoVista,
} from '../../api/recibos';
import { usePazYSalvoInquilino } from '../../consultas/recibos';
import { formatearFechaLarga } from '../../utilidades/fechas';
import { Aviso } from '../Aviso';
import { EsqueletoV2 } from '../v2/EsqueletoV2';
import { ErrorConReintento } from '../v5/ErrorConReintento';
import { BotonDoble } from '../v6/Acciones';
import { Fila } from '../v6/Listas';
import { Grupo } from '../v6/Pantalla';
import { Cuerpo, Seccion } from '../v6/Textos';
import { abrirVerificacion, useDescarga } from './Recibos';

const nombreArchivoPazYSalvo = (etiqueta: string) => `paz-y-salvo-${etiqueta}.pdf`;

function FilaPazYSalvo({
  doc,
  obtener,
}: {
  doc: PazYSalvoVista;
  /** Vuelve a pedir el documento (la URL firmada caduca): se usa justo antes de descargar. */
  obtener: (documentoId: string) => Promise<PazYSalvo>;
}) {
  const descarga = useDescarga();
  const [fallo, setFallo] = useState<string | null>(null);

  async function verificar() {
    setFallo(await abrirVerificacion(doc.url_verificacion));
  }

  return (
    <View>
      <Fila
        dibujo="medalla"
        titulo={doc.etiqueta}
        detalle={[`Hasta el ${formatearFechaLarga(doc.fecha_corte)}`, doc.anulado ? 'Anulado' : null]
          .filter(Boolean)
          .join('. ')}
        tono={doc.anulado ? 'rojo' : undefined}
      />
      <BotonDoble
        mitades={[
          {
            titulo: descarga.ocupado ? 'Descargando…' : 'Enviar',
            icono: 'compartir',
            accessibilityLabel: `Enviar o descargar ${doc.etiqueta}`,
            deshabilitado: descarga.ocupado,
            onPress: () =>
              void descarga.descargar(
                () => obtener(doc.id),
                (fresco) => nombreArchivoPazYSalvo(fresco.etiqueta),
                'Compartir paz y salvo',
              ),
          },
          {
            titulo: 'Comprobar',
            icono: 'ver',
            accessibilityLabel: `Comprobar que ${doc.etiqueta} es auténtico`,
            onPress: () => void verificar(),
          },
        ]}
      />
      {descarga.mensaje || fallo ? <Aviso mensaje={descarga.mensaje ?? fallo ?? ''} /> : null}
    </View>
  );
}

/** Los que ya hay, cada uno con enviar y comprobar. Vacía: `textoVacio`. */
export function ListaPazYSalvo({
  consulta,
  obtener,
  textoVacio,
}: {
  consulta: {
    data: PazYSalvoVista[] | undefined;
    isPending: boolean;
    error: unknown;
    refetch: () => unknown;
  };
  obtener: (documentoId: string) => Promise<PazYSalvo>;
  textoVacio?: string;
}) {
  const { data, isPending, error, refetch } = consulta;
  if (data === undefined) {
    return isPending ? (
      <EsqueletoV2 filas={1} />
    ) : (
      <ErrorConReintento error={error} onReintentar={() => void refetch()} />
    );
  }
  if (data.length === 0) {
    return textoVacio ? <Cuerpo>{textoVacio}</Cuerpo> : null;
  }
  return (
    <Grupo testID="lista-paz-y-salvo">
      {data.map((doc) => (
        <FilaPazYSalvo key={doc.id} doc={doc} obtener={obtener} />
      ))}
    </Grupo>
  );
}

/** "Paz y salvo" del portal del inquilino: solo lectura (regla 37: el inquilino no lo emite). */
export function PazYSalvoInquilino({ contratoId }: { contratoId: string }) {
  const consulta = usePazYSalvoInquilino(contratoId);
  return (
    <Grupo testID="seccion-paz-y-salvo">
      <Seccion>Paz y salvo</Seccion>
      <ListaPazYSalvo
        consulta={consulta}
        obtener={(documentoId) => obtenerPazYSalvoInquilino(contratoId, documentoId)}
        textoVacio="Tu arrendador puede emitirte un paz y salvo cuando estés al día."
      />
    </Grupo>
  );
}
