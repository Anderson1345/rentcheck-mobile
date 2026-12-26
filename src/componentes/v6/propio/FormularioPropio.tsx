// Los datos de un arriendo que lleva quien vive ahí: para empezar y para corregirlos.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  corregirMiArriendo,
  crearMiArriendo,
  type CuerpoMiArriendo,
  type MiArriendo,
} from '../../../api/miArriendo';
import { useEnvio } from '../../../consultas/useEnvio';
import { mesYAnio } from '../../../contratos/presentacion';
import { conMayuscula } from '../../../pagos/presentacion';
import { elegirArriendoPropio } from '../../../miArriendo/elegido';
import { BorradorIdempotente } from '../../../utilidades/borradorIdempotente';
import { hoyBogota } from '../../../utilidades/fechas';
import { CampoDinero } from '../../CampoDinero';
import { CampoTexto, EtiquetaCampo } from '../../CampoTexto';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { DiaDePago } from '../DiaDePago';
import { Formulario } from '../Formulario';
import { RespuestaPuesta } from '../RespuestaPuesta';
import { Apoyo } from '../Textos';
import { rutaPropia } from './rutas';

const MAXIMO = 80;

interface Errores {
  lugar?: string;
  valor?: string;
  dia?: string;
}

export function FormularioPropio({ arriendo }: { arriendo?: MiArriendo }) {
  const router = useRouter();
  const envio = useEnvio('inquilino');
  const [borrador] = useState(() => new BorradorIdempotente());
  const [hoy] = useState(() => hoyBogota());
  const [lugar, setLugar] = useState(arriendo?.lugar ?? '');
  const [valor, setValor] = useState<number | null>(arriendo?.valor_centavos ?? null);
  const [dia, setDia] = useState(arriendo ? String(arriendo.dia_pago) : '');
  const [nombre, setNombre] = useState(arriendo?.nombre_arrendador ?? '');
  const [desde, setDesde] = useState(arriendo?.desde.slice(0, 7) ?? hoy.slice(0, 7));
  const [errores, setErrores] = useState<Errores>({});
  const limpiar = (campo: keyof Errores) => setErrores((e) => ({ ...e, [campo]: undefined }));

  function guardar() {
    const numero = Number(dia);
    const nuevos: Errores = {
      ...(lugar.trim() ? {} : { lugar: 'Ponle un nombre.' }),
      ...(valor !== null && valor > 0 ? {} : { valor: 'Escribe cuánto pagas.' }),
      ...(Number.isInteger(numero) && numero >= 1 && numero <= 31
        ? {}
        : { dia: 'Escoge un día del 1 al 31.' }),
    };
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0 || valor === null) return;
    const cuerpo: CuerpoMiArriendo = {
      lugar: lugar.trim(),
      valor_centavos: valor,
      dia_pago: numero,
      desde,
      // Borrarlo también es un cambio: sin mandarlo, quedaría el de antes.
      ...(nombre.trim() || arriendo?.nombre_arrendador
        ? { nombre_arrendador: nombre.trim() }
        : {}),
    };
    if (arriendo) {
      const antes = { ...arriendo, desde: arriendo.desde.slice(0, 7) };
      const cambios = Object.fromEntries(
        Object.entries(cuerpo).filter(([k, v]) => antes[k as keyof typeof antes] !== v),
      );
      if (Object.keys(cambios).length === 0) {
        router.back();
        return;
      }
      void envio.enviar(() => corregirMiArriendo(arriendo.id, cambios), {
        alExito: () => router.back(),
      });
      return;
    }
    const clave = borrador.claveParaEnvio([JSON.stringify(cuerpo)], null);
    void envio.enviar(() => crearMiArriendo(cuerpo, clave), {
      alExito: ({ id }) => {
        elegirArriendoPropio(id);
        router.replace(rutaPropia(id));
      },
    });
  }

  return (
    <Formulario
      titulo={arriendo ? 'Corregir los datos' : 'Cuéntanos de tu arriendo'}
      bajada="Solo lo ves tú, hasta que invites a alguien"
      respaldo="/mi-panel"
      accion={{ titulo: arriendo ? 'Guardar' : 'Empezar', onPress: guardar }}
      enviando={envio.enviando}
      error={envio.error}
    >
      <CampoTexto
        etiqueta="¿Cómo le dices al lugar?"
        valor={lugar}
        onCambio={(t) => {
          setLugar(t);
          limpiar('lugar');
        }}
        error={errores.lugar}
        placeholder="Mi apartamento"
        maxLength={MAXIMO}
      />
      <View style={{ gap: 6 }}>
        <EtiquetaCampo>¿Cuánto pagas al mes?</EtiquetaCampo>
        <CampoDinero
          grande
          etiqueta="¿Cuánto pagas al mes?"
          valorCentavos={valor}
          onCambio={(v) => {
            setValor(v);
            limpiar('valor');
          }}
          error={errores.valor}
        />
      </View>
      <DiaDePago
        titulo="¿Qué día pagas?"
        valor={dia}
        onCambio={(d) => {
          setDia(d);
          limpiar('dia');
        }}
        error={errores.dia}
      />
      <CampoTexto
        etiqueta="¿Quién te arrienda? (opcional)"
        valor={nombre}
        onCambio={setNombre}
        ayuda="Como tú le dices. No le avisamos nada."
        autoCapitalize="words"
        maxLength={MAXIMO}
      />
      <RespuestaPuesta
        testID="respuesta-desde"
        pregunta="Anotas desde"
        respuesta={conMayuscula(mesYAnio(`${desde}-01`))}
      >
        {(cerrar) => (
          <>
            <SelectorFecha
              etiqueta="Desde qué mes"
              valor={`${desde}-01`}
              hoy={hoy}
              maximo={hoy}
              onCambio={(f) => {
                setDesde(f.slice(0, 7));
                cerrar();
              }}
            />
            <Apoyo>Escoge cualquier día: cuenta el mes completo.</Apoyo>
          </>
        )}
      </RespuestaPuesta>
    </Formulario>
  );
}
