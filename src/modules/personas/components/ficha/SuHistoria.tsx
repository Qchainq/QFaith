// Todo lo vivido con alguien en una sola línea, de lo último a lo primero.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import { useTema } from '@shared/theme/ProveedorTema';

import {
  partesConAlgo,
  porTramos,
  type ParteDeLaHistoria,
  type Suceso,
} from '../../use-cases/historia';
import { UnSuceso, type LoQueSeAbre } from './UnSuceso';

/** Las que se ven de entrada y las que se añaden cada vez: pintar cien de golpe se notaría. */
export const DE_UNA_VEZ = 20;

export interface PropsSuHistoria extends LoQueSeAbre {
  readonly nombre: string;
  readonly historia: readonly Suceso[];
  /** De qué se quiere ver solo eso. `null`, todo. */
  readonly solo: ParteDeLaHistoria | null;
  readonly cuantas: number;
  /** Lo que no se ha podido abrir. Sin decirlo, parecería que no pasó. */
  readonly faltaAlgo: CargaFallida | null;
  readonly sinProceso: CargaFallida | null;
  readonly alVerSolo: (solo: ParteDeLaHistoria | null) => void;
  readonly alVerMas: () => void;
}

export function SuHistoria({
  nombre,
  historia,
  solo,
  cuantas,
  faltaAlgo,
  sinProceso,
  alVerSolo,
  alVerMas,
  ...alTocar
}: PropsSuHistoria) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const escritura = useMemo(() => escrituraDelCalendario(i18n.language), [i18n.language]);
  const partes = partesConAlgo(historia);
  // La elegida puede quedarse sin nada, si lo último que tenía se borra.
  const elegida = solo !== null && partes.includes(solo) ? solo : null;
  const seVe = useMemo(
    () => (elegida === null ? historia : historia.filter(({ parte }) => parte === elegida)),
    [historia, elegida],
  );
  const tramos = useMemo(() => porTramos(seVe, cuantas), [seVe, cuantas]);

  const loQueFalta = (
    <>
      <AvisoDeCarga carga={faltaAlgo} texto={t('personas.faltaAlgo')} />
      <AvisoDeCarga carga={sinProceso} texto={t('personas.lista.sinProcesos')} />
    </>
  );
  if (historia.length === 0) {
    return faltaAlgo !== null || sinProceso !== null ? (
      loQueFalta
    ) : (
      <EstadoVacio
        loTuyo
        icono="historial"
        tinte="arcilla"
        titulo={t('personas.historia.vaciaTitulo')}
        mensaje={t('personas.historia.vacia')}
      />
    );
  }
  return (
    <>
      {loQueFalta}
      {partes.length < 2 ? null : (
        <Fichas enLinea>
          {[null, ...partes].map((una) => {
            const etiqueta =
              una === null ? t('personas.historia.todo') : t(`personas.historia.partes.${una}`);
            return (
              <Ficha
                key={una ?? 'todo'}
                etiqueta={etiqueta}
                nombre={`${t('personas.historia.solo')}: ${etiqueta}`}
                elegida={una === elegida}
                alPulsar={() => alVerSolo(una)}
              />
            );
          })}
        </Fichas>
      )}
      {tramos.map(({ cuando, sucesos }) => (
        <View key={cuando} style={{ gap: espaciado.md }}>
          <Texto nivel="subtitulo" accessibilityRole="header">
            {cuando.length === 4
              ? cuando
              : escritura.mes({ ano: Number(cuando.slice(0, 4)), mes: Number(cuando.slice(5)) })}
          </Texto>
          <View>
            {sucesos.map((suceso, cual) => (
              <UnSuceso
                key={suceso.id}
                suceso={suceso}
                nombre={nombre}
                esElUltimo={cual === sucesos.length - 1}
                {...alTocar}
              />
            ))}
          </View>
        </View>
      ))}
      {seVe.length <= cuantas ? null : (
        <Boton
          variante="texto"
          etiqueta={t('personas.verMas')}
          accessibilityLabel={t('personas.verMasDe', { que: t('personas.ficha.partes.historia') })}
          onPress={alVerMas}
        />
      )}
    </>
  );
}
