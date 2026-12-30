// Los eventos, para quien los pone: los que vienen y los que pasaron. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Segmentos } from '@shared/components/Segmentos';
import type { Sitio } from '@shared/components/sitio';
import type { CargaFallida } from '@shared/errores/fallos';
import type {
  CuantosVienen,
  EventoDeIglesia,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import { useCuandoEs } from '../components/cuandoEs';
import { repartirEventos } from '../use-cases/eventos';

const CUALES = ['porVenir', 'pasados'] as const;

export interface PropsPantallaEventosQueSeOrganizan {
  readonly iglesia: string;
  /** Del más antiguo al más lejano. */
  readonly eventos: readonly EventoDeIglesia[];
  /** `undefined` si no se ha podido saber. */
  readonly cuantos: readonly CuantosVienen[] | undefined;
  readonly sinCargar: CargaFallida | null;
  readonly ahora: Date;
  readonly sitio?: Sitio;
  readonly alAbrir: (eventoId: string) => void;
  readonly alCrear: () => void;
  readonly alVolver: () => void;
}

export function PantallaEventosQueSeOrganizan({
  iglesia,
  eventos,
  cuantos,
  sinCargar,
  ahora,
  sitio,
  alAbrir,
  alCrear,
  alVolver,
}: PropsPantallaEventosQueSeOrganizan) {
  const { t } = useTranslation();
  const cuandoEs = useCuandoEs();
  const [cuales, setCuales] = useState<(typeof CUALES)[number]>('porVenir');
  const reparto = repartirEventos(eventos, ahora);
  const visibles = reparto[cuales];

  const detalleDe = (evento: EventoDeIglesia): string => {
    const vienen = cuantos?.find(({ eventoId }) => eventoId === evento.id);
    const comoVa = evento.cancelado
      ? t('iglesia.eventos.cancelado')
      : vienen === undefined || vienen.apuntadas === 0
        ? null
        : cuales === 'pasados' && vienen.vinieron > 0
          ? t('iglesia.organizar.evento.vinieron', { count: vienen.vinieron })
          : t('iglesia.organizar.evento.apuntadas', { count: vienen.apuntadas });
    // En su propia línea: detrás de la fecha se partía por la mitad.
    return [cuandoEs(evento), comoVa].filter(Boolean).join('\n');
  };

  return (
    <PantallaBase
      titulo={t('iglesia.organizar.partes.eventos.titulo')}
      descripcion={iglesia}
      alVolver={alVolver}
      botones={
        eventos.length === 0
          ? []
          : [
              {
                icono: 'anadir',
                etiqueta: t('iglesia.organizar.evento.nuevo'),
                alPulsar: alCrear,
              },
            ]
      }
    >
      <Desplazable {...(sitio === undefined ? {} : { sitio })}>
        <AvisoDeCarga carga={sinCargar} />
        {reparto.pasados.length === 0 ? null : (
          <Segmentos
            nombre={t('iglesia.organizar.evento.cuales.nombre')}
            opciones={CUALES.map((valor) => ({
              valor,
              etiqueta: t(`iglesia.organizar.evento.cuales.${valor}`),
            }))}
            valor={cuales}
            alElegir={setCuales}
          />
        )}
        {visibles.length === 0 ? (
          <EstadoVacio
            icono="calendario"
            tinte="dorado"
            titulo={t('iglesia.organizar.evento.vacio.titulo')}
            mensaje={t('iglesia.organizar.evento.vacio.texto')}
          >
            <Boton
              etiqueta={t('iglesia.organizar.evento.nuevo')}
              icono="anadir"
              onPress={alCrear}
            />
          </EstadoVacio>
        ) : (
          <GrupoFilas>
            {visibles.map((evento) => (
              <Fila
                key={evento.id}
                icono="calendario"
                tinte={evento.cancelado || cuales === 'pasados' ? 'neutro' : 'dorado'}
                titulo={evento.titulo}
                detalle={detalleDe(evento)}
                alPulsar={() => alAbrir(evento.id)}
              />
            ))}
          </GrupoFilas>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
