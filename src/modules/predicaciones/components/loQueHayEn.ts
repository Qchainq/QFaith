// Lo que se enseña de cada parada en el camino, para acordarse sin entrar.
import { useTranslation } from 'react-i18next';

import { enumerar } from '@shared/i18n/enumerar';
import { diaDe, diaDesdeHoy } from '@shared/i18n/fechas';
import { referenciaLegible } from '@shared/services/contenido/referencia';

import type { Predicacion } from '../models/predicacion';
import { tieneAlgo } from '../use-cases/bloques';
import { contestadoEn } from '../use-cases/estudio';
import { enMinutos, tiempoDelBosquejo } from '../use-cases/duracion';
import type { Parada } from '../use-cases/paradas';
import { bloquesDe } from '../use-cases/taller';
import { nombresDeLosBloques } from './aspectoDelBloque';

/** De un bosquejo largo, cómo empieza: entero se ve al entrar. */
const BLOQUES_DE_UN_VISTAZO = 4;

export interface LoQueHay {
  readonly lineas: readonly string[];
  readonly pie?: string;
}

const NADA: LoQueHay = { lineas: [] };

export function useLoQueHayEn(predicacion: Predicacion, hoy: string): (parada: Parada) => LoQueHay {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const { pasajes, estudio, idea, proposito, ensayos, minutos } = predicacion;

  return (parada) => {
    switch (parada) {
      case 'pasaje':
        return {
          lineas: [
            enumerar(
              pasajes.map((uno) => referenciaLegible(t, uno)),
              idioma,
            ),
          ],
        };
      case 'estudio': {
        // Lo último que se contestó, que es por donde se iba.
        const respuesta = contestadoEn('estudio', estudio).at(-1)?.texto.trim() ?? '';
        return { lineas: [respuesta === '' ? estudio.apuntes.trim() : respuesta] };
      }
      case 'idea': {
        const { sepa, sienta, haga } = proposito;
        const buscandola = contestadoEn('idea', estudio).at(-1)?.texto ?? '';
        const algo = [idea, sepa, sienta, haga, buscandola].map((uno) => uno.trim());
        return { lineas: [algo.find((uno) => uno !== '') ?? ''] };
      }
      case 'bosquejo': {
        const bloques = bloquesDe(predicacion);
        const nombres = nombresDeLosBloques(t, bloques);
        const lineas = bloques.flatMap((bloque, i) => {
          if (!tieneAlgo(bloque)) return [];
          const primera = bloque.texto.trim().split('\n', 1)[0] ?? '';
          return [bloque.titulo.trim() || primera || (nombres[i]?.parte ?? '')];
        });
        const { van, calculado } = tiempoDelBosquejo(bloques, minutos);
        return {
          lineas: lineas.slice(0, BLOQUES_DE_UN_VISTAZO),
          ...(van === 0
            ? {}
            : {
                pie: t(
                  calculado
                    ? 'predicaciones.porBloques.tiempo.sumaMasOMenos'
                    : 'predicaciones.porBloques.tiempo.suma',
                  { count: van },
                ),
              }),
        };
      }
      case 'ensayo': {
        const ultimo = ensayos.at(-1);
        if (ultimo === undefined) return NADA;
        const dia = diaDesdeHoy(diaDe(ultimo.fecha), idioma, hoy);
        return {
          lineas: [
            t('predicaciones.camino.ultimoEnsayo', {
              count: enMinutos(ultimo.segundos),
              dia:
                dia.cual === 'otro'
                  ? t('calendario.eseDia', { dia: dia.escrito })
                  : t(`calendario.desdeHoy.${dia.cual}`),
            }),
          ],
        };
      }
    }
  };
}
