// La ficha de una persona, con lo que se hace desde ella.
import type { ALaQueAcompano, Acompanamiento } from '@modules/acompanamiento/models/hojas';
import { useHacerEntreDos } from '@modules/acompanamiento/hooks/useEntreDos';
import { useHacerConRegistros } from '@modules/acompanamiento/hooks/useRegistros';
import { darPorVisto, terminar } from '@modules/acompanamiento/use-cases/entreDos';
import type { LoDeLaAgenda } from '@modules/acompanamiento/use-cases/hojas';
import type { PideHablar } from '@modules/acompanamiento/use-cases/loQuePide';
import { comoParticipa, loQueCuenta } from '@modules/acompanamiento/use-cases/participar';
import { acogerPropuesta } from '@modules/acompanamiento/use-cases/procesos';
import type { LoDeUnaPersona } from '@modules/acompanamiento/use-cases/reunir';
import { useAlternarTarea } from '@modules/agenda/hooks/useAgenda';
import { useOracionesDe } from '@modules/iglesia/hooks/useOracionesDe';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { ErrorApp } from '@shared/errores/erroresApp';
import { falloDeLoUltimo, useIntento } from '@shared/errores/fallos';

import { useEliminarPersona } from '../hooks/usePersonas';
import { PantallaFicha, type PropsPantallaFicha } from './PantallaFicha';

type LoDeLaPantalla = Omit<
  PropsPantallaFicha,
  | 'participa'
  | 'haContado'
  | 'pideOracion'
  | 'fallo'
  | 'trabajando'
  | 'alMarcar'
  | 'alAcoger'
  | 'alDarPorHablado'
  | 'alQuitar'
  | 'alTerminarYQuitar'
>;

export interface PropsFichaContenedor extends LoDeLaPantalla {
  readonly enMarcha: readonly Acompanamiento[];
  /** `null` si no se ha podido abrir. */
  readonly agenda: LoDeLaAgenda | null;
  readonly ahora: Date;
  readonly alQuitada: () => void;
}

export function FichaContenedor({
  enMarcha,
  agenda,
  ahora,
  alQuitada,
  ...pantalla
}: PropsFichaContenedor) {
  const { persona, lo, momento } = pantalla;
  const { hoy } = momento;
  const { usuarioId } = useSincronizacion();
  const alternar = useAlternarTarea();
  const eliminar = useEliminarPersona();
  const { hacer } = useHacerConRegistros();
  const { hacer: hacerEntreDos } = useHacerEntreDos();
  const { error, enMarcha: trabajando, intentar } = useIntento();

  const participa = comoParticipa(lo.vinculo, enMarcha, ahora);
  const el = participa.que === 'participa' ? participa.el : null;
  const { porOrar } = useOracionesDe(el?.otraPersonaId ?? null);

  const quitar = async (): Promise<void> => {
    await eliminar.mutateAsync(persona.id);
    alQuitada();
  };
  const guardar = (accion: () => Promise<unknown>, siFalla = 'errores.guardar'): void =>
    void intentar(async () => {
      await accion();
    }, siFalla);

  return (
    <PantallaFicha
      {...pantalla}
      participa={participa}
      haContado={haContadoAlgo(el, lo, agenda)}
      pideOracion={porOrar}
      fallo={error ?? falloDeLoUltimo([alternar, 'errores.guardar'])}
      trabajando={trabajando}
      // Fuera del intento: dos toques seguidos hacen cola, y no se pierde ninguno.
      alMarcar={({ id, dia }) => alternar.mutate({ id, dia })}
      alAcoger={({ id, texto }) => {
        const { proceso } = lo;
        if (proceso === null) return;
        guardar(() => hacer((donde) => acogerPropuesta(donde, proceso.id, { id, texto }, hoy)));
      }}
      alDarPorHablado={({ id }: PideHablar) =>
        guardar(() =>
          hacer((registros) => darPorVisto({ registros }, persona.id, { hablarAtendido: id })),
        )
      }
      alQuitar={() => guardar(quitar, 'errores.eliminar')}
      alTerminarYQuitar={() =>
        guardar(async () => {
          const acompanamientoId = el?.id ?? lo.vinculo.acompanamientoId;
          try {
            await hacerEntreDos((fuentes) =>
              terminar(fuentes, { acompanamientoId, usuarioId }, hoy),
            );
          } catch (causa) {
            // Sin haberlo terminado no se quita nada: quitarla así es otra decisión.
            throw new ErrorApp(
              {
                codigo: 'QUITAR_SIN_TERMINAR',
                categoria: 'servidor',
                claveMensaje: 'personas.ficha.quitarSinTerminar',
                puedeReintentarse: true,
              },
              causa,
            );
          }
          await quitar();
        }, 'errores.eliminar')
      }
    />
  );
}

/** Si hay algo suyo que todavía no se ha visto. */
const haContadoAlgo = (
  el: ALaQueAcompano | null,
  { proceso, terminados, vinculo: { leido } }: LoDeUnaPersona,
  agenda: LoDeLaAgenda | null,
): boolean =>
  el !== null &&
  el.hoja !== null &&
  loQueCuenta(el.hoja, {
    objetivos: (proceso ?? terminados[0])?.objetivos ?? [],
    encargos: agenda?.encargos ?? [],
    leido,
  }).some(({ nuevo }) => nuevo);
