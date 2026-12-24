// Lo que comparten las pantallas del inquilino: contrato no encontrado y el aviso de un código pendiente.
import { type ReactNode, useEffect } from 'react';

import { useRefrescarContratosInquilino } from '../../consultas/inquilino';
import { useContratoSeleccionado } from '../../inquilino/ContratoSeleccionado';
import { useVincularPendiente } from '../../sesion/useVincularPendiente';
import { Aviso } from '../Aviso';
import { EstadoVacio } from '../v6/EstadoVacio';
import { Boton } from '../v6/Boton';
import { Grupo } from '../v6/Pantalla';

/** El servidor responde 404 igual para un contrato ajeno, desvinculado o cancelado. */
export function ContratoNoEncontrado({
  textoBoton,
  onPress,
}: {
  /** Sin acción cuando la cabecera ya ofrece «Volver». */
  textoBoton?: string;
  onPress?: () => void;
}) {
  return (
    <Grupo>
      <EstadoVacio
        dibujo="contrato"
        titulo="No encontramos este contrato"
        detalle="Puede que ya no esté vinculado a tu cuenta."
      />
      {textoBoton && onPress ? <Boton titulo={textoBoton} onPress={onPress} /> : null}
    </Grupo>
  );
}

/**
 * "Ya tengo cuenta": si la activación dejó un código pendiente, se vincula al entrar. Al terminar
 * se vuelve a pedir la lista de contratos y se selecciona el contrato vinculado. Es un hook para que el aviso
 * siga vivo aunque la pantalla cambie al llegar el contrato.
 */
export function useAvisoVinculacionPendiente(): ReactNode {
  const vinculacion = useVincularPendiente();
  const { seleccionar } = useContratoSeleccionado();
  const refrescar = useRefrescarContratosInquilino();
  const vinculadoId = vinculacion.estado === 'vinculado' ? vinculacion.contrato.id : null;

  useEffect(() => {
    if (vinculadoId === null) return;
    seleccionar(vinculadoId);
    void refrescar();
  }, [vinculadoId, seleccionar, refrescar]);

  if (vinculacion.estado === 'vinculando') {
    return <Aviso tono="informacion" mensaje="Agregando tu contrato…" />;
  }
  if (vinculacion.estado === 'vinculado') {
    return (
      <Aviso
        tono="exito"
        mensaje={`Contrato agregado: ${vinculacion.contrato.unidad.nombre}, ${vinculacion.contrato.inmueble.direccion}.`}
      />
    );
  }
  if (vinculacion.estado === 'error') return <Aviso mensaje={vinculacion.mensaje} />;
  return null;
}
