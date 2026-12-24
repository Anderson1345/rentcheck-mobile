import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import type { ContratoDetalle } from '@/api/contratos';
import { mensajeDeError } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { CodigoAcceso, EnviarCodigo } from '@/componentes/contratos/CodigoAcceso';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo } from '@/componentes/v6/Textos';
import { useRegenerarCodigo } from '@/consultas/contratos';
import { codigoExpirado } from '@/contratos/lectura';
import { primerNombre } from '@/pagos/presentacion';

// El código con que entra el inquilino (v6, pantalla 43): grande, para copiarlo, escanearlo o enviarlo. Si ya entró
// no hay código, solo la explicación. Crear uno nuevo pide confirmación: el anterior deja de servir.
export default function AccesoContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato id={id} titulo="Código para entrar">
      {(contrato) => <Acceso contrato={contrato} />}
    </CargaContrato>
  );
}

function Acceso({ contrato: c }: { contrato: ContratoDetalle }) {
  const volver = useVolver('/contratos-arrendador');
  const regenerar = useRegenerarCodigo(c.id);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(false);
  const nombre = primerNombre(c.inquilino.nombre);
  const acceso = c.vinculado ? null : c.codigo_acceso;
  const expirado = acceso ? codigoExpirado(acceso.expira_en) : false;

  async function confirmarRegenerar() {
    if (enCurso.current) return;
    enCurso.current = true;
    setError(null);
    try {
      await regenerar.mutateAsync();
    } catch (falla) {
      setError(mensajeDeError(falla));
    } finally {
      enCurso.current = false;
    }
  }

  const pedirNuevo = () =>
    Alert.alert('Crear un código nuevo', 'El código anterior dejará de servir.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Crear', style: 'destructive', onPress: () => void confirmarRegenerar() },
    ]);

  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema="menta"
          titulo={c.vinculado ? `${nombre} ya entró` : `El código de ${nombre}`}
          bajada={c.vinculado ? 'Con su código, ya ve su contrato' : 'Con él entra a ver su contrato'}
          dibujo="llave"
          onVolver={volver}
        />
      }
      pie={
        !acceso ? undefined : expirado ? (
          <Boton
            titulo="Crear un código nuevo"
            tituloCargando="Creando…"
            icono="mas"
            cargando={regenerar.isPending}
            onPress={pedirNuevo}
          />
        ) : (
          <EnviarCodigo acceso={acceso} nombreInquilino={c.inquilino.nombre} />
        )
      }
    >
      {acceso ? (
        <CodigoAcceso
          acceso={acceso}
          nombreInquilino={c.inquilino.nombre}
          conEnviar={false}
          onNuevo={pedirNuevo}
          creando={regenerar.isPending}
        />
      ) : (
        <Cuerpo>
          {c.vinculado
            ? 'No necesita otro código: el contrato ya está en su celular.'
            : 'Este contrato no tiene código de acceso.'}
        </Cuerpo>
      )}
      {error ? <Aviso mensaje={error} /> : null}
    </Pantalla>
  );
}
