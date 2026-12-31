// Algo que eligió cuidar y que hoy no está en la agenda: una meta suya, o alguien a quien le toca.
import { useTranslation } from 'react-i18next';

import { seApuntaAMano } from '@modules/metas/models/meta';
import { useApuntarEnMeta } from '@modules/metas/hooks/useMetas';
import { nombreDeMeta } from '@modules/metas/use-cases/frases';
import { Texto } from '@shared/components/Texto';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { DeNoche, Frase, type EnElRecorrido } from '@shared/components/DeNoche';
import { esDeAlguien, verboDe } from '../components/dichoDelPaso';
import type { Cuida } from '../models/camino';

export interface PropsPasoCuida extends EnElRecorrido {
  readonly paso: Cuida;
  readonly alSeguir: () => void;
  readonly alSaltar: () => void;
  readonly alAbrirPersona: (id: string) => void;
  readonly alAbrirPersonas: () => void;
  readonly alAbrirMeta: (id: string) => void;
}

export function PasoCuida({
  paso,
  numero,
  total,
  alSeguir,
  alSaltar,
  alAbrirPersona,
  alAbrirPersonas,
  alAbrirMeta,
  ...salidas
}: PropsPasoCuida) {
  const { t } = useTranslation();
  const { escena } = useTema();
  const apuntar = useApuntarEnMeta();
  const { clave, hecho, meta, metaId, persona, porque } = paso;
  const nombre = persona?.nombre ?? '';
  const frase =
    persona !== null
      ? {
          titulo: t('camino.cuida.persona.titulo', { nombre }),
          texto: t('camino.cuida.persona.texto', { nombre }),
        }
      : esDeAlguien(paso) || meta === undefined
        ? { titulo: t('camino.cuida.alguien.titulo'), texto: t('camino.cuida.alguien.texto') }
        : { titulo: nombreDeMeta(t, meta), texto: t('camino.cuida.meta') };
  // Las que se cuentan con la mano se pueden dar por hechas aquí mismo.
  const seApunta = metaId !== null && meta !== undefined && seApuntaAMano(meta.clase) && !hecho;

  return (
    <DeNoche
      {...salidas}
      nombre={verboDe(t, paso)}
      paso={{ numero, total }}
      clave={clave}
      fallo={falloDeLoUltimo([apuntar, 'errores.cambio'])}
      principal={{ etiqueta: t('camino.recorrido.seguir'), alPulsar: alSeguir }}
      otras={[
        ...(seApunta
          ? [
              {
                etiqueta: t('camino.recorrido.yaEsta'),
                alPulsar: () => apuntar.mutate({ id: metaId, ademas: false }),
              },
            ]
          : []),
        persona !== null
          ? { etiqueta: t('camino.recorrido.suFicha'), alPulsar: () => alAbrirPersona(persona.id) }
          : metaId === null || esDeAlguien(paso)
            ? { etiqueta: t('camino.recorrido.misPersonas'), alPulsar: alAbrirPersonas }
            : { etiqueta: t('camino.recorrido.miMeta'), alPulsar: () => alAbrirMeta(metaId) },
      ]}
      alSaltar={hecho ? undefined : alSaltar}
    >
      <Frase {...frase} />
      {porque.trim() === '' ? null : (
        <Texto nivel="nota" style={{ textAlign: 'center', color: escena.sobreSecundario }}>
          {t('camino.cuida.porque', { porque: porque.trim() })}
        </Texto>
      )}
    </DeNoche>
  );
}
