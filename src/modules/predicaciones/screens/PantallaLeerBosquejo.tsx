// El bosquejo solo, para tenerlo delante al hablar. Los pasajes van arriba del todo: a mano
// para abrirlos, y lejos del dedo que va pasando el texto.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { HojaDeLetra } from '@modules/biblia/components/HojaDeLetra';
import { SinApagarse } from '@modules/biblia/components/SinApagarse';
import { Desplazable } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import {
  claveDeReferencia,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';
import { useMientrasSeLee, useSinApagarse } from '@shared/services/seguridad/lectura';
import { useTema } from '@shared/theme/ProveedorTema';

import { TextoDelBosquejo } from '../components/TextoDelBosquejo';
import type { Predicacion } from '../models/predicacion';

export interface PropsPantallaLeerBosquejo {
  readonly predicacion: Pick<Predicacion, 'titulo' | 'pasajes' | 'idea' | 'bosquejo'>;
  /** Cuánto se agranda la letra. Es la misma con la que se lee la Biblia. */
  readonly letra: number;
  readonly alCambiarLetra: (letra: number) => void;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaLeerBosquejo({
  predicacion: { titulo, pasajes, idea, bosquejo },
  letra,
  alCambiarLetra,
  alLeer,
  alVolver,
}: PropsPantallaLeerBosquejo) {
  const { t } = useTranslation();
  const { tipografia } = useTema();
  const [conLetra, setConLetra] = useState(false);
  useMientrasSeLee(true);
  // Se ofrece aquí hasta que se elige; después está con la letra. No se quita al elegirlo,
  // que el texto se movería bajo el dedo.
  const [sinApagarse] = useSinApagarse();
  const [seOfrece] = useState(!sinApagarse);
  const { tamano, alturaLinea } = tipografia.escala.lectura;
  return (
    <PantallaBase
      titulo={titulo}
      forma="centrada"
      enHoja
      sinPestanas
      alVolver={alVolver}
      botones={[
        {
          icono: 'letra',
          etiqueta: t('biblia.letra.titulo'),
          alPulsar: () => setConLetra(!conLetra),
        },
      ]}
      pie={
        conLetra ? (
          <HojaDeLetra
            letra={letra}
            alCambiar={alCambiarLetra}
            // La letra es la de la Biblia; en qué traducción se lee, no hace falta aquí.
            traduccion={null}
            alVerTraducciones={() => undefined}
            alCerrar={() => setConLetra(false)}
          />
        ) : undefined
      }
    >
      <Desplazable separacion="lg">
        {seOfrece ? (
          <Superficie relleno="md">
            <SinApagarse />
          </Superficie>
        ) : null}
        {pasajes.length === 0 ? null : (
          <Fichas>
            {pasajes.map((pasaje) => (
              <Ficha
                key={claveDeReferencia(pasaje)}
                accion
                icono="biblia"
                etiqueta={referenciaLegible(t, pasaje)}
                deshabilitada={alLeer === undefined}
                alPulsar={() => alLeer?.(pasaje)}
              />
            ))}
          </Fichas>
        )}
        {idea === '' ? null : (
          <Texto
            nivel="lectura"
            serif
            tono="secundario"
            style={{ fontSize: tamano * letra, lineHeight: alturaLinea * letra }}
          >
            {idea}
          </Texto>
        )}
        <TextoDelBosquejo bosquejo={bosquejo} letra={letra} />
      </Desplazable>
    </PantallaBase>
  );
}
