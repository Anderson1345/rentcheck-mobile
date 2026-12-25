import { useState } from 'react';
import { View } from 'react-native';

import type { ContratoResumen, InquilinoFicha } from '../../../api/contratos';
import type { Inmueble, TipoUnidad } from '../../../api/inmuebles';
import { ocupacionPorUnidad } from '../../../contratos/ocupacion';
import { ETIQUETA_TIPO_UNIDAD } from '../../../inmuebles/etiquetas';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { Enlace } from '../Acciones';
import { GrupoCampos } from '../Formulario';
import { Dato } from '../Listas';
import { HojaConocidos } from '../nuevo-contrato/PasoQuien';
import { OpcionConCirculo, Opciones } from '../Opciones';
import { Grupo } from '../Pantalla';
import { Seccion } from '../Textos';
import type { PropsPaso } from './RegistrarArriendo';

const NOTA = 'Se usan los datos del último contrato que tuviste con esta persona.';
const TIPOS = Object.entries(ETIQUETA_TIPO_UNIDAD).map(([clave, etiqueta]) => ({
  clave: clave as TipoUnidad,
  etiqueta,
}));

interface Props extends PropsPaso {
  inmuebles: readonly Inmueble[];
  contratos: ContratoResumen[];
  inquilinos: readonly InquilinoFicha[];
}

/** Paso 1: el lugar (nuevo o uno que ya está) y la persona. */
export function PasoDonde({ datos, errores, cambiar, inmuebles, contratos, inquilinos }: Props) {
  const [escogiendo, setEscogiendo] = useState(false);
  const ocupadas = ocupacionPorUnidad(contratos);
  // Una con alguien adentro no admite otro arriendo; la escogida se ve aunque se haya ocupado.
  const libres = inmuebles.flatMap((i) =>
    (i.unidades ?? [])
      .filter((u) => !ocupadas[u.id]?.contratos.some((x) => x.estado === 'ACTIVO') || u.id === datos.unidadId)
      .map((u) => ({ id: u.id, nombre: u.nombre, direccion: i.direccion })),
  );
  const mio = datos.lugar === 'MIO' && libres.length > 0;
  const conocido = inquilinos.find((q) => q.id === datos.inquilinoId);

  return (
    <>
      {libres.length > 0 ? (
        <Grupo>
          <Seccion>¿Cuál es el lugar?</Seccion>
          <Opciones
            testID="lugar"
            accessibilityLabel="Cuál es el lugar"
            opciones={[
              { clave: 'MIO', etiqueta: 'Uno que ya agregué' },
              { clave: 'NUEVO', etiqueta: 'Uno nuevo' },
            ]}
            elegida={mio ? 'MIO' : 'NUEVO'}
            onElegir={(lugar) => cambiar({ lugar })}
          />
          {mio ? (
            <View accessibilityRole="radiogroup" accessibilityLabel="Lugares sin nadie">
              {libres.map((u) => (
                <OpcionConCirculo
                  key={u.id}
                  testID={`unidad-${u.id}`}
                  titulo={u.nombre}
                  detalle={u.direccion}
                  elegida={u.id === datos.unidadId}
                  onElegir={() => cambiar({ lugar: 'MIO', unidadId: u.id })}
                />
              ))}
              {errores.unidadId ? <Aviso mensaje={errores.unidadId} /> : null}
            </View>
          ) : null}
        </Grupo>
      ) : null}
      {mio ? null : (
        <>
          <GrupoCampos>
            <CampoTexto
              etiqueta="¿Cómo le dices al lugar?"
              valor={datos.lugarNombre}
              onCambio={(lugarNombre) => cambiar({ lugar: 'NUEVO', lugarNombre })}
              error={errores.lugarNombre}
              ayuda="Como tú lo conoces."
              keyboardType="default"
              autoCapitalize="sentences"
              maxLength={80}
              returnKeyType="next"
            />
            <CampoTexto
              etiqueta="Dirección"
              valor={datos.direccion}
              onCambio={(direccion) => cambiar({ lugar: 'NUEVO', direccion })}
              error={errores.direccion}
              keyboardType="default"
              autoCapitalize="words"
              maxLength={200}
              returnKeyType="next"
            />
            <CampoTexto
              etiqueta="Ciudad"
              valor={datos.ciudad}
              onCambio={(ciudad) => cambiar({ lugar: 'NUEVO', ciudad })}
              error={errores.ciudad}
              keyboardType="default"
              autoCapitalize="words"
              maxLength={80}
              returnKeyType="next"
            />
          </GrupoCampos>
          <Grupo>
            <Seccion>¿Qué es?</Seccion>
            <Opciones
              testID="tipo"
              accessibilityLabel="Qué es"
              opciones={TIPOS}
              elegida={datos.tipo}
              onElegir={(tipo) => cambiar({ lugar: 'NUEVO', tipo })}
            />
            {errores.tipo ? <Aviso mensaje={errores.tipo} /> : null}
          </Grupo>
        </>
      )}
      {conocido ? (
        <Grupo testID="persona-conocida">
          <Seccion>Quién lo tiene en arriendo</Seccion>
          <View>
            <Dato nombre="Nombre" valor={conocido.nombre} />
            <Dato nombre="Celular" valor={conocido.telefono} />
          </View>
          <Enlace alInicio titulo="Es otra persona" onPress={() => cambiar({ inquilinoId: null })} />
        </Grupo>
      ) : (
        <GrupoCampos titulo="Quién lo tiene en arriendo">
          <CampoTexto
            etiqueta="Nombre"
            valor={datos.nombre}
            onCambio={(nombre) => cambiar({ nombre })}
            error={errores.nombre}
            keyboardType="default"
            autoCapitalize="words"
            maxLength={120}
            returnKeyType="next"
          />
          <CampoTexto
            etiqueta="Celular"
            valor={datos.telefono}
            onCambio={(telefono) => cambiar({ telefono })}
            error={errores.telefono}
            ayuda="La cédula se pide después, solo si haces un documento."
            keyboardType="phone-pad"
            maxLength={20}
            returnKeyType="done"
          />
          {inquilinos.length > 0 ? (
            <Enlace
              alInicio
              titulo="Ya le he arrendado antes"
              onPress={() => setEscogiendo(true)}
            />
          ) : null}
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
            cambiar({ inquilinoId, nombre: '', telefono: '' });
          }}
          onNuevo={() => setEscogiendo(false)}
        />
      ) : null}
    </>
  );
}
