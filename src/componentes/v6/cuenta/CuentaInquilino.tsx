import { type Href, useRouter } from 'expo-router';

import { VersionApp } from '@/componentes/VersionApp';
import { usePerfilInquilino } from '@/consultas/inquilino';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { useSesion } from '@/sesion/SesionProvider';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { CabeceraMomento } from '../Cabeceras';
import { Grupo, Pantalla } from '../Pantalla';
import { Puertas } from '../Puertas';

/**
 * Cuenta de quien vive ahí (EA1-C): cuatro puertas, lo que lleva por su cuenta y salir, que no pide confirmación. El nombre sale del perfil y,
 * mientras llega o si falla, de la sesión. El lector de comprobantes con IA está en «Mis datos».
 */
export function CuentaInquilino() {
  const router = useRouter();
  const { usuario, cerrarSesion } = useSesion();
  const { limpiar } = useContratoSeleccionado();
  const { data: perfil } = usePerfilInquilino();
  const abrir = (ruta: string) => () => router.push(ruta as Href);

  return (
    <Pantalla
      enPestana
      cabecera={
        <CabeceraMomento
          tema="ambar"
          raiz="Cuenta"
          dibujo="cedula"
          titulo={(perfil?.nombre ?? usuario?.nombre)?.trim() || 'Tu cuenta'}
        />
      }
    >
      <AvisoSinConexion hayDatos={perfil !== undefined} />
      <Puertas
        testID="grupo-cuenta"
        puertas={[
          { clave: 'perfil', dibujo: 'lapiz', titulo: 'Mi perfil', onPress: abrir('/mi-perfil') },
          { clave: 'contratos', dibujo: 'contrato', titulo: 'Mis contratos', onPress: abrir('/mis-contratos') },
          { clave: 'avisos', dibujo: 'campana', titulo: 'Avisos', onPress: abrir('/mis-avisos') },
          { clave: 'datos', dibujo: 'candado', titulo: 'Mis datos', onPress: abrir('/mis-datos') },
        ]}
      />
      <Grupo testID="grupo-sesion">
        {/* Con un contrato, «Mi arriendo» solo se encuentra aquí. */}
        <Enlace
          testID="lo-que-llevas"
          titulo="Lo que llevas tú"
          onPress={abrir('/mis-arriendos')}
        />
        <Enlace
          titulo="Cerrar sesión"
          onPress={() => {
            // El contrato elegido es de esta cuenta: se olvida antes de salir.
            limpiar();
            void cerrarSesion();
          }}
        />
        <VersionApp />
      </Grupo>
    </Pantalla>
  );
}
