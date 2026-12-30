// Lo que viene, las ideas sin fecha y lo que ya se dio. Pantalla pura.
//
// De lo que viene se dice cuándo es y qué falta, y nada más: ni cuenta atrás ni colores de
// alarma (invariante 12).
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { diaDe } from '@shared/i18n/fechas';

import { useCuando } from '../components/cuando';
import { FilaDePredicacion } from '../components/FilaDePredicacion';
import type { Predicacion } from '../models/predicacion';
import { repartir } from '../use-cases/gestionPredicaciones';

/** De los que pueden tener muchas se enseñan unas cuantas, y más si se piden. */
export type GrupoLargo = 'sinFecha' | 'yaDadas';
export type CuantasSeVen = Readonly<Record<GrupoLargo, number>>;
export const AL_EMPEZAR: CuantasSeVen = { sinFecha: 5, yaDadas: 5 };
export const DE_UNA_VEZ = 20;

export interface PropsPantallaListaPredicaciones {
  readonly predicaciones: readonly Predicacion[];
  /** Las que hay y no se pueden abrir aquí. */
  readonly ilegibles: number;
  readonly ahora: Date;
  readonly seVen: CuantasSeVen;
  readonly alVerMas: (grupo: GrupoLargo) => void;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alCrear: () => void;
  readonly alAbrir: (id: string) => void;
  /** Lleva a la búsqueda. */
  readonly alBuscar?: (() => void) | undefined;
}

export function PantallaListaPredicaciones({
  predicaciones,
  ilegibles,
  ahora,
  seVen,
  alVerMas,
  sitio,
  alCrear,
  alAbrir,
  alBuscar,
}: PropsPantallaListaPredicaciones) {
  const { t } = useTranslation();
  const cuando = useCuando(diaDe(ahora.toISOString()));
  const grupos = repartir(predicaciones, ahora);
  const vacia = predicaciones.length === 0;

  const seccion = (cual: 'vienen' | GrupoLargo) => {
    const suyas = grupos[cual];
    if (suyas.length === 0) return null;
    const cuantas = cual === 'vienen' ? suyas.length : seVen[cual];
    const titulo = t(`predicaciones.grupos.${cual}`);
    return (
      <Seccion titulo={titulo}>
        <GrupoFilas>
          {suyas.slice(0, cuantas).map((una) => (
            <FilaDePredicacion
              key={una.id}
              predicacion={una}
              cuando={cuando(una)}
              yaDada={cual === 'yaDadas'}
              alAbrir={() => alAbrir(una.id)}
            />
          ))}
        </GrupoFilas>
        {cual === 'vienen' || suyas.length <= cuantas ? null : (
          <Boton
            variante="texto"
            compacto
            etiqueta={t('predicaciones.verMas')}
            accessibilityLabel={t('predicaciones.verMasDe', { grupo: titulo })}
            onPress={() => alVerMas(cual)}
          />
        )}
      </Seccion>
    );
  };

  return (
    <PantallaBase
      titulo={t('predicaciones.titulo')}
      // Sin ninguna no hay nada que buscar, y preparar la primera está en medio.
      botones={
        vacia
          ? []
          : [
              ...(alBuscar === undefined
                ? []
                : [
                    {
                      icono: 'buscar' as const,
                      etiqueta: t('predicaciones.buscar'),
                      alPulsar: alBuscar,
                    },
                  ]),
              { icono: 'anadir', etiqueta: t('predicaciones.nueva'), alPulsar: alCrear },
            ]
      }
    >
      <Desplazable separacion="lg" sitio={sitio}>
        {ilegibles === 0 ? null : (
          <Aviso texto={t('predicaciones.ilegibles', { count: ilegibles })} />
        )}
        {vacia ? (
          <EstadoVacio
            icono="predicacion"
            tinte="azul"
            titulo={t('predicaciones.vacio.titulo')}
            mensaje={t('predicaciones.vacio.texto')}
          >
            <Boton icono="anadir" etiqueta={t('predicaciones.nueva')} onPress={alCrear} />
          </EstadoVacio>
        ) : null}
        {seccion('vienen')}
        {seccion('sinFecha')}
        {seccion('yaDadas')}
      </Desplazable>
    </PantallaBase>
  );
}
