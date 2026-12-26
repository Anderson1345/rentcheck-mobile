import { StyleSheet, Text, View } from 'react-native';

import { sumarMeses } from '../../../contratos/fechasContrato';
import {
  cuentasDesde,
  desdeElegido,
  type DesdeCuando,
  opcionesDesde,
} from '../../../existente/reglas';
import { mesCorto, mesDelPeriodo } from '../../../pagos/presentacion';
import { tipografiaV6, v6 } from '../../../tema';
import { CampoDinero } from '../../CampoDinero';
import { VentanaMes } from '../Escena';
import { BarraOpciones, OpcionConCirculo } from '../Opciones';
import { Grupo } from '../Pantalla';
import { Seccion } from '../Textos';
import type { PropsPaso } from './RegistrarArriendo';

function CampoDesde({
  inicio,
  desde,
  primerAnotado,
  hoy,
  onElegir,
}: {
  inicio: string;
  desde: DesdeCuando;
  primerAnotado?: string;
  hoy: string;
  onElegir: (desde: DesdeCuando) => void;
}) {
  const elegida = desdeElegido({ desde, inicio, primerAnotado }, hoy);
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Desde cuándo llevamos las cuentas">
        {opcionesDesde(inicio, hoy, primerAnotado).map((o) => (
          <OpcionConCirculo
            key={o.clave}
            testID={`desde-${o.clave}`}
            titulo={o.titulo}
            detalle={o.detalle}
            elegida={o.clave === elegida}
            onElegir={() => onElegir(o.clave)}
          />
        ))}
      </View>
      <MesesQueSeLlevan primero={cuentasDesde({ desde: elegida, inicio, primerAnotado }, hoy)} />
    </>
  );
}

/** Tres meses que quedan por fuera y tres que se llevan. */
function MesesQueSeLlevan({ primero }: { primero: string }) {
  const meses = [-3, -2, -1, 0, 1, 2].map((n) => sumarMeses(primero, n));
  return (
    <View
      testID="meses-que-se-llevan"
      accessible
      accessibilityLabel={`La primera ventana es ${mesDelPeriodo(primero)}. Lo de antes no se cuenta.`}
      style={estilos.muro}
    >
      {meses.map((m, i) => (
        <View key={m} style={estilos.mes}>
          {i < 3 ? <View style={estilos.fuera} /> : <VentanaMes clase="futuro" alto={48} />}
          <Text maxFontSizeMultiplier={1.3} style={estilos.nombre}>
            {mesCorto(m)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Paso 3: desde qué mes, y si se debía algo de antes. */
export function PasoDesde({ datos, errores, cambiar, hoy, nombre }: PropsPaso & { nombre: string }) {
  return (
    <>
      <CampoDesde
        inicio={datos.inicio}
        desde={datos.desde}
        primerAnotado={datos.primerAnotado}
        hoy={hoy}
        onElegir={(desde) => cambiar({ desde })}
      />
      <CampoDebe
        debe={datos.debe}
        saldoCentavos={datos.saldoCentavos}
        nombre={nombre}
        error={errores.saldoCentavos}
        onDebe={(debe) => cambiar({ debe })}
        onSaldo={(saldoCentavos) => cambiar({ saldoCentavos })}
      />
    </>
  );
}

/** «¿Te debe algo de antes?»; lo usan el registro y la corrección. */
export function CampoDebe({
  debe,
  saldoCentavos,
  nombre,
  error,
  onDebe,
  onSaldo,
}: {
  debe: boolean;
  saldoCentavos: number | null;
  nombre: string;
  error: string | undefined;
  onDebe: (debe: boolean) => void;
  onSaldo: (centavos: number | null) => void;
}) {
  return (
    <Grupo>
      <Seccion>¿Te debe algo de antes?</Seccion>
      <BarraOpciones
        testID="debe"
        rol="radio"
        accessibilityLabel="Te debe algo de antes"
        opciones={[
          { clave: 'NO', etiqueta: 'No' },
          { clave: 'SI', etiqueta: 'Sí' },
        ]}
        activa={debe ? 'SI' : 'NO'}
        onCambiar={(clave) => onDebe(clave === 'SI')}
      />
      {debe ? (
        <CampoDinero
          etiqueta="¿Cuánto en total?"
          valorCentavos={saldoCentavos}
          onCambio={onSaldo}
          error={error}
          ayuda={`Va aparte, como «saldo de antes». ${nombre} también lo ve cuando entre.`}
        />
      ) : null}
    </Grupo>
  );
}

const estilos = StyleSheet.create({
  muro: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
    padding: 14,
    borderRadius: 18,
    backgroundColor: v6.colores.edificio,
  },
  mes: { flex: 1, alignItems: 'center', gap: 6 },
  fuera: {
    width: 40,
    maxWidth: '100%',
    height: 48,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 4,
    borderColor: v6.colores.sobreTinta,
  },
  nombre: { ...tipografiaV6.chica, color: v6.colores.sobreTinta },
});
