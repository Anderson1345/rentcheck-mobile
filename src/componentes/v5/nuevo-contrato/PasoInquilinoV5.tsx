import { Text, View } from 'react-native';

import { CampoTexto } from '../../CampoTexto';
import type { InquilinoFicha } from '../../../api/contratos';
import type { BorradorContrato, ErroresPaso } from '../../../contratos/esquemas';
import { ChipEstado } from '../../ChipEstado';
import { Segmento } from '../Segmento';
import { Ayuda, estilosPaso, FilaEleccion, MensajeError } from '../formulario/Controles';

interface Props {
  valores: BorradorContrato;
  errores: ErroresPaso;
  inquilinos: InquilinoFicha[];
  cambiar: (parcial: Partial<BorradorContrato>) => void;
}

const MODOS = [
  { clave: 'existente', etiqueta: 'Ya lo conoces' },
  { clave: 'nuevo', etiqueta: 'Alguien nuevo' },
] as const;

/** Paso 2: alguien que ya arrendó con el arrendador o alguien nuevo (solo cédula: decisión 3). */
export function PasoInquilinoV5({ valores, errores, inquilinos, cambiar }: Props) {
  const puedeExistente = inquilinos.length > 0;
  return (
    <View style={estilosPaso.grupo}>
      {puedeExistente ? (
        <Segmento
          accessibilityLabel="Inquilino"
          opciones={MODOS}
          activa={valores.modoInquilino}
          onCambiar={(modoInquilino) => cambiar({ modoInquilino })}
        />
      ) : null}

      {valores.modoInquilino === 'existente' && puedeExistente ? (
        <>
          <View accessibilityRole="radiogroup">
            {inquilinos.map((q) => (
              <FilaEleccion
                key={q.id}
                accessibilityLabel={q.nombre}
                elegida={q.id === valores.inquilinoId}
                onElegir={() => cambiar({ inquilinoId: q.id })}
              >
                <Text style={estilosPaso.titulo}>{q.nombre}</Text>
                <Text style={estilosPaso.detalle}>{q.cedula}</Text>
                <ChipEstado tipo="vinculo" estado={q.vinculado ? 'VINCULADO' : 'SIN_VINCULAR'} />
              </FilaEleccion>
            ))}
          </View>
          {errores.inquilinoId ? <MensajeError mensaje={errores.inquilinoId} /> : null}
          <Ayuda>
            Se usarán los datos de tu último contrato con esta persona. Si cambiaron, usa «Alguien
            nuevo» con la misma cédula.
          </Ayuda>
        </>
      ) : (
        <>
          <CampoTexto
            etiqueta="Nombre completo"
            valor={valores.nombre}
            onCambio={(nombre) => cambiar({ nombre })}
            error={errores.nombre}
            autoCapitalize="words"
            returnKeyType="next"
          />
          <CampoTexto
            etiqueta="Número de cédula"
            valor={valores.documento}
            onCambio={(documento) => cambiar({ documento })}
            error={errores.documento}
            autoCapitalize="characters"
            returnKeyType="next"
            ayuda="Si esta persona ya usa RentCheck, el contrato queda en su cuenta por la cédula."
          />
          <CampoTexto
            etiqueta="Celular"
            valor={valores.telefono}
            onCambio={(telefono) => cambiar({ telefono })}
            error={errores.telefono}
            keyboardType="phone-pad"
            returnKeyType="done"
            ayuda="Al celular le mandas el código para que entre a ver su contrato."
          />
        </>
      )}
    </View>
  );
}
