import { type Href, useRouter } from 'expo-router';
import { View } from 'react-native';

import { VersionApp } from '@/componentes/VersionApp';
import { useIaActiva } from '@/consultas/capacidades';
import { usePerfilInquilino } from '@/consultas/inquilino';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { useLectorIa } from '@/preferencias/lectorIa';
import { useSesion } from '@/sesion/SesionProvider';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { Dibujo } from '../Dibujo';
import { Fila } from '../Listas';
import { Interruptor } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { AvisoSinConexion } from '../AvisoSinConexion';

/**
 * Cuenta del inquilino (v6, pantalla 89): sus datos, sus contratos, el lector de comprobantes (solo si el servidor
 * tiene la IA activa) y salir, que no pide confirmación. El nombre sale del perfil y, mientras llega o si falla, de la
 * sesión. El asistente está en Inicio.
 */
export function CuentaInquilino() {
  const router = useRouter();
  const iaActiva = useIaActiva();
  const lector = useLectorIa();
  const { usuario, cerrarSesion } = useSesion();
  const { limpiar } = useContratoSeleccionado();
  const { data: perfil } = usePerfilInquilino();

  return (
    <Pantalla
      enPestana
      cabecera={
        <CabeceraMomento
          tema="ambar"
          raiz="Cuenta"
          dibujo="cedula"
          titulo={(perfil?.nombre ?? usuario?.nombre)?.trim() || 'Tu cuenta'}
          bajada="Inquilino"
        />
      }
    >
      <AvisoSinConexion hayDatos={perfil !== undefined} />
      <View testID="grupo-cuenta">
        <Fila
          dibujo="lapiz"
          titulo="Mi perfil"
          detalle="Nombre, celular y cédula"
          onPress={() => router.push('/mi-perfil')}
        />
        <Fila
          dibujo="llave"
          titulo="Mis contratos"
          detalle="Cambiar o agregar otro"
          onPress={() => router.push('/mis-contratos')}
        />
        <Fila
          testID="tus-datos"
          dibujo="candado"
          titulo="Tus datos"
          detalle="Descargarlos, tus sesiones y cerrar la cuenta"
          onPress={() => router.push('/mis-datos' as Href)}
        />
        <Fila
          testID="avisos-celular"
          dibujo="campana"
          titulo="Avisos al celular"
          detalle="Escoge cuáles quieres"
          onPress={() => router.push('/mis-avisos' as Href)}
        />
      </View>
      {iaActiva ? (
        <Grupo testID="grupo-lector-ia">
          <Interruptor
            imagen={<Dibujo nombre="recibosolo" />}
            titulo="Leer comprobantes con IA"
            detalle="Llena el monto y la fecha a partir de la foto"
            valor={lector.activo ?? true}
            deshabilitado={lector.activo === null}
            onCambiar={lector.cambiar}
          />
        </Grupo>
      ) : null}
      <Grupo testID="grupo-sesion">
        <Boton
          titulo="Cerrar sesión"
          variante="secundario"
          icono="salir"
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
