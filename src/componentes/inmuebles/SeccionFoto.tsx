import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ArchivoFoto } from '../../api/inmuebles';
import { Aviso } from '../Aviso';
import type { NombreIcono } from '../iconos/Icono';
import { DetalleTecnico } from '../DetalleTecnico';
import { Enlace, Pildora } from '../v6/Acciones';
import type { NombreDibujo } from '../v6/dibujos';
import { Apoyo, Seccion } from '../v6/Textos';
import { OpcionesFoto } from './OpcionesFoto';
import { PortadaInmueble } from './PortadaInmueble';
import type { useSubidaFoto } from './useSubidaFoto';

interface Props {
  /** Sin título cuando es lo primero de la pantalla. */
  titulo?: string;
  /** URL firmada actual o null. */
  url: string | null;
  /** Clave de caché estable de la imagen; sin ella (documentos sensibles) no hay clave. */
  claveCache?: string;
  cachePolicy?: 'memory' | 'memory-disk';
  icono?: NombreIcono;
  /** El dibujo que se ve mientras no haya foto. */
  dibujo?: NombreDibujo;
  descripcion: string;
  /** Sin subida (crear inmueble, R4-E): la foto se queda local y el padre la sube después. */
  subida?: ReturnType<typeof useSubidaFoto>;
  /** Se llama con cada foto elegida (el padre decide cómo subirla). */
  onElegida: (foto: ArchivoFoto) => void;
  alFallarUrl?: () => void;
  nota?: string;
  /** «Quitar foto»: con ella, el padre la quita (o pregunta primero). */
  onQuitar?: () => void;
  /** Sin foto todavía: las opciones de Cámara y Galería a la vista, sin el marcador vacío. */
  elegirSinFoto?: boolean;
  deshabilitado?: boolean;
}

/**
 * Foto con vista previa ampliable y "Cambiar foto": portada de la unidad, foto de la cédula y (R4-E) la
 * portada al crear un inmueble. Mientras sube se ve la foto local; si falla, mensaje en español,
 * "Detalle técnico" y Reintentar.
 */
export function SeccionFoto({
  titulo,
  url,
  claveCache,
  cachePolicy,
  icono,
  dibujo,
  descripcion,
  subida,
  onElegida,
  alFallarUrl,
  nota,
  onQuitar,
  elegirSinFoto = false,
  deshabilitado = false,
}: Props) {
  const [verOpciones, setVerOpciones] = useState(false);
  const vista = subida?.pendiente?.uri ?? url;
  const ocupado = deshabilitado || subida?.subiendo === true;
  const opciones = (
    <OpcionesFoto
      onElegida={(foto) => {
        onElegida(foto);
        setVerOpciones(false);
      }}
      deshabilitado={ocupado}
    />
  );
  const encabezado = titulo ? <Seccion>{titulo}</Seccion> : null;
  if (elegirSinFoto && vista === null) {
    return (
      <View style={estilos.grupo}>
        {encabezado}
        {opciones}
      </View>
    );
  }
  return (
    <View style={estilos.grupo}>
      {encabezado}
      <View>
        <PortadaInmueble
          url={vista}
          variante="grande"
          inmuebleId={claveCache}
          cachePolicy={cachePolicy}
          icono={icono}
          dibujo={dibujo}
          descripcion={descripcion}
          alFallarUrl={alFallarUrl}
          ampliable
        />
        <Pildora
          titulo={vista ? 'Cambiar foto' : 'Poner foto'}
          icono="camara"
          sobreColor
          style={estilos.cambiar}
          onPress={() => setVerOpciones((visible) => !visible)}
        />
      </View>
      {nota ? <Apoyo>{nota}</Apoyo> : null}
      {subida?.subiendo ? <Apoyo accessibilityLiveRegion="polite">Subiendo foto…</Apoyo> : null}
      {subida?.error && subida.pendiente ? (
        <View style={estilos.grupo}>
          <Aviso mensaje={subida.error.mensaje} />
          <DetalleTecnico detalle={subida.error.detalle} />
          <Enlace
            alInicio
            titulo="Reintentar"
            deshabilitado={subida.subiendo}
            onPress={() => void subida.reintentar()}
          />
        </View>
      ) : null}
      {verOpciones ? opciones : null}
      {onQuitar ? (
        <Enlace alInicio titulo="Quitar foto" deshabilitado={ocupado} onPress={onQuitar} />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 12 },
  cambiar: { position: 'absolute', right: 12, bottom: 12 },
});
