import { useQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';

import { api, ErrorApi } from '@/api/cliente';
import { mensajeDeError } from '@/api/errores';
import { PantallaConectando } from '@/componentes/PantallaConectando';
import { SoloDesarrollo } from '@/componentes/SoloDesarrollo';
import { Boton } from '@/componentes/v5/Boton';
import { FilaDato } from '@/componentes/v5/FilaDato';
import { Ayuda, MensajeError } from '@/componentes/v5/formulario/Controles';
import { PantallaV5 } from '@/componentes/v5/PantallaV5';
import { Titular } from '@/componentes/v5/Titular';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '@/utilidades/fechas';

// El backend no tiene un endpoint de estado: se usa GET /auth/capacidades, que es público y liviano.
async function consultarServidor() {
  const inicio = Date.now();
  const datos = await api.get<unknown>('/auth/capacidades');
  return { datos, milisegundos: Date.now() - inicio };
}

function describirValor(valor: unknown): string {
  if (typeof valor === 'boolean') return valor ? 'sí' : 'no';
  return String(valor);
}

// Solo en desarrollo (A1): fuera de él la ruta lleva a la entrada.
export default function Diagnostico() {
  return (
    <SoloDesarrollo>
      <PantallaDiagnostico />
    </SoloDesarrollo>
  );
}

function PantallaDiagnostico() {
  const consulta = useQuery({
    queryKey: ['diagnostico'],
    queryFn: consultarServidor,
    retry: false,
    staleTime: 0,
  });
  const datos = consulta.data?.datos;

  return (
    <PantallaV5 titulo="Diagnóstico" respaldo="/">
      <Ayuda>{`Servidor: ${process.env.EXPO_PUBLIC_API_URL ?? '(sin configurar)'}`}</Ayuda>
      {consulta.isFetching ? (
        <PantallaConectando />
      ) : consulta.isError ? (
        <View style={estilos.grupo}>
          <Titular nivel="seccion">No pudimos conectar</Titular>
          <MensajeError mensaje={mensajeDeError(consulta.error)} />
          {consulta.error instanceof ErrorApi ? (
            <Ayuda>
              {`Detalle: ${consulta.error.status}${consulta.error.codigo ? ` · ${consulta.error.codigo}` : ''}`}
            </Ayuda>
          ) : null}
          <Boton titulo="Reintentar" onPress={() => void consulta.refetch()} />
        </View>
      ) : (
        <View style={estilos.grupo}>
          <Titular nivel="seccion">Servidor conectado</Titular>
          <Ayuda>{`Respondió en ${consulta.data?.milisegundos} ms.`}</Ayuda>
          {typeof datos === 'object' && datos !== null
            ? Object.entries(datos).map(([clave, valor]) => (
                <FilaDato key={clave} etiqueta={clave} valor={describirValor(valor)} />
              ))
            : null}
          <Boton
            titulo="Volver a probar"
            variante="linea"
            onPress={() => void consulta.refetch()}
          />
        </View>
      )}
      <View>
        <Titular nivel="seccion">En este teléfono</Titular>
        <FilaDato etiqueta="Hoy en Bogotá" valor={formatearFechaLarga(hoyBogota())} />
        <FilaDato etiqueta="Dinero de ejemplo" valor={centavosAPesosTexto(125_000_000)} cifra />
      </View>
    </PantallaV5>
  );
}

const estilos = StyleSheet.create({ grupo: { gap: 10 } });
