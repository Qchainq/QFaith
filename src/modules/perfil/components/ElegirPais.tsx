// El país, por su nombre. Son 250: sin buscador habría que recorrerlos.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Fila } from '@shared/components/Fila';
import { Icono } from '@shared/components/Icono';
import { Lista } from '@shared/components/Lista';
import { Texto } from '@shared/components/Texto';
import { palabrasDe, prepararTexto, tienePalabra } from '@shared/services/contenido/palabras';
import { useTema } from '@shared/theme/ProveedorTema';

import { PAISES } from '../models/paises';

export interface PropsElegirPais {
  /** `null` es que no lo ha dicho. */
  readonly valor: string | null;
  readonly alElegir: (pais: string | null) => void;
}

interface Pais {
  readonly codigo: string | null;
  readonly nombre: string;
  readonly preparado: string;
}

export function ElegirPais({ valor, alElegir }: PropsElegirPais) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const [buscado, setBuscado] = useState('');

  const todos = useMemo<readonly Pais[]>(
    () =>
      PAISES.map((codigo) => {
        const nombre = t(`perfil.paises.${codigo}`);
        return { codigo, nombre, preparado: prepararTexto(nombre) };
      }).sort((uno, otro) => uno.nombre.localeCompare(otro.nombre, i18n.language)),
    [t, i18n.language],
  );
  const palabras = palabrasDe(buscado);
  // El elegido va arriba: entre 250, no se vería cuál es.
  const elegido = todos.filter(({ codigo }) => codigo === valor);
  const visibles: readonly Pais[] =
    palabras.length === 0
      ? [
          ...elegido,
          { codigo: null, nombre: t('perfil.paisSinDecir'), preparado: '' },
          ...todos.filter(({ codigo }) => codigo !== valor),
        ]
      : todos.filter(({ preparado }) => palabras.every((una) => tienePalabra(preparado, una)));

  return (
    <View style={{ flex: 1, gap: espaciado.sm }}>
      <CampoTexto
        etiqueta={t('perfil.buscarPais')}
        value={buscado}
        onChangeText={setBuscado}
        autoCorrect={false}
        returnKeyType="search"
      />
      <Lista
        data={visibles}
        separacion="xs"
        keyExtractor={({ codigo }) => codigo ?? '-'}
        ListEmptyComponent={
          <Texto tono="secundario" accessibilityLiveRegion="polite">
            {t('perfil.paisNoEncontrado')}
          </Texto>
        }
        renderItem={({ item: { codigo, nombre } }) => (
          <Fila
            titulo={nombre}
            alPulsar={() => alElegir(codigo)}
            elegida={codigo === valor}
            fin={
              codigo === valor ? (
                <Icono nombre="hecho" color={colores.acento} tamano={20} />
              ) : (
                <View />
              )
            }
          />
        )}
      />
    </View>
  );
}
