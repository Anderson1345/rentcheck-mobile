import { useQuery } from '@tanstack/react-query';

import { api, ErrorApi } from '@/api/cliente';
import { mensajeDeError } from '@/api/errores';
import { PantallaConectando } from '@/componentes/v6/PantallaConectando';
import { SoloDesarrollo } from '@/componentes/SoloDesarrollo';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { AvisoIngreso } from '@/componentes/v6/acceso/AvisoIngreso';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Dato } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo, Cuerpo, Seccion } from '@/componentes/v6/Textos';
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
  const volver = useVolver('/');
  const consulta = useQuery({
    queryKey: ['diagnostico'],
    queryFn: consultarServidor,
    retry: false,
    staleTime: 0,
  });
  const datos = consulta.data?.datos;

  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="Diagnóstico" onVolver={volver} />}>
      <Cuerpo>{`Servidor: ${process.env.EXPO_PUBLIC_API_URL ?? '(sin configurar)'}`}</Cuerpo>
      {consulta.isFetching ? (
        <PantallaConectando />
      ) : consulta.isError ? (
        <Grupo>
          <Seccion>No pudimos conectar</Seccion>
          <AvisoIngreso mensaje={mensajeDeError(consulta.error)} />
          {consulta.error instanceof ErrorApi ? (
            <Apoyo>
              {`Detalle: ${consulta.error.status}${consulta.error.codigo ? ` · ${consulta.error.codigo}` : ''}`}
            </Apoyo>
          ) : null}
          <Boton titulo="Reintentar" onPress={() => void consulta.refetch()} />
        </Grupo>
      ) : (
        <Grupo>
          <Seccion>Servidor conectado</Seccion>
          <Apoyo>{`Respondió en ${consulta.data?.milisegundos} ms.`}</Apoyo>
          {typeof datos === 'object' && datos !== null
            ? Object.entries(datos).map(([clave, valor]) => (
                <Dato key={clave} nombre={clave} valor={describirValor(valor)} />
              ))
            : null}
          <Boton titulo="Volver a probar" variante="secundario" onPress={() => void consulta.refetch()} />
        </Grupo>
      )}
      <Grupo>
        <Seccion>En este teléfono</Seccion>
        <Dato nombre="Hoy en Bogotá" valor={formatearFechaLarga(hoyBogota())} />
        <Dato nombre="Dinero de ejemplo" valor={centavosAPesosTexto(125_000_000)} />
      </Grupo>
    </Pantalla>
  );
}
