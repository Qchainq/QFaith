// Varias peticiones en una sola tarjeta: por qué se ora, y por quién.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { enumerar } from '@shared/i18n/enumerar';
import { diaDe, fechaBreve } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Peticion } from '../models/peticion';

export interface PropsTarjetaDePeticiones {
  readonly peticiones: readonly Peticion[];
  readonly alAbrir: (peticion: Peticion) => void;
}

export function TarjetaDePeticiones({ peticiones, alAbrir }: PropsTarjetaDePeticiones) {
  return (
    <GrupoFilas>
      {peticiones.map((peticion) => (
        <Fila key={peticion.id} peticion={peticion} alAbrir={() => alAbrir(peticion)} />
      ))}
    </GrupoFilas>
  );
}

function Fila({
  peticion: { titulo, detalle, categoria, personas, estado, respondidaEn },
  alAbrir,
}: {
  readonly peticion: Peticion;
  readonly alAbrir: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const hoy = diaDe(new Date().toISOString());
  const pie = [
    ...(estado === 'answered' && respondidaEn !== null
      ? [
          t('oracion.respondidaEl', {
            fecha: fechaBreve(diaDe(respondidaEn), i18n.language, hoy),
          }),
        ]
      : []),
    ...(categoria === null ? [] : [t(`oracion.categorias.${categoria}`)]),
    ...(personas.length === 0 ? [] : [enumerar(personas, i18n.language)]),
  ].join(' · ');

  return (
    <Pulsable
      onPress={alAbrir}
      accessibilityLabel={titulo}
      {...(pie === '' ? {} : { accessibilityValue: { text: pie } })}
      estiloInterior={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm + espaciado.xs,
        paddingVertical: espaciado.md - 2,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Texto nivel="boton">{titulo}</Texto>
        {detalle === '' ? null : (
          <Texto nivel="nota" tono="secundario" numberOfLines={2}>
            {detalle}
          </Texto>
        )}
        {pie === '' ? null : (
          <Texto nivel="pie" tono="acento" numberOfLines={1} style={{ marginTop: 2 }}>
            {pie}
          </Texto>
        )}
      </View>
      <Icono nombre="seguir" color={colores.textoSecundario} tamano={20} />
    </Pulsable>
  );
}
