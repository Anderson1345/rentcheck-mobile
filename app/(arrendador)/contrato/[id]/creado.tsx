import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, View } from 'react-native';

import { CodigoAcceso, EnviarCodigo } from '@/componentes/contratos/CodigoAcceso';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Fila } from '@/componentes/v6/Listas';
import { primerNombre, REGLA_PRIMER_COBRO } from '@/componentes/v6/nuevo-contrato/textos';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo } from '@/componentes/v6/Textos';
import { useContrato, useEstadoCuenta } from '@/consultas/contratos';
import { codigoExpirado } from '@/contratos/lectura';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga } from '@/utilidades/fechas';

// Contrato creado (v6, pantalla 65): mandar el código es lo primero y las fotos de entrega, lo segundo. El primer
// cobro sale del estado de cuenta; si aún no hay períodos, se dice la regla, sin calcular fechas. El código no va a
// logs ni a mensajes de error.
export default function ContratoCreado() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: contrato, isPending, error, refetch } = useContrato(id);
  const cuenta = useEstadoCuenta(id);

  // El formulario ya no existe en la pila; Atrás (físico) lleva a Inmuebles, no a un paso viejo.
  useEffect(() => {
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      router.replace('/inmuebles');
      return true;
    });
    return () => suscripcion.remove();
  }, [router]);

  if (contrato === undefined) {
    return (
      <Pantalla
        cabecera={
          <CabeceraTitulo
            titulo="El contrato"
            onVolver={() => router.replace('/contratos-arrendador')}
          />
        }
      >
        {isPending ? (
          <EsqueletoCarga filas={3} />
        ) : (
          <ErrorConReintento error={error} onReintentar={() => void refetch()} />
        )}
      </Pantalla>
    );
  }

  const acceso = contrato.codigo_acceso;
  const expirado = acceso ? codigoExpirado(acceso.expira_en) : false;
  const vigente = acceso && !expirado ? acceso : null;
  const nombre = contrato.inquilino.nombre;
  const primero = [...(cuenta.data?.periodos ?? [])].sort((a, b) =>
    a.periodo.localeCompare(b.periodo),
  )[0];

  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema="menta"
          titulo="El contrato está listo"
          bajada={
            vigente
              ? `Mándale el código a ${primerNombre(nombre)} para que entre a verlo.`
              : `Es el de ${nombre}, para ${contrato.unidad.nombre}.`
          }
          dibujo="contrato"
        />
      }
      pie={
        <>
          {vigente ? <EnviarCodigo acceso={vigente} nombreInquilino={nombre} /> : null}
          <Boton
            titulo="Tomar las fotos de entrega"
            variante={vigente ? 'secundario' : 'principal'}
            onPress={() =>
              router.push({ pathname: '/contrato/[id]/inventario', params: { id: contrato.id } })
            }
          />
        </>
      }
    >
      {acceso ? (
        <CodigoAcceso
          acceso={acceso}
          nombreInquilino={nombre}
          conQr={false}
          conEnviar={false}
          duracion="7 días"
        />
      ) : null}
      {expirado ? <Cuerpo>Abre el contrato para generar uno nuevo.</Cuerpo> : null}

      <Grupo>
        {contrato.estado === 'PROGRAMADO' ? (
          <Cuerpo>{`Empieza el ${formatearFechaLarga(contrato.fecha_inicio)}.`}</Cuerpo>
        ) : null}
        {cuenta.isPending ? null : (
          <Cuerpo>
            {primero
              ? `Primer cobro: ${centavosAPesosTexto(primero.canonVigenteCentavos)}, hasta el ${formatearFechaLarga(primero.fechaLimite)}.`
              : REGLA_PRIMER_COBRO}
          </Cuerpo>
        )}
      </Grupo>

      <View>
        <Fila
          dibujo="contrato"
          titulo="Ver el contrato"
          detalle={`${nombre}, ${contrato.unidad.nombre}`}
          onPress={() => router.replace({ pathname: '/contrato/[id]', params: { id } })}
        />
        <Fila
          dibujo="carpeta"
          titulo="Ir a Contratos"
          onPress={() => router.replace('/contratos-arrendador')}
        />
      </View>
    </Pantalla>
  );
}
