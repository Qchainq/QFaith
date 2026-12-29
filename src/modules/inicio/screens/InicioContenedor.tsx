// Conecta Inicio con lo que enseña de otros módulos.
//
// Ninguna de estas lecturas puede dejar Inicio en blanco: lo que falte no sale,
// y lo demás se puede usar.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useAgenda } from '@modules/agenda/hooks/useAgenda';
import { useAhora } from '@modules/agenda/hooks/useAhora';
import { useMarcar } from '@modules/agenda/hooks/useMarcar';
import type { Renglon } from '@modules/agenda/models/renglon';
import { reunirDias } from '@modules/agenda/use-cases/reunirDias';
import { useVersiculoDelDia, type VersiculoDelDia } from '@modules/biblia/hooks/useVersiculoDelDia';
import { usePendientes } from '@modules/borradores/hooks/useBorradores';
import type { Pendiente } from '@modules/borradores/models/borrador';
import { unoDeCadaTipo } from '@modules/borradores/use-cases/unoDeCadaTipo';
import { usePerfil } from '@modules/perfil/hooks/usePerfil';
import { useLoHecho } from '@modules/progreso/hooks/useLoHecho';
import { usePulsoDeHoy } from '@modules/pulso/hooks/usePulso';
import { fechaDeHoy } from '@modules/pulso/models/pulso';
import { useCuantoPorDecidir } from '@modules/sincronizacion/hooks/useCuantoPorDecidir';
import { diaDeLaSemanaLegible } from '@shared/i18n/fechas';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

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
  /** Abre algo de hoy en el sitio donde vive. */
  readonly alAbrirDelDia: (renglon: Renglon) => void;
  readonly alVerAgenda: () => void;
  readonly alApuntar: () => void;
  /** Inyectable para las pruebas: evita depender de la red. */
  readonly repositorioIglesia?: RepositorioIglesia;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
}

export function InicioContenedor({
  ahora: elegida,
  repositorioIglesia,
  ...acciones
}: PropsInicioContenedor) {
  const { i18n } = useTranslation();
  const reloj = useAhora();
  const ahora = elegida ?? reloj;
  const hoy = fechaDeHoy(ahora);

  const perfil = usePerfil();
  const pulso = usePulsoDeHoy(hoy);
  const porDecidir = useCuantoPorDecidir();
  const aMedias = usePendientes();
  const agenda = useAgenda(repositorioIglesia);
  const versiculo = useVersiculoDelDia(hoy);
  const semana = useLoHecho('semana', hoy);
  const { marcar, fallo, olvidarFallo } = useMarcar(semana.volverAContar);

  const { hay } = agenda;
  const deHoy = useMemo(
    () => reunirDias(hay, { desde: hoy, hasta: hoy, hoy }).get(hoy) ?? [],
    [hay, hoy],
  );
  /** Se va a otra parte, donde quizá lo arregle: a la vuelta ya no viene a cuento. */
  const yendose =
    <A extends readonly unknown[]>(ir: (...args: A) => void) =>
    (...args: A): void => {
      olvidarFallo();
      ir(...args);
    };

  return (
    <PantallaInicio
      nombre={perfil.data?.nombre ?? null}
      fecha={diaDeLaSemanaLegible(hoy, i18n.language)}
      pulso={pulso.data?.estado ?? null}
      // Lo de la agenda puede fallar sin llevarse por delante lo demás de Inicio.
      deHoy={agenda.cargando || agenda.sinCargar !== null ? null : deHoy}
      versiculo={versiculo}
      semana={semana.cuentas ?? []}
      porDecidir={porDecidir}
      aMedias={unoDeCadaTipo(aMedias.data ?? [])}
      fallo={fallo}
      ahora={ahora}
      alMarcar={marcar}
      alAbrirPorDecidir={acciones.alAbrirPorDecidir}
      alAbrirPulso={acciones.alAbrirPulso}
      alBuscar={acciones.alBuscar}
      alAbrir={yendose(acciones.alAbrir)}
      alSeguir={yendose(acciones.alSeguir)}
      alLeer={yendose(acciones.alLeer)}
      alAbrirDelDia={yendose(acciones.alAbrirDelDia)}
      alVerAgenda={yendose(acciones.alVerAgenda)}
      alApuntar={yendose(acciones.alApuntar)}
    />
  );
}
