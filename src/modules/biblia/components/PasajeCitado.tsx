// El pasaje del que habla una nota: su cita y lo que dice, tal como se tiene marcado.
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Versiculo } from '../models/biblia';
import type { SubrayadoSituado } from '../models/guardado';
import { TextoVersiculo } from './TextoVersiculo';

export interface PropsPasajeCitado {
  /** «Salmo 1:2». */
  readonly referencia: string;
  /** Vacío si no ha llegado, o si es del capítulo entero. */
  readonly versiculos: readonly Versiculo[];
  readonly subrayados: readonly SubrayadoSituado[];
  /** `null` si no hay a dónde ir, o si ya se viene de él. */
  readonly alAbrir: (() => void) | null;
}

export function PasajeCitado({ referencia, versiculos, subrayados, alAbrir }: PropsPasajeCitado) {
  const { colores, espaciado, radios } = useTema();
  const caja = {
    gap: espaciado.xs,
    padding: espaciado.md,
    borderRadius: radios.lg,
    backgroundColor: colores.fondo,
  };
  const dentro = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}>
        <Texto nivel="boton" style={{ flex: 1 }}>
          {referencia}
        </Texto>
        {alAbrir === null ? null : (
          <Icono nombre="seguir" color={colores.textoSecundario} tamano={20} />
        )}
      </View>
      {versiculos.map((versiculo) => (
        <TextoVersiculo
          key={versiculo.numero}
          versiculo={versiculo}
          subrayados={subrayados}
          sinNumero={versiculos.length === 1}
        />
      ))}
    </>
  );
  return alAbrir === null ? (
    <View style={caja}>{dentro}</View>
  ) : (
    <Pulsable onPress={alAbrir} accessibilityLabel={referencia} estiloInterior={caja}>
      {dentro}
    </Pulsable>
  );
}
