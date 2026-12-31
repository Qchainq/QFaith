// Lo que ve de la agenda quien participa en su proceso: cuándo os veis y lo que se le encargó.
//
// **Es lo único de la agenda que sale de este teléfono**, y solo si quien acompaña lo enciende.
// De quién es cada cosa se sabe por el nombre, así que ante la duda no sale: enseñarle a Marta lo
// de la otra Marta sería contar de una lo que es de otra.
import type { LoDeLaAgenda } from '@modules/acompanamiento/use-cases/hojas';
import type { Apunte } from '@modules/agenda/models/apunte';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';

import { citasDe, type Momento } from './loQueViene';
import { seguido } from './quienEs';
import type { LoSuyo } from './repartir';

/** Lo cumplido se ve unas semanas: da gusto, y después estorba. */
const DIAS_DE_LO_HECHO = 28;

export function loQueVeDeLaAgenda(suyo: LoSuyo, momento: Momento): LoDeLaAgenda {
  const deVarias = new Set(suyo.compartidos.map(seguido));
  const esSoloSuyo = (nombres: readonly string[]): boolean =>
    !nombres.some((nombre) => deVarias.has(seguido(nombre)));

  const [proxima] = citasDe(
    { citas: suyo.citas.filter(({ personas }) => esSoloSuyo(personas)) },
    momento,
  ).proximas;
  const desde = moverDia(momento.hoy, -DIAS_DE_LO_HECHO);
  const seVe = ({ encargadaA, completadaEn }: Apunte): boolean =>
    esSoloSuyo([encargadaA]) && (completadaEn === null || diaDe(completadaEn) >= desde);
  return {
    proxima: proxima === undefined ? null : { dia: proxima.dia, hora: proxima.apunte.hora },
    encargos: suyo.encargos
      .filter(seVe)
      .map(({ id, titulo, fecha, completadaEn }) => ({
        id,
        texto: titulo,
        dia: fecha,
        hecho: completadaEn !== null,
      }))
      // Lo que falta, delante; y siempre en el mismo orden, para no publicar lo mismo dos veces.
      .sort(
        (uno, otro) =>
          Number(uno.hecho) - Number(otro.hecho) ||
          (uno.dia ?? '9').localeCompare(otro.dia ?? '9') ||
          uno.id.localeCompare(otro.id),
      ),
  };
}
