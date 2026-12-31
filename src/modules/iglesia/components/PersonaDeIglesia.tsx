// Alguien de la iglesia, con el nombre que ha elegido para ella.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Monograma } from '@shared/components/Monograma';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

export interface PropsPersonaDeIglesia {
  readonly nombre: string | null;
  /** Lo que se lee primero, si no es el nombre: por qué pide oración. */
  readonly titulo?: string;
  readonly detalle?: string;
  readonly fin?: ReactNode;
}

const TINTES: readonly NombreTinte[] = ['arcilla', 'azul', 'dorado', 'oliva'];

/** Cada persona, siempre del mismo color. */
export function tinteDePersona(nombre: string | null): NombreTinte {
  const suma = [...(nombre ?? '')].reduce((va, letra) => va + (letra.codePointAt(0) ?? 0), 0);
  return TINTES[suma % TINTES.length] ?? 'arcilla';
}

/** La misma, como línea de una tarjeta de varias. */
export function PersonaEnFila(persona: PropsPersonaDeIglesia) {
  const { espaciado } = useTema();
  return (
    <View style={{ paddingVertical: espaciado.sm + espaciado.xs }}>
      <PersonaDeIglesia {...persona} />
    </View>
  );
}

export function PersonaDeIglesia({ nombre, titulo, detalle, fin }: PropsPersonaDeIglesia) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm + espaciado.xs }}>
      <Monograma nombre={nombre} tinte={tinteDePersona(nombre)} />
      <View style={{ flex: 1 }}>
        <Texto nivel="boton">{titulo ?? nombre ?? t('iglesia.sinNombre')}</Texto>
        {detalle === undefined ? null : (
          <Texto nivel="nota" tono="secundario">
            {detalle}
          </Texto>
        )}
      </View>
      {fin}
    </View>
  );
}
