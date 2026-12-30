// Varias personas en una sola tarjeta, cada una con lo que viene o lo último que hubo.
import { View } from 'react-native';

import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { Monograma } from '@shared/components/Monograma';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { EnLaLista } from '../use-cases/loQueViene';
import { useLoQueSeDice } from './aspecto';

export interface PropsTarjetaDePersonas {
  readonly personas: readonly EnLaLista[];
  readonly hoy: string;
  readonly alAbrir: (id: string) => void;
}

export function TarjetaDePersonas({ personas, hoy, alAbrir }: PropsTarjetaDePersonas) {
  const decir = useLoQueSeDice(hoy);
  return (
    <GrupoFilas>
      {personas.map(({ persona: { id, nombre }, dice }) => (
        <Fila
          key={id}
          nombre={nombre}
          linea={dice === null ? null : decir(dice)}
          alAbrir={() => alAbrir(id)}
        />
      ))}
    </GrupoFilas>
  );
}

function Fila({
  nombre,
  linea,
  alAbrir,
}: {
  readonly nombre: string;
  readonly linea: string | null;
  readonly alAbrir: () => void;
}) {
  const { colores, espaciado } = useTema();
  return (
    <Pulsable
      onPress={alAbrir}
      accessibilityLabel={nombre}
      {...(linea === null ? {} : { accessibilityValue: { text: linea } })}
      estiloInterior={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.md,
        paddingVertical: espaciado.sm + espaciado.xs,
      }}
    >
      <Monograma nombre={nombre} tinte="arcilla" />
      <View style={{ flex: 1, gap: 2 }}>
        <Texto nivel="boton">{nombre}</Texto>
        {linea === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {linea}
          </Texto>
        )}
      </View>
      <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
    </Pulsable>
  );
}
