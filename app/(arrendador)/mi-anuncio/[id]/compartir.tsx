import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';

import type { AnuncioPropio } from '@/api/anuncios';
import {
  conEnlace,
  enlaceDelAnuncio,
  mensajeParaCompartir,
  whatsAppSinNumero,
} from '@/anuncio/textos';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { ConMiAnuncio } from '@/componentes/v6/anuncio/ConMiAnuncio';
import { MensajeParaMandar } from '@/componentes/v6/anuncio/MensajeParaMandar';
import { NadieLoVe } from '@/componentes/v6/anuncio/NadieLoVe';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Fila } from '@/componentes/v6/Listas';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useVistaPrevia } from '@/consultas/anuncios';
import { rutaMiAnuncio } from '@/portal/rutas';

const TITULO = 'Compártelo';
const LARGO = 500;

/** El anuncio con su mensaje, que se puede cambiar antes de mandarlo. El enlace va siempre. */
export default function CompartirAnuncio() {
  return (
    <ConMiAnuncio titulo={TITULO}>
      {(anuncio, lista) =>
        anuncio.se_ve ? (
          <Compartir key={anuncio.id} anuncio={anuncio} renovar={() => void lista.refetch({ cancelRefetch: false })} />
        ) : (
          <NadieLoVe anuncio={anuncio} titulo={TITULO} />
        )
      }
    </ConMiAnuncio>
  );
}

function Compartir({ anuncio, renovar }: { anuncio: AnuncioPropio; renovar: () => void }) {
  const router = useRouter();
  const volver = useVolver(rutaMiAnuncio(anuncio.id));
  const previa = useVistaPrevia(anuncio.inmueble_id, anuncio.unidad_id);
  // null: el que sale puesto.
  const [escrito, setEscrito] = useState<string | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [aviso, setAviso] = useState<'copiado' | 'sin-copiar' | 'sin-whatsapp' | 'sin-abrir' | null>(null);
  const [enviado, setEnviado] = useState<string | null>(null);
  const enlace = enlaceDelAnuncio(anuncio.codigo);
  const mensaje = escrito ?? (previa.data ? mensajeParaCompartir(previa.data) : '');

  const abrir = (url: string, falla: 'sin-whatsapp' | 'sin-abrir') => {
    setAviso(null);
    void Linking.openURL(url).catch(() => setAviso(falla));
  };
  async function copiar() {
    try {
      await Clipboard.setStringAsync(enlace);
      setAviso('copiado');
    } catch {
      setAviso('sin-copiar');
    }
  }

  return (
    <Pantalla
      testID="compartir-anuncio"
      guardado={enviado === mensaje}
      cabecera={
        <CabeceraTitulo titulo={TITULO} bajada="Quien lo abra no necesita tener la app" onVolver={volver} />
      }
      pie={
        previa.data ? (
          <>
            {aviso === 'copiado' ? <Aviso tono="exito" mensaje="Enlace copiado." /> : null}
            {aviso === 'sin-copiar' ? <Aviso mensaje="No pudimos copiarlo. Inténtalo de nuevo." /> : null}
            {aviso === 'sin-whatsapp' ? (
              <Aviso mensaje="No pudimos abrir WhatsApp. Copia el enlace y pégalo donde quieras." />
            ) : null}
            {aviso === 'sin-abrir' ? <Aviso mensaje="No pudimos abrir la página. Inténtalo de nuevo." /> : null}
            <Boton
              testID="enviar-whatsapp"
              icono="whatsapp"
              titulo="Enviar por WhatsApp"
              onPress={() => {
                setEnviado(mensaje);
                abrir(whatsAppSinNumero(conEnlace(mensaje, enlace)), 'sin-whatsapp');
              }}
            />
            <Boton
              testID="copiar-enlace"
              variante="secundario"
              icono="copiar"
              titulo="Copiar el enlace"
              onPress={() => void copiar()}
            />
          </>
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos={previa.data !== undefined} />
      {previa.data ? (
        <>
          <MensajeParaMandar
            anuncio={anuncio}
            previa={previa.data}
            mensaje={mensaje}
            enlace={enlace}
            renovar={renovar}
          />
          {cambiando ? (
            <CampoTexto
              etiqueta="Tu mensaje"
              valor={mensaje}
              onCambio={setEscrito}
              ayuda="El enlace va al final, siempre."
              multiline
              maxLength={LARGO}
              autoCapitalize="sentences"
              autoFocus
            />
          ) : (
            <Enlace testID="cambiar-mensaje" titulo="Cambiar el mensaje" onPress={() => setCambiando(true)} />
          )}
          <Enlace testID="ver-como-se-abre" titulo="Ver cómo se abre" onPress={() => abrir(enlace, 'sin-abrir')} />
          <Fila
            testID="letrero"
            dibujo="letrero"
            titulo="Letrero para la ventana"
            detalle="Con un código para escanear"
            onPress={() => router.push(rutaMiAnuncio(anuncio.id, 'letrero'))}
          />
        </>
      ) : previa.isPending ? (
        <Esqueleto filas={4} />
      ) : (
        <ErrorConReintento que="tu anuncio" error={previa.error} onReintentar={() => void previa.refetch()} />
      )}
    </Pantalla>
  );
}
