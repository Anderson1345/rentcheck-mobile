import { useState } from 'react';
import { View } from 'react-native';

import type { ContratoResumen, InquilinoFicha } from '../../../api/contratos';
import type { BorradorContrato, ErroresPaso } from '../../../contratos/esquemas';
import { esCerrado } from '../../../contratos/lectura';
import { v6 } from '../../../tema';
import { CampoTexto } from '../../CampoTexto';
import { HojaInferior } from '../HojaInferior';
import { Boton } from '../Boton';
import { GrupoCampos } from '../Formulario';
import { Dato, Fila } from '../Listas';
import { Opciones } from '../Opciones';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';

interface Props {
  valores: BorradorContrato;
  errores: ErroresPaso;
  inquilinos: InquilinoFicha[];
  /** De dónde se conoce a cada persona. */
  contratos: ContratoResumen[];
  cambiar: (parcial: Partial<BorradorContrato>) => void;
  /** Escogió a alguien de la lista: no falta nada más en este paso. */
  onElegido: () => void;
  /** El primer nombre de quien preguntó por el anuncio: es lo único que se ve de esa persona en la conversación. */
  enConversacion?: string;
}

const NOTA =
  'Se usarán los datos de tu último contrato con esta persona. Si cambiaron, escoge «Alguien nuevo» con la misma cédula.';

/** «Contrato de Apto 101» o «Tuvo contrato de Apto 101». */
function deDonde(id: string, contratos: ContratoResumen[]): string | null {
  const suyos = contratos.filter((x) => x.inquilino.id === id);
  const vigente = suyos.find((x) => !esCerrado(x));
  if (vigente) return `Contrato de ${vigente.unidad.nombre}`;
  return suyos[0] ? `Tuvo contrato de ${suyos[0].unidad.nombre}` : null;
}

/** Paso 2: alguien nuevo o alguien que ya arrendó. Solo se guarda lo que el contrato lleva. */
export function PasoQuien({ valores, errores, inquilinos, contratos, cambiar, onElegido, enConversacion }: Props) {
  const [escogiendo, setEscogiendo] = useState(false);
  const conocido = valores.modoInquilino === 'existente' && inquilinos.length > 0;
  const elegido = inquilinos.find((q) => q.id === valores.inquilinoId);

  return (
    <>
      {inquilinos.length > 0 ? (
        <Opciones
          testID="modo-inquilino"
          accessibilityLabel="¿Ya lo conoces?"
          opciones={[
            { clave: 'nuevo', etiqueta: 'Alguien nuevo' },
            { clave: 'existente', etiqueta: 'Ya lo conozco' },
          ]}
          elegida={conocido ? 'existente' : 'nuevo'}
          onElegir={(modo) => {
            if (modo === 'existente') setEscogiendo(true);
            else cambiar({ modoInquilino: 'nuevo' });
          }}
        />
      ) : null}

      {conocido ? (
        <Grupo testID="inquilino-conocido">
          {elegido ? (
            <View>
              <Dato nombre="Nombre" valor={elegido.nombre} />
              <Dato nombre="Cédula" valor={elegido.cedula ?? 'Sin cédula'} />
              <Dato nombre="Celular" valor={elegido.telefono} />
            </View>
          ) : null}
          {errores.inquilinoId ? (
            <Cuerpo accessibilityLiveRegion="polite" color={v6.colores.rojo}>
              {errores.inquilinoId}
            </Cuerpo>
          ) : null}
          <Apoyo>{NOTA}</Apoyo>
          <Boton
            variante="secundario"
            titulo={elegido ? 'Escoger a otra persona' : 'Escoger de la lista'}
            onPress={() => setEscogiendo(true)}
          />
        </Grupo>
      ) : (
        <GrupoCampos>
          <CampoTexto
            etiqueta="Nombre completo"
            valor={valores.nombre}
            onCambio={(nombre) => cambiar({ nombre })}
            error={errores.nombre}
            ayuda={enConversacion ? 'Escríbelo completo, como sale en su cédula.' : undefined}
            autoCapitalize="words"
            returnKeyType="next"
          />
          <CampoTexto
            etiqueta="Cédula"
            valor={valores.documento}
            onCambio={(documento) => cambiar({ documento })}
            error={errores.documento}
            autoCapitalize="characters"
            returnKeyType="next"
            ayuda={
              enConversacion
                ? 'Con ella confirma que es la persona y acepta el contrato.'
                : 'Si ya usa RentCheck, el contrato le aparece en su cuenta.'
            }
          />
          <CampoTexto
            etiqueta="Celular"
            valor={valores.telefono}
            onCambio={(telefono) => cambiar({ telefono })}
            error={errores.telefono}
            keyboardType="phone-pad"
            returnKeyType="done"
            ayuda={enConversacion ? 'Queda escrito en el contrato.' : 'Ahí le mandas el código para entrar.'}
          />
        </GrupoCampos>
      )}

      {escogiendo ? (
        <HojaConocidos
          nota={NOTA}
          inquilinos={inquilinos}
          contratos={contratos}
          onCerrar={() => setEscogiendo(false)}
          onElegir={(inquilinoId) => {
            setEscogiendo(false);
            cambiar({ modoInquilino: 'existente', inquilinoId });
            onElegido();
          }}
          onNuevo={() => {
            setEscogiendo(false);
            cambiar({ modoInquilino: 'nuevo' });
          }}
        />
      ) : null}
    </>
  );
}

/** Las personas que ya le arriendan o le arrendaron. */
export function HojaConocidos({
  nota,
  inquilinos,
  contratos,
  onElegir,
  onNuevo,
  onCerrar,
}: {
  nota: string;
  inquilinos: readonly InquilinoFicha[];
  contratos: ContratoResumen[];
  onElegir: (id: string) => void;
  onNuevo: () => void;
  onCerrar: () => void;
}) {
  return (
    <HojaInferior visible onCerrar={onCerrar} accessibilityLabel="¿A quién le arriendas?">
      <Grupo>
        <Seccion>¿A quién le arriendas?</Seccion>
        <Apoyo>{nota}</Apoyo>
        {inquilinos.map((q) => (
          <Fila
            key={q.id}
            dibujo="cedula"
            titulo={q.nombre}
            detalle={[
              deDonde(q.id, contratos),
              q.cedula ? `Cédula ${q.cedula}` : 'Sin cédula',
              q.vinculado ? 'Ya usa RentCheck' : 'Aún no usa RentCheck',
            ]
              .filter(Boolean)
              .join('. ')}
            onPress={() => onElegir(q.id)}
          />
        ))}
        <Boton variante="secundario" titulo="Es alguien nuevo" onPress={onNuevo} />
      </Grupo>
    </HojaInferior>
  );
}
