// Un PDF que se pide con la sesión: se baja, se abre el compartir y no queda copia en el celular.
import { useRef, useState } from 'react';

import { mensajeDeErrorDescarga } from '../../api/errores';
import { descargarConSesionYCompartir, ErrorDescarga } from '../../utilidades/documentos';
import { Aviso } from '../Aviso';
import { Enlace } from './Acciones';
import { Boton } from './Boton';

export function DescargarPdf({
  ruta,
  archivo,
  titulo = 'Descargar en PDF',
  detalle,
  variante = 'secundario',
  deshabilitado = false,
  testID = 'descargar-pdf',
}: {
  ruta: string;
  /** Sin nombres ni direcciones: «cierre-2026-11.pdf». */
  archivo: string;
  titulo?: string;
  detalle?: string;
  /** `enlace`: texto subrayado, para lo de menos uso. */
  variante?: 'principal' | 'secundario' | 'enlace';
  deshabilitado?: boolean;
  testID?: string;
}) {
  const [bajando, setBajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(false);

  async function descargar() {
    if (enCurso.current) return;
    enCurso.current = true;
    setBajando(true);
    setError(null);
    try {
      await descargarConSesionYCompartir(ruta, archivo, titulo);
    } catch (falla) {
      setError(
        falla instanceof ErrorDescarga
          ? 'No pudimos abrir el PDF. Inténtalo de nuevo.'
          : mensajeDeErrorDescarga(falla),
      );
    } finally {
      enCurso.current = false;
      setBajando(false);
    }
  }

  return (
    <>
      {variante === 'enlace' ? (
        <Enlace
          testID={testID}
          titulo={bajando ? 'Bajando el PDF…' : titulo}
          deshabilitado={bajando || deshabilitado}
          onPress={() => void descargar()}
        />
      ) : (
        <Boton
          testID={testID}
          variante={variante}
          titulo={titulo}
          detalle={detalle}
          icono="compartir"
          cargando={bajando}
          tituloCargando="Bajando el PDF…"
          deshabilitado={deshabilitado}
          onPress={() => void descargar()}
        />
      )}
      {error ? <Aviso mensaje={error} /> : null}
    </>
  );
}
