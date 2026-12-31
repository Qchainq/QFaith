// De qué se puede hablar con alguien, por partes y ya en palabras.
import { useTranslation } from 'react-i18next';

import type { Objetivo } from '@modules/acompanamiento/models/registros';

import { claveDelCompromiso } from '../../use-cases/compromisosCon';
import { idDePregunta, type Preparacion } from '../../use-cases/preparar';
import { useCuando } from '../aspecto';

export interface Cosa {
  /** El que ya tiene donde está: llevarla dos veces es llevarla una. */
  readonly id: string;
  readonly texto: string;
  readonly detalle?: string | undefined;
}

export interface Grupo {
  readonly titulo: string;
  readonly cosas: readonly Cosa[];
}

/** Los que no tienen nada también salen: quien los pinta no pone ni el título. */
export function useDeQueHablar(
  { haContado, compromisos, propuestos, objetivos, temas, etapa, preguntas }: Preparacion,
  nombre: string,
  hoy: string,
): readonly Grupo[] {
  const { t } = useTranslation();
  const cuando = useCuando(hoy);

  const comoVa = ({ estado, revisar }: Objetivo): string =>
    estado === 'acordado' && revisar !== null && revisar <= hoy
      ? t('acompanamiento.proceso.fila.mirar.ya')
      : t(`acompanamiento.estados.${estado}`);
  const pendientes = [
    ...compromisos.suyos.map((cual) => ({ cual, quien: nombre })),
    ...compromisos.deTuParte.map((cual) => ({ cual, quien: t('agenda.encuentro.tu') })),
  ].filter(({ cual }) => !cual.hecho);

  return [
    {
      titulo: t('personas.preparar.contado'),
      cosas: haContado.map(({ id, texto, dia }) => ({ id, texto, detalle: cuando(dia) })),
    },
    {
      titulo: t('personas.ficha.compromisos.titulo'),
      cosas: pendientes.map(({ cual, quien }) => ({
        id: claveDelCompromiso(cual),
        texto: cual.titulo,
        detalle: cual.diceQueYa
          ? t('personas.ficha.compromisos.diceQueYa', { nombre })
          : [quien, ...(cual.dia === '' ? [] : [cuando(cual.dia)])].join(' · '),
      })),
    },
    {
      titulo: t('personas.ficha.objetivos.titulo'),
      cosas: [
        ...propuestos.map(({ id, texto }) => ({
          id,
          texto,
          detalle: t('personas.ficha.objetivos.loPropone', { nombre }),
        })),
        ...objetivos.map((objetivo) => ({
          id: objetivo.id,
          texto: objetivo.texto,
          detalle: comoVa(objetivo),
        })),
      ],
    },
    {
      titulo: t('personas.ficha.temas.titulo'),
      cosas: temas.map(({ id, texto }) => ({ id, texto })),
    },
    {
      titulo: t('personas.preparar.preguntas'),
      cosas: preguntas.map((cual) => ({
        id: idDePregunta(etapa, cual),
        texto: t(`acompanamiento.etapas.${etapa ?? 'primerContacto'}.preguntas.${cual}`),
      })),
    },
  ];
}
