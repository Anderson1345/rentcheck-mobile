// Los tres pasos de un arriendo que ya existe, y cómo queda. Lo escrito se guarda solo, cifrado, mientras se escribe; si
// el envío queda sin respuesta, se guarda también su clave: volver a enviarlo no lo registra dos veces.
import { useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';

import type { ContratoResumen, InquilinoFicha } from '../../../api/contratos';
import { ErrorApi } from '../../../api/cliente';
import { type ArriendoExistente, registrarExistente } from '../../../api/existente';
import type { Inmueble } from '../../../api/inmuebles';
import { useEnvio } from '../../../consultas/useEnvio';
import {
  type BorradorExistente,
  borrarBorradorExistente,
  guardarBorradorExistente,
} from '../../../existente/borrador';
import {
  cuerpoExistente,
  type DatosExistente,
  type ErroresExistente,
  erroresExistente,
  esVivienda,
  PASO_DEL_CODIGO,
  pasoConErrores,
} from '../../../existente/reglas';
import { primerNombre } from '../../../pagos/presentacion';
import { hoyBogota } from '../../../utilidades/fechas';
import { generarClaveIdempotencia } from '../../../utilidades/idempotencia';
import { Aviso } from '../../Aviso';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { Etiqueta } from '../Listas';
import { Pantalla } from '../Pantalla';
import { ArriendoListo } from './ArriendoListo';
import { PasoDesde } from './PasoDesde';
import { PasoDonde } from './PasoDonde';
import { PasoCuantoPaga } from './PasoCuantoPaga';

const MS_GUARDAR = 500;

interface Props {
  arrendadorId: string;
  inicial: BorradorExistente;
  inmuebles: readonly Inmueble[];
  contratos: ContratoResumen[];
  inquilinos: readonly InquilinoFicha[];
  /** Con lo escrito, para que quien lo abrió lo conserve. */
  onSalir: (datos: DatosExistente) => void;
  /** Los datos son para responder una invitación: no se registra nada ni se guarda un borrador. */
  invitacion?: {
    /** Con todo lleno, se pasa a revisarlo. */
    onRevisar: (datos: DatosExistente) => void;
    /** Lo que respondió el servidor cuando se intentó enviar. */
    error: string | null;
    /** Algo que no deja seguir con las cuentas desde ese mes. */
    revisarDesde: (datos: DatosExistente) => string | null;
  };
}

export interface PropsPaso {
  datos: DatosExistente;
  errores: ErroresExistente;
  cambiar: (parcial: Partial<DatosExistente>) => void;
  hoy: string;
}

export function RegistrarArriendo({
  arrendadorId,
  inicial,
  inmuebles,
  contratos,
  inquilinos,
  onSalir,
  invitacion,
}: Props) {
  const envio = useEnvio('arrendador');
  const [hoy] = useState(() => hoyBogota());
  const [paso, setPaso] = useState(inicial.paso);
  const [datos, setDatos] = useState(inicial.datos);
  const [clave, setClave] = useState(inicial.clave);
  const [errores, setErrores] = useState<ErroresExistente>({});
  const [listo, setListo] = useState<ArriendoExistente | null>(null);
  /** Lo último, para guardarlo aunque se salga antes de que pase la espera. */
  const porGuardar = useRef<BorradorExistente | null>(null);

  // Se guarda un momento después de lo último que se escribió, y al salir.
  const tocado = datos !== inicial.datos || paso !== inicial.paso;
  useEffect(() => {
    if (listo || !tocado || invitacion) return undefined;
    porGuardar.current = { paso, datos, clave };
    const espera = setTimeout(() => {
      porGuardar.current = null;
      void guardarBorradorExistente(arrendadorId, { paso, datos, clave });
    }, MS_GUARDAR);
    return () => clearTimeout(espera);
  }, [arrendadorId, paso, datos, clave, listo, tocado, invitacion]);
  useEffect(
    () => () => {
      if (porGuardar.current) void guardarBorradorExistente(arrendadorId, porGuardar.current);
    },
    [arrendadorId],
  );

  const { enviando } = envio;
  useEffect(() => {
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      if (enviando) return true;
      if (listo) return false;
      if (paso === 0) {
        // Sin borrador, salir así perdería lo escrito.
        if (!invitacion) return false;
        onSalir(datos);
        return true;
      }
      setPaso(paso - 1);
      return true;
    });
    return () => suscripcion.remove();
  }, [enviando, listo, paso, invitacion, onSalir, datos]);

  const conocido = inquilinos.find((q) => q.id === datos.inquilinoId);
  const nombreCompleto = (conocido?.nombre ?? datos.nombre).trim();
  const nombre = primerNombre(nombreCompleto);
  if (listo) return <ArriendoListo arriendo={listo} nombre={nombreCompleto} />;

  const unidad = inmuebles.flatMap((i) => i.unidades ?? []).find((u) => u.id === datos.unidadId);
  const contexto = { hoy, vivienda: esVivienda(datos, unidad) };

  function cambiar(parcial: Partial<DatosExistente>) {
    setDatos((d) => ({ ...d, ...parcial }));
    // Otros datos son otro envío.
    setClave(null);
    envio.setError(null);
    setErrores((e) => {
      const quedan = { ...e };
      for (const campo of Object.keys(parcial)) delete quedan[campo as keyof DatosExistente];
      return quedan;
    });
  }

  function atras() {
    if (enviando) return;
    envio.setError(null);
    setErrores({});
    if (paso === 0) onSalir(datos);
    else setPaso(paso - 1);
  }

  function seguir() {
    const encontrados = erroresExistente(paso, datos, contexto);
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;
    if (paso < 2) {
      envio.setError(null);
      setPaso(paso + 1);
      return;
    }
    // Un borrador viejo puede traer algo que hoy ya no vale.
    const pendiente = pasoConErrores(datos, contexto);
    if (pendiente !== null) {
      setPaso(pendiente);
      setErrores(erroresExistente(pendiente, datos, contexto));
      return;
    }
    if (invitacion) {
      const fuera = invitacion.revisarDesde(datos);
      if (fuera) envio.setError(fuera);
      else invitacion.onRevisar(datos);
      return;
    }
    void envio.enviar(
      async () => {
        const suya = clave ?? generarClaveIdempotencia();
        setClave(suya);
        porGuardar.current = null;
        await guardarBorradorExistente(arrendadorId, { paso, datos, clave: suya });
        return registrarExistente(cuerpoExistente(datos, hoy), suya);
      },
      {
        alExito: (arriendo) => {
          porGuardar.current = null;
          setListo(arriendo);
          void borrarBorradorExistente();
        },
        atender: (falla) => {
          const destino =
            falla instanceof ErrorApi && falla.codigo ? PASO_DEL_CODIGO[falla.codigo] : undefined;
          // Se vuelve a donde se arregla; el mensaje sigue junto al botón.
          if (destino !== undefined) setPaso(destino);
          return false;
        },
      },
    );
  }

  const TITULOS = [
    {
      titulo: '¿Quién vive ahí?',
      bajada: invitacion
        ? 'Ya llenamos lo que te compartieron. Corrige lo que no esté bien'
        : 'No tienes que hacer otro contrato',
    },
    {
      titulo: nombre ? `¿Cuánto paga ${nombre}?` : '¿Cuánto paga?',
      bajada: 'Si no recuerdas algo, pon un aproximado',
    },
    {
      titulo: '¿Desde cuándo llevamos las cuentas?',
      bajada: 'Lo de antes no aparece como deuda',
    },
  ];
  const props: PropsPaso = { datos, errores, cambiar, hoy };
  return (
    <Pantalla
      key={paso}
      // Lo escrito queda en el borrador o, si es de una invitación, en quien la abrió.
      conBorrador
      testID={`existente-paso-${paso + 1}`}
      cabecera={
        <CabeceraTitulo
          {...TITULOS[paso]}
          onVolver={atras}
          derecha={<Etiqueta sobreGris texto={`${paso + 1} de 3`} />}
        />
      }
      pie={
        <>
          {envio.error || (invitacion?.error && !tocado) ? (
            <Aviso mensaje={envio.error ?? invitacion?.error ?? ''} />
          ) : null}
          <Boton
            testID="seguir-existente"
            titulo={paso < 2 ? 'Siguiente' : invitacion ? 'Revisar los datos' : 'Guardar'}
            detalle={paso < 2 || invitacion ? undefined : `${nombre} no recibe nada todavía`}
            cargando={enviando}
            tituloCargando="Guardando…"
            onPress={seguir}
          />
        </>
      }
    >
      {paso === 0 ? (
        <PasoDonde {...props} inmuebles={inmuebles} contratos={contratos} inquilinos={inquilinos} />
      ) : paso === 1 ? (
        <PasoCuantoPaga {...props} vivienda={contexto.vivienda !== false} />
      ) : (
        <PasoDesde {...props} nombre={nombre} />
      )}
    </Pantalla>
  );
}
