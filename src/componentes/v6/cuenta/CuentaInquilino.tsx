import { type Href, useRouter } from 'expo-router';

import { VersionApp } from '@/componentes/VersionApp';
import { usePortalActivo } from '@/consultas/capacidades';
import { usePerfilInquilino } from '@/consultas/inquilino';
import { useBusquedas } from '@/consultas/portal';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { plural } from '@/panel/presentacion';
import { RUTA_MIS_BUSQUEDAS } from '@/portal/rutas';
import { useSesion } from '@/sesion/SesionProvider';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { CabeceraMomento } from '../Cabeceras';
import { Grupo, Pantalla } from '../Pantalla';
import { type DatosPuerta, Puertas } from '../Puertas';

/**
 * Cuenta de quien vive ahí (EA1-C): cuatro puertas, lo que lleva por su cuenta y salir, que no pide confirmación.
 * Con el portal, quien busca tiene además «Mis búsquedas» (EA3). El nombre sale del perfil y,
 * mientras llega o si falla, de la sesión. El lector de comprobantes con IA está en «Mis datos».
 */
export function CuentaInquilino() {
  const router = useRouter();
  const { usuario, cerrarSesion } = useSesion();
  const { limpiar, lista } = useContratoSeleccionado();
  // Sin contrato, lo primero es entrar a uno o llevarlo por su cuenta.
  const sinContrato = lista.data !== undefined && lista.data.length === 0;
  const { data: perfil } = usePerfilInquilino();
  const portal = usePortalActivo();
  const busca = portal && sinContrato;
  const activas = (useBusquedas({ habilitada: busca }).data ?? []).filter((b) => b.activa).length;
  const abrir = (ruta: string) => () => router.push(ruta as Href);
  const abrirBusquedas = () => router.push(RUTA_MIS_BUSQUEDAS);
  const paraEmpezar: DatosPuerta[] = [
    { clave: 'codigo', dibujo: 'llave', titulo: 'Tengo un código', onPress: abrir('/agregar-contrato') },
    { clave: 'llevar', dibujo: 'cuaderno', titulo: 'Llevar mi arriendo', onPress: abrir('/mis-arriendos') },
  ];
  const perfilYDatos: [DatosPuerta, DatosPuerta] = [
    { clave: 'perfil', dibujo: 'lapiz', titulo: 'Mi perfil', onPress: abrir('/mi-perfil') },
    { clave: 'datos', dibujo: 'candado', titulo: 'Mis datos', onPress: abrir('/mis-datos') },
  ];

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
      {busca ? (
        // Quien busca: lo de empezar a vivir en un lugar, y aparte lo suyo.
        <>
          <Puertas testID="grupo-empezar" puertas={paraEmpezar} />
          <Puertas
            testID="grupo-cuenta"
            porFila={3}
            puertas={[
              {
                clave: 'busquedas',
                dibujo: 'lupa',
                titulo: 'Mis búsquedas',
                dato: activas > 0 ? `${activas} ${plural(activas, 'activa', 'activas')}` : undefined,
                tono: 'azul',
                onPress: abrirBusquedas,
              },
              perfilYDatos[0],
              perfilYDatos[1],
            ]}
          />
        </>
      ) : (
        <Puertas
          testID="grupo-cuenta"
          puertas={[
            ...(sinContrato ? paraEmpezar : []),
            perfilYDatos[0],
            ...(sinContrato
              ? []
              : ([
                  { clave: 'contratos', dibujo: 'contrato', titulo: 'Mis contratos', onPress: abrir('/mis-contratos') },
                  { clave: 'avisos', dibujo: 'campana', titulo: 'Avisos', onPress: abrir('/mis-avisos') },
                ] as const)),
            perfilYDatos[1],
          ]}
        />
      )}
      <Grupo testID="grupo-sesion">
        {portal && !busca ? <Enlace testID="mis-busquedas" titulo="Mis búsquedas" onPress={abrirBusquedas} /> : null}
        {sinContrato ? (
          <Enlace testID="avisos" titulo="Avisos" onPress={abrir('/mis-avisos')} />
        ) : (
          // Con un contrato, «Mi arriendo» solo se encuentra aquí.
          <Enlace
            testID="lo-que-llevas"
            titulo="Lo que llevas tú"
            onPress={abrir('/mis-arriendos')}
          />
        )}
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
