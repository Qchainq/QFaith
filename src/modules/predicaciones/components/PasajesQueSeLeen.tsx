// Los pasajes de una predicación, para leerlos sin salir del taller. De uno en uno: con
// varios, arriba se elige cuál.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { TextoDelPasaje } from '@modules/biblia/components/TextoDelPasaje';
import { useSubrayadosSituados } from '@modules/biblia/hooks/useBiblia';
import type { SubrayadoSituado } from '@modules/biblia/models/guardado';
import { Boton } from '@shared/components/Boton';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Texto } from '@shared/components/Texto';
import {
  claveDeReferencia,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

/** De un capítulo largo se ve el principio: debajo hay más cosas, y el resto está a un toque. */
const DE_UN_VISTAZO = 8;

export interface PropsPasajesQueSeLeen {
  readonly pasajes: readonly Referencia[];
  /** Cuánto se agranda la letra al leer. */
  readonly letra: number;
  /** Lo abre en la Biblia. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alQuitar?: (pasaje: Referencia) => void;
}

/** Con varios, cuál se lee. Con uno no hay nada que elegir. */
export function FichasDePasajes({
  pasajes,
  elegido,
  alElegir,
}: {
  readonly pasajes: readonly Referencia[];
  readonly elegido: Referencia;
  readonly alElegir: (clave: string) => void;
}) {
  const { t } = useTranslation();
  if (pasajes.length === 1) return null;
  return (
    <Fichas>
      {pasajes.map((uno) => (
        <Ficha
          key={claveDeReferencia(uno)}
          etiqueta={referenciaLegible(t, uno)}
          elegida={uno === elegido}
          alPulsar={() => alElegir(claveDeReferencia(uno))}
        />
      ))}
    </Fichas>
  );
}

export function EnLaBiblia({
  pasaje,
  alLeer,
}: {
  readonly pasaje: Referencia;
  readonly alLeer: (pasaje: Referencia) => void;
}) {
  const { t } = useTranslation();
  return (
    <Boton
      variante="texto"
      compacto
      icono="biblia"
      estilo={{ alignSelf: 'flex-start' }}
      etiqueta={t('predicaciones.pasaje.enLaBiblia')}
      accessibilityLabel={t('predicaciones.pasaje.abrirEnLaBiblia', {
        pasaje: referenciaLegible(t, pasaje),
      })}
      onPress={() => alLeer(pasaje)}
    />
  );
}

/** Lo que se le ha marcado encima. */
export function useSubrayadosDe(pasaje: Referencia | undefined): readonly SubrayadoSituado[] {
  const subrayados = useSubrayadosSituados();
  return (subrayados.data ?? []).filter(
    ({ libro, capitulo }) => libro === pasaje?.libro && capitulo === pasaje.capitulo,
  );
}

export function PasajesQueSeLeen({ pasajes, letra, alLeer, alQuitar }: PropsPasajesQueSeLeen) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [clave, setClave] = useState<string | null>(null);
  // Se ha podido quitar el que se leía.
  const pasaje = pasajes.find((uno) => claveDeReferencia(uno) === clave) ?? pasajes[0];
  const subrayados = useSubrayadosDe(pasaje);
  if (pasaje === undefined) return null;
  const legible = referenciaLegible(t, pasaje);

  return (
    <View style={{ gap: espaciado.md }}>
      <FichasDePasajes pasajes={pasajes} elegido={pasaje} alElegir={setClave} />
      {pasajes.length === 1 ? (
        <Texto nivel="subtitulo" serif accessibilityRole="header">
          {legible}
        </Texto>
      ) : null}
      <TextoDelPasaje
        // Uno que se pidió entero no abre entero el siguiente.
        key={claveDeReferencia(pasaje)}
        pasaje={pasaje}
        letra={letra}
        subrayados={subrayados}
        comoMucho={DE_UN_VISTAZO}
      />
      {alLeer === undefined && alQuitar === undefined ? null : (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          {alLeer === undefined ? null : <EnLaBiblia pasaje={pasaje} alLeer={alLeer} />}
          {alQuitar === undefined ? null : (
            <Boton
              variante="texto"
              compacto
              etiqueta={t('predicaciones.pasaje.quitar')}
              accessibilityLabel={t('biblia.enlazar.quitar', { pasaje: legible })}
              onPress={() => alQuitar(pasaje)}
            />
          )}
        </View>
      )}
    </View>
  );
}
