// Lo que se ha escrito, para volver a encontrarlo. Pantalla pura.
//
// Aquí no se lee nada entero: cada cosa lleva a su original.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Segmentos } from '@shared/components/Segmentos';
import type { Sitio } from '@shared/components/sitio';
import { diaDe } from '@shared/i18n/fechas';

import type { ConPiezas } from '../components/ListaDePiezas';
import { Reencuentro } from '../components/Reencuentro';
import { VistaDeFechas } from '../components/VistaDeFechas';
import { VistaDePasajes } from '../components/VistaDePasajes';
import { VistaDeRespuestas } from '../components/VistaDeRespuestas';
import { VistaDeTemas } from '../components/VistaDeTemas';
import type { Pieza, Tema } from '../models/biblioteca';

export const VISTAS = ['temas', 'fechas', 'respuestas', 'pasajes'] as const;
export type Vista = (typeof VISTAS)[number];

export interface PropsPantallaBiblioteca extends ConPiezas {
  readonly piezas: readonly Pieza[];
  /** Lo de este mismo día en otros años. */
  readonly deHoy: readonly Pieza[];
  /** Si no hay nada de hoy, algo de hace tiempo. */
  readonly paraVolver?: Pieza | null;
  readonly vista: Vista;
  readonly ilegibles: number;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly cargando?: boolean;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly loUltimoDe: (pieza: Pieza) => string;
  /** Lo que se abre encima para corregir algo. */
  readonly pie?: ReactNode;
  readonly alCambiarVista: (vista: Vista) => void;
  readonly alVerTema: (tema: Tema) => void;
  readonly alVerPasaje: (clave: string) => void;
  /** Lleva a escribir lo primero, cuando no hay nada. */
  readonly alEscribir?: (() => void) | undefined;
  readonly alBuscar?: (() => void) | undefined;
}

export function PantallaBiblioteca({
  piezas,
  deHoy,
  paraVolver = null,
  vista,
  ilegibles,
  fallo = null,
  cargando = false,
  sitio,
  loUltimoDe,
  pie,
  alCambiarVista,
  alVerTema,
  alVerPasaje,
  alEscribir,
  alBuscar,
  ...conPiezas
}: PropsPantallaBiblioteca) {
  const { t } = useTranslation();
  const comunes = {
    titulo: t('biblioteca.titulo'),
    descripcion: t('biblioteca.descripcion'),
    conCandado: true,
  };
  if (cargando) return <PantallaBase {...comunes} mensajeCargando={t('biblioteca.cargando')} />;

  const vacia = piezas.length === 0;
  return (
    <PantallaBase
      {...comunes}
      fallo={fallo}
      botones={
        alBuscar === undefined
          ? []
          : [{ icono: 'buscar', etiqueta: t('biblioteca.buscar'), alPulsar: alBuscar }]
      }
      {...(vacia
        ? {}
        : {
            bajoElTitulo: (
              <Segmentos
                nombre={t('biblioteca.vistas.titulo')}
                opciones={VISTAS.map((valor) => ({
                  valor,
                  etiqueta: t(`biblioteca.vistas.${valor}`),
                }))}
                valor={vista}
                alElegir={alCambiarVista}
              />
            ),
          })}
      pie={pie}
    >
      {/* Otra forma de mirarlo empieza por arriba. */}
      <Desplazable key={vista} separacion="lg" sitio={sitio}>
        {ilegibles > 0 ? <Aviso texto={t('biblioteca.ilegibles', { count: ilegibles })} /> : null}
        {vacia ? (
          <EstadoVacio
            loTuyo
            icono="biblioteca"
            tinte="dorado"
            titulo={t('biblioteca.vaciaTitulo')}
            mensaje={t('biblioteca.sinElementos')}
          >
            {alEscribir === undefined ? null : (
              <Boton icono="diario" etiqueta={t('biblioteca.escribir')} onPress={alEscribir} />
            )}
          </EstadoVacio>
        ) : vista === 'temas' ? (
          <>
            <Reencuentro
              deHoy={deHoy}
              paraVolver={paraVolver}
              hoy={diaDe(new Date().toISOString())}
              lineaDe={conPiezas.lineaDe}
              alAbrir={conPiezas.alAbrir}
            />
            <VistaDeTemas
              piezas={piezas}
              alVerTema={alVerTema}
              alVerTodo={() => alCambiarVista('fechas')}
              {...conPiezas}
            />
          </>
        ) : vista === 'fechas' ? (
          <VistaDeFechas piezas={piezas} {...conPiezas} />
        ) : vista === 'respuestas' ? (
          <VistaDeRespuestas
            piezas={piezas}
            lineaDe={conPiezas.lineaDe}
            loUltimoDe={loUltimoDe}
            alAbrir={conPiezas.alAbrir}
          />
        ) : (
          <VistaDePasajes piezas={piezas} alVer={alVerPasaje} />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
