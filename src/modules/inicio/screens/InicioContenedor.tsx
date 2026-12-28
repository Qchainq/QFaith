// Conecta Inicio con lo que enseña de otros módulos.
//
// Ninguna de estas lecturas puede dejar Inicio en blanco: lo que falte no sale,
// y lo demás se puede usar.
import { useTranslation } from 'react-i18next';

import { useVersiculoDelDia, type VersiculoDelDia } from '@modules/biblia/hooks/useVersiculoDelDia';
import { usePendientes } from '@modules/borradores/hooks/useBorradores';
import type { Pendiente } from '@modules/borradores/models/borrador';
import { unoDeCadaTipo } from '@modules/borradores/use-cases/unoDeCadaTipo';
import { useAlternarDia, useHabitos, useResumenes } from '@modules/habitos/hooks/useHabitos';
import { habitosDeHoy } from '@modules/habitos/use-cases/habitosDeHoy';
import { usePerfil } from '@modules/perfil/hooks/usePerfil';
import { useLoHecho } from '@modules/progreso/hooks/useLoHecho';
import { usePulsoDeHoy } from '@modules/pulso/hooks/usePulso';
import { fechaDeHoy } from '@modules/pulso/models/pulso';
import { useCuantoPorDecidir } from '@modules/sincronizacion/hooks/useCuantoPorDecidir';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { diaDeLaSemanaLegible } from '@shared/i18n/fechas';

import { PantallaInicio, type Acceso } from './PantallaInicio';

export interface PropsInicioContenedor {
  readonly alAbrirPorDecidir: () => void;
  readonly alAbrirPulso: () => void;
  readonly alBuscar: () => void;
  readonly alAbrir: (acceso: Acceso) => void;
  /** Lleva derecho al formulario que se quedó a medias. */
  readonly alSeguir: (pendiente: Pendiente) => void;
  /** Abre en la Biblia el capítulo del versículo del día. */
  readonly alLeer: (versiculo: VersiculoDelDia) => void;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
}

export function InicioContenedor({ ahora = new Date(), ...acciones }: PropsInicioContenedor) {
  const { i18n } = useTranslation();
  const hoy = fechaDeHoy(ahora);

  const perfil = usePerfil();
  const pulso = usePulsoDeHoy(hoy);
  const porDecidir = useCuantoPorDecidir();
  const aMedias = usePendientes();
  const lectura = useHabitos();
  const deHoy = habitosDeHoy(lectura.data?.habitos ?? [], hoy);
  const resumenes = useResumenes(deHoy.map((habito) => habito.id));
  const alternar = useAlternarDia();
  const versiculo = useVersiculoDelDia(hoy);
  const semana = useLoHecho('semana', hoy);

  return (
    <PantallaInicio
      nombre={perfil.data?.nombre ?? null}
      fecha={diaDeLaSemanaLegible(hoy, i18n.language)}
      pulso={pulso.data?.estado ?? null}
      // Hasta saber si ya está hecho no se enseña: marcarlo entonces lo
      // desmarcaría.
      habitos={deHoy.flatMap((habito, indice) => {
        const resumen = resumenes[indice]?.data;
        return resumen === undefined
          ? []
          : [{ id: habito.id, titulo: habito.titulo, hecho: resumen.cumplidoHoy }];
      })}
      versiculo={versiculo}
      semana={semana.cuentas ?? []}
      porDecidir={porDecidir}
      aMedias={unoDeCadaTipo(aMedias.data ?? [])}
      fallo={falloDeLoUltimo([alternar, 'errores.cambio'])}
      alAlternarHabito={(habitoId) =>
        alternar.mutate({ habitoId }, { onSuccess: semana.volverAContar })
      }
      ahora={ahora}
      {...acciones}
      alAbrir={(acceso) => {
        // Se va a otra parte, donde quizá lo arregle: a la vuelta ya no viene
        // a cuento.
        alternar.reset();
        acciones.alAbrir(acceso);
      }}
      alSeguir={(pendiente) => {
        alternar.reset();
        acciones.alSeguir(pendiente);
      }}
      alLeer={(elDeHoy) => {
        alternar.reset();
        acciones.alLeer(elDeHoy);
      }}
    />
  );
}
