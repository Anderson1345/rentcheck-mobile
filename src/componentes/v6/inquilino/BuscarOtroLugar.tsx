import { useRouter } from 'expo-router';

import type { ContratoInquilinoDetalle } from '../../../api/inquilino';
import { usePortalActivo } from '../../../consultas/capacidades';
import { seVa } from '../../../inquilino/delPortal';
import { RUTA_PESTANA_BUSCAR } from '../../../portal/rutas';
import { Tira } from '../Tira';

/** Quien ya avisó que se va empieza a buscar desde su Inicio. */
export function BuscarOtroLugar({ contrato }: { contrato: ContratoInquilinoDetalle | undefined }) {
  const router = useRouter();
  const portal = usePortalActivo();
  const sale = seVa(contrato);
  if (!portal || !sale) return null;
  return (
    <Tira
      testID="buscar-otro-lugar"
      fondo="azulSuave"
      dibujo="lupa"
      titulo="Buscar otro lugar"
      dato={sale.hasta ? `Aquí vas hasta el ${sale.hasta}` : undefined}
      onPress={() => router.push(RUTA_PESTANA_BUSCAR)}
    />
  );
}
