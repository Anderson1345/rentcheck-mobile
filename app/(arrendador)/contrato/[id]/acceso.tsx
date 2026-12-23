import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import type { ContratoDetalle } from '@/api/contratos';
import { mensajeDeError } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { CodigoAcceso } from '@/componentes/contratos/CodigoAcceso';
import { Boton } from '@/componentes/v5/Boton';
import { primerNombre } from '@/componentes/v5/nuevo-contrato/textos';
import { PantallaV5 } from '@/componentes/v5/PantallaV5';
import { useRegenerarCodigo } from '@/consultas/contratos';
import { codigoExpirado } from '@/contratos/lectura';

const TITULO = 'Código de acceso';

/**
 * Código de acceso del contrato (v5): el código es el protagonista, con su vigencia, enviar, copiar y QR.
 * Con el contrato vinculado no hay código (solo la explicación). Regenerarlo pide confirmación: el
 * anterior deja de servir.
 */
export default function AccesoContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato id={id} titulo={TITULO}>
      {(contrato) => <Acceso contrato={contrato} />}
    </CargaContrato>
  );
}

function Acceso({ contrato: c }: { contrato: ContratoDetalle }) {
  const regenerar = useRegenerarCodigo(c.id);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(false);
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

  const pedirRegenerar = () =>
    Alert.alert('Regenerar código', 'El código anterior dejará de servir.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Regenerar', style: 'destructive', onPress: () => void confirmarRegenerar() },
    ]);

  return (
    <PantallaV5
      ceja={c.unidad.nombre}
      titulo={
        acceso && !expirado ? `Mándale su código a ${primerNombre(c.inquilino.nombre)}` : TITULO
      }
      respaldo="/contratos-arrendador"
    >
      {acceso ? (
        <>
          <CodigoAcceso acceso={acceso} nombreInquilino={c.inquilino.nombre} />
          {error ? <Aviso mensaje={error} /> : null}
          <Boton
            titulo="Regenerar código"
            tituloCargando="Regenerando…"
            cargando={regenerar.isPending}
            variante={expirado ? 'tinta' : 'linea'}
            onPress={pedirRegenerar}
          />
        </>
      ) : (
        <Aviso
          tono="informacion"
          mensaje={
            c.vinculado
              ? 'El inquilino ya vinculó este contrato.'
              : 'Este contrato no tiene código de acceso.'
          }
        />
      )}
    </PantallaV5>
  );
}
