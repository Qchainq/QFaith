// «Leer todo seguido»: el bosquejo entero en una hoja, para repasarlo o para quien prefiere
// tenerlo así al hablar. Los pasajes de toda ella van arriba del todo: a mano para abrirlos, y
// lejos del dedo que va pasando el texto.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { HojaDeLetra } from '@modules/biblia/components/HojaDeLetra';
import { SinApagarse } from '@modules/biblia/components/SinApagarse';
import { Desplazable } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Bloque } from '@shared/services/contenido/predicacion';
import {
  claveDeReferencia,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';
import { useMientrasSeLee, useSinApagarse } from '@shared/services/seguridad/lectura';
import { useTema } from '@shared/theme/ProveedorTema';

import { nombresDeLosBloques } from '../components/aspectoDelBloque';
import { TextoDelBosquejo } from '../components/TextoDelBosquejo';
import type { Predicacion } from '../models/predicacion';
import { tieneAlgo } from '../use-cases/bloques';
import { bloquesDe } from '../use-cases/taller';

export interface PropsPantallaLeerBosquejo {
  readonly predicacion: Pick<Predicacion, 'titulo' | 'pasajes' | 'idea' | 'bosquejo' | 'bloques'>;
  /** Cuánto se agranda la letra. Es la misma con la que se lee la Biblia. */
  readonly letra: number;
  readonly alCambiarLetra: (letra: number) => void;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaLeerBosquejo({
  predicacion,
  letra,
  alCambiarLetra,
  alLeer,
  alVolver,
}: PropsPantallaLeerBosquejo) {
  const { t } = useTranslation();
  const { tipografia } = useTema();
  const { titulo, pasajes, idea } = predicacion;
  const partes = bloquesDe(predicacion).filter(tieneAlgo);
  const nombres = nombresDeLosBloques(t, partes);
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
        <LosPasajes pasajes={pasajes} alLeer={alLeer} />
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
        {partes.map((parte, cual) => (
          <Parte
            key={parte.id}
            parte={parte}
            // El que se escribió de una pieza no necesita que se diga que es texto libre.
            nombre={parte.clase === 'libre' ? '' : (nombres[cual]?.parte ?? '')}
            letra={letra}
            alLeer={alLeer}
          />
        ))}
      </Desplazable>
    </PantallaBase>
  );
}

function Parte({
  parte: { titulo, texto, pasajes },
  nombre,
  letra,
  alLeer,
}: Pick<PropsPantallaLeerBosquejo, 'letra' | 'alLeer'> & {
  readonly parte: Bloque;
  readonly nombre: string;
}) {
  const { espaciado, tipografia } = useTema();
  const { tamano, alturaLinea } = tipografia.escala.lectura;
  return (
    <View style={{ gap: espaciado.sm }}>
      {nombre === '' ? null : (
        <Texto nivel="etiqueta" tono="acento">
          {nombre}
        </Texto>
      )}
      {titulo === '' ? null : (
        <Texto
          nivel="tituloSecundario"
          serif
          accessibilityRole="header"
          style={{ fontSize: (tamano + 2) * letra, lineHeight: alturaLinea * letra }}
        >
          {titulo}
        </Texto>
      )}
      <LosPasajes pasajes={pasajes} alLeer={alLeer} />
      <TextoDelBosquejo bosquejo={texto} letra={letra} />
    </View>
  );
}

function LosPasajes({
  pasajes,
  alLeer,
}: Pick<PropsPantallaLeerBosquejo, 'alLeer'> & { readonly pasajes: readonly Referencia[] }) {
  const { t } = useTranslation();
  if (pasajes.length === 0) return null;
  return (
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
  );
}
