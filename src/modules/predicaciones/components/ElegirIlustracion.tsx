// «Traer una mía»: buscar entre las apuntadas y elegir una para el bosquejo.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Lista } from '@shared/components/Lista';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Ilustracion, Predicacion } from '../models/predicacion';
import { buscarIlustraciones, ilustracionesConSusUsos } from '../use-cases/ilustraciones';
import { TarjetaDeIlustracion } from './TarjetaDeIlustracion';

export interface PropsElegirIlustracion {
  readonly ilustraciones: readonly Ilustracion[];
  readonly predicaciones: readonly Predicacion[];
  readonly alElegir: (ilustracion: Ilustracion) => void;
  readonly alVerTodas: () => void;
}

export function ElegirIlustracion({
  ilustraciones,
  predicaciones,
  alElegir,
  alVerTodas,
}: PropsElegirIlustracion) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [busqueda, setBusqueda] = useState('');
  const todas = useMemo(
    () => ilustracionesConSusUsos(ilustraciones, predicaciones),
    [ilustraciones, predicaciones],
  );
  if (todas.length === 0) {
    return (
      <EstadoVacio
        icono="foto"
        tinte="arcilla"
        mensaje={t('predicaciones.ilustraciones.traerVacio')}
      >
        <Boton
          variante="secundario"
          etiqueta={t('predicaciones.ilustraciones.irAEllas')}
          onPress={alVerTodas}
        />
      </EstadoVacio>
    );
  }
  return (
    <View style={{ flex: 1, gap: espaciado.md }}>
      <View style={{ zIndex: 1 }}>
        <BuscarIlustracion valor={busqueda} alCambiar={setBusqueda} />
      </View>
      <Lista
        data={buscarIlustraciones(todas, busqueda)}
        keyExtractor={({ ilustracion }) => ilustracion.id}
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          <Texto tono="secundario">{t('predicaciones.ilustraciones.sinResultados')}</Texto>
        }
        renderItem={({ item }) => (
          <TarjetaDeIlustracion {...item} alPulsar={() => alElegir(item.ilustracion)} />
        )}
      />
    </View>
  );
}

export function BuscarIlustracion({
  valor,
  alCambiar,
}: {
  readonly valor: string;
  readonly alCambiar: (valor: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <CampoTexto
      etiqueta={t('predicaciones.ilustraciones.buscar')}
      placeholder={t('predicaciones.ilustraciones.buscar')}
      enPildora="buscar"
      value={valor}
      onChangeText={alCambiar}
      autoCorrect={false}
      returnKeyType="search"
    />
  );
}
