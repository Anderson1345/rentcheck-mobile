import { conMayuscula } from '@/pagos/presentacion';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import {
  cambiarArreglo,
  type CuerpoCambiarArreglo,
  type DetalleArrendador,
  type FranjaVisita,
} from '@/api/mantenimiento';
import { CampoDinero } from '@/componentes/CampoDinero';
import { CampoTexto } from '@/componentes/CampoTexto';
import { SelectorFecha } from '@/componentes/contratos/SelectorFecha';
import { Enlace } from '@/componentes/v6/Acciones';
import { ConArregloArrendador } from '@/componentes/v6/arreglos/CargaArreglo';
import { CamposQuienArregla } from '@/componentes/v6/arreglos/QuienLoArregla';
import { Formulario, GrupoCampos } from '@/componentes/v6/Formulario';
import { BarraOpciones } from '@/componentes/v6/Opciones';
import { useEnvio } from '@/consultas/useEnvio';
import { FRANJAS } from '@/mantenimiento/detalle';
import { hoyBogota } from '@/utilidades/fechas';

// La visita, cómo se llama el arreglo, quién lo hace y cuánto costó. Todo se puede dejar para después.
export default function DatosDelArreglo() {
  return (
    <ConArregloArrendador titulo="La visita">
      {({ arreglo, otra }) => <Datos arreglo={arreglo} otra={otra} />}
    </ConArregloArrendador>
  );
}

function Datos({ arreglo, otra }: { arreglo: DetalleArrendador; otra: string }) {
  const router = useRouter();
  const envio = useEnvio('arrendador');
  const [hoy] = useState(() => hoyBogota());
  const [titulo, setTitulo] = useState(arreglo.titulo ?? '');
  const [dia, setDia] = useState(arreglo.visita_en ?? '');
  const [franja, setFranja] = useState<FranjaVisita | null>(arreglo.visita_franja ?? null);
  const [quien, setQuien] = useState({
    nombre: arreglo.lo_arreglo_nombre ?? '',
    telefono: arreglo.lo_arreglo_telefono ?? '',
  });
  const [costo, setCosto] = useState<number | null>(arreglo.costo_centavos ?? null);
  const conVisita = arreglo.estado !== 'RESUELTO';

  /** Solo lo que cambió: lo demás queda como estaba. */
  function cambios(): CuerpoCambiarArreglo {
    const o = (texto: string) => texto.trim() || null;
    const nuevos: CuerpoCambiarArreglo = {
      titulo: o(titulo),
      costo_centavos: costo,
      lo_arreglo_nombre: o(quien.nombre),
      lo_arreglo_telefono: o(quien.telefono),
      ...(conVisita ? { visita_en: dia || null, visita_franja: dia ? franja : null } : {}),
    };
    const claves = Object.keys(nuevos) as (keyof CuerpoCambiarArreglo)[];
    const visitaCambio = claves.some(
      (k) => k.startsWith('visita_') && nuevos[k] !== (arreglo[k] ?? null),
    );
    return Object.fromEntries(
      claves
        .filter((k) =>
          k.startsWith('visita_') ? visitaCambio : nuevos[k] !== (arreglo[k] ?? null),
        )
        .map((k) => [k, nuevos[k]]),
    );
  }

  function guardar() {
    const cuerpo = cambios();
    if (Object.keys(cuerpo).length === 0) {
      router.back();
      return;
    }
    void envio.enviar(() => cambiarArreglo(arreglo.id, cuerpo), { alExito: () => router.back() });
  }

  return (
    <Formulario
      titulo={conVisita ? '¿Cuándo van a ir?' : 'Datos del arreglo'}
      bajada={conVisita ? `${conMayuscula(otra)} ve el día de la visita` : undefined}
      respaldo="/mantenimiento"
      accion={{ titulo: 'Guardar', onPress: guardar }}
      enviando={envio.enviando}
      error={envio.error}
    >
      {conVisita ? (
        <GrupoCampos>
          <SelectorFecha
            etiqueta="El día (opcional)"
            valor={dia}
            hoy={hoy}
            minimo={hoy}
            onCambio={(d) => {
              setDia(d);
              envio.setError(null);
            }}
          />
          {dia ? (
            <>
              <BarraOpciones
                testID="franja"
                rol="radio"
                accessibilityLabel="A qué hora"
                opciones={FRANJAS}
                activa={franja ?? 'SIN'}
                onCambiar={(f) => setFranja(f === 'SIN' ? null : f)}
              />
              <Enlace
                alInicio
                testID="quitar-visita"
                titulo="Quitar la visita"
                onPress={() => {
                  setDia('');
                  setFranja(null);
                }}
              />
            </>
          ) : null}
        </GrupoCampos>
      ) : null}
      <CamposQuienArregla
        titulo={conVisita ? '¿Quién lo arregla? (opcional)' : '¿Quién lo arregló? (opcional)'}
        valor={quien}
        onCambio={setQuien}
      />
      <CampoDinero
        etiqueta="¿Cuánto costó? (opcional)"
        valorCentavos={costo}
        onCambio={setCosto}
        ayuda={`${conMayuscula(otra)} no lo ve si no le propones pagar`}
      />
      <CampoTexto
        etiqueta="¿Cómo se llama? (opcional)"
        valor={titulo}
        onCambio={setTitulo}
        maxLength={80}
        ayuda="Un nombre corto, como «Humedad en la habitación»"
      />
    </Formulario>
  );
}
