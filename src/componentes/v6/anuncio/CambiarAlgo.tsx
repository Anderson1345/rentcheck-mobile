// «Cambiar algo», desde así lo verán. Antes de publicar, el título y la descripción se escriben aquí mismo; lo demás
// sale de la ficha y se cambia donde siempre.
import { type Href, useRouter } from 'expo-router';
import { View } from 'react-native';

import type { ErroresDeTexto } from '../../../anuncio/textos';
import type { TextosEscritos } from '../../../consultas/anuncios';
import { rutaMiAnuncio } from '../../../portal/rutas';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { HojaInferior } from '../HojaInferior';
import { rutaUnidad } from '../inmuebles/puertas';
import { Grupo } from '../Pantalla';
import { Seccion } from '../Textos';
import { TextosDelAnuncio } from './TextosDelAnuncio';

interface Props {
  inmuebleId: string;
  unidadId: string;
  /** null: todavía no está publicado. */
  anuncioId: string | null;
  textos: TextosEscritos;
  onCambio: (parte: Partial<TextosEscritos>) => void;
  errores: ErroresDeTexto;
  armado: string;
  onCerrar: () => void;
}

export function CambiarAlgo({ inmuebleId, unidadId, anuncioId, textos, onCambio, errores, armado, onCerrar }: Props) {
  const router = useRouter();
  const ir = (a: Href) => {
    onCerrar();
    router.push(a);
  };
  return (
    <HojaInferior
      visible
      onCerrar={onCerrar}
      // Lo escrito queda puesto en el anuncio que se está viendo.
      conBorrador
      accessibilityLabel="Cambiar algo del anuncio"
      testID="hoja-cambiar"
    >
      <Grupo>
        <Seccion>¿Qué quieres cambiar?</Seccion>
        {anuncioId ? null : (
          <>
            <TextosDelAnuncio textos={textos} onCambio={onCambio} errores={errores} armado={armado} />
            <Boton titulo="Listo" testID="textos-listos" onPress={onCerrar} />
          </>
        )}
        <View>
          {anuncioId ? (
            <Enlace
              titulo="El título y la descripción"
              onPress={() => ir(rutaMiAnuncio(anuncioId, 'textos'))}
            />
          ) : null}
          <Enlace titulo="Las fotos" onPress={() => ir(rutaUnidad(inmuebleId, unidadId, 'fotos'))} />
          <Enlace
            titulo="El precio y las medidas"
            onPress={() =>
              ir({
                pathname: '/inmueble/[id]/unidad/[unidadId]/editar',
                params: { id: inmuebleId, unidadId, campo: 'canon' },
              } as unknown as Href)
            }
          />
          <Enlace
            titulo="Lo que incluye y lo que pides"
            onPress={() => ir(rutaUnidad(inmuebleId, unidadId, 'ficha'))}
          />
          <Enlace
            titulo="El barrio"
            onPress={() => ir({ pathname: '/inmueble/[id]/editar', params: { id: inmuebleId } })}
          />
        </View>
      </Grupo>
    </HojaInferior>
  );
}
