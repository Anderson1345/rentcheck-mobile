// Agregar una nota, una foto o la factura a un arreglo, para los dos roles. Solo se agrega: nada se cambia ni se borra.
import { conMayuscula } from '../../../pagos/presentacion';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import {
  agregarSeguimiento,
  type RolArreglo,
  type TipoSeguimiento,
} from '../../../api/mantenimiento';
import { useEnvio } from '../../../consultas/useEnvio';
import { BorradorIdempotente } from '../../../utilidades/borradorIdempotente';
import type { Comprobante } from '../../../utilidades/comprobante';
import { CampoTexto } from '../../CampoTexto';
import { SelectorComprobante } from '../../pagos/SelectorComprobante';
import { Formulario } from '../Formulario';
import { BarraOpciones } from '../Opciones';
import { Apoyo } from '../Textos';

export const MAXIMO_NOTA = 500;

const TIPOS: readonly { clave: TipoSeguimiento; etiqueta: string }[] = [
  { clave: 'NOTA', etiqueta: 'Nota' },
  { clave: 'FOTO', etiqueta: 'Foto' },
  { clave: 'FACTURA', etiqueta: 'Factura' },
];

export function AgregarSeguimiento({
  rol,
  solicitudId,
  titulo,
  otra,
}: {
  rol: RolArreglo;
  solicitudId: string;
  /** Cómo se llama el arreglo. */
  titulo: string;
  otra: string;
}) {
  const router = useRouter();
  const envio = useEnvio(rol);
  const [borrador] = useState(() => new BorradorIdempotente());
  const [tipo, setTipo] = useState<TipoSeguimiento>('NOTA');
  const [texto, setTexto] = useState('');
  const [archivos, setArchivos] = useState<Partial<Record<TipoSeguimiento, Comprobante | null>>>(
    {},
  );
  const [error, setError] = useState<string | undefined>();
  const archivo = tipo === 'NOTA' ? null : (archivos[tipo] ?? null);

  function guardar() {
    if (tipo === 'NOTA' ? !texto.trim() : !archivo) {
      setError(
        tipo === 'NOTA'
          ? 'Escribe la nota.'
          : tipo === 'FOTO'
            ? 'Pon la foto.'
            : 'Pon la foto o el PDF de la factura.',
      );
      return;
    }
    const clave = borrador.claveParaEnvio([solicitudId, tipo, texto.trim()], archivo?.uri ?? null);
    void envio.enviar(() => agregarSeguimiento(rol, solicitudId, { tipo, texto, archivo }, clave), {
      alExito: () => router.back(),
    });
  }

  return (
    <Formulario
      titulo="¿Qué vas a agregar?"
      bajada={titulo}
      respaldo={rol === 'arrendador' ? '/mantenimiento' : '/solicitudes'}
      accion={{ titulo: 'Guardar', onPress: guardar }}
      enviando={envio.enviando}
      error={envio.error}
    >
      <BarraOpciones
        testID="tipo"
        rol="radio"
        accessibilityLabel="Qué vas a agregar"
        opciones={TIPOS}
        activa={tipo}
        onCambiar={(t) => {
          setTipo(t);
          setError(undefined);
          envio.setError(null);
        }}
      />
      {tipo === 'NOTA' ? null : (
        <SelectorComprobante
          key={tipo}
          que={tipo === 'FOTO' ? 'arreglo' : 'factura'}
          soloFoto={tipo === 'FOTO'}
          valor={archivo}
          error={error}
          onCambio={(nuevo) => {
            setArchivos((a) => ({ ...a, [tipo]: nuevo }));
            setError(undefined);
          }}
        />
      )}
      <CampoTexto
        etiqueta={tipo === 'NOTA' ? '¿Qué pasó?' : '¿Quieres decir algo? (opcional)'}
        valor={texto}
        onCambio={(t) => {
          setTexto(t);
          setError(undefined);
        }}
        error={tipo === 'NOTA' ? error : undefined}
        multiline
        maxLength={MAXIMO_NOTA}
      />
      <Apoyo>
        {tipo === 'FACTURA' && rol === 'arrendador'
          ? `${conMayuscula(otra)} no ve la factura si no le propones pagar.`
          : `${conMayuscula(otra)} también lo ve. Después no se puede borrar.`}
      </Apoyo>
    </Formulario>
  );
}
