// Conecta Inicio con lo que enseña de otros módulos.
//
// Ninguna de estas lecturas puede dejar Inicio en blanco: lo que falte no sale,
// y lo demás se puede usar.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { esDeUnaNota } from '@modules/acompanamiento/use-cases/cuidar';
import { TarjetaDeLoQueToca } from '@modules/agenda/components/organizar/TarjetaDeLoQueToca';
import { useAgenda } from '@modules/agenda/hooks/useAgenda';
import { useAhora } from '@modules/agenda/hooks/useAhora';
import { useLoQueToca } from '@modules/agenda/hooks/useLoQueToca';
import { useMarcar } from '@modules/agenda/hooks/useMarcar';
import { useOrganizado } from '@modules/agenda/hooks/useOrganizar';
import type { Renglon } from '@modules/agenda/models/renglon';
import { reunirDias, reunirTareas } from '@modules/agenda/use-cases/reunirDias';
import { loQueMasImporta } from '@modules/agenda/use-cases/ver/elDia';
import { useGuardarElDelDia } from '@modules/biblia/hooks/useGuardarElDelDia';
import { useVersiculoDelDia, type VersiculoDelDia } from '@modules/biblia/hooks/useVersiculoDelDia';
import { pasajeDelDia } from '@modules/biblia/models/versiculoDelDia';
import { useCaminoDeHoy } from '@modules/camino/hooks/useCaminoDeHoy';
import { usePendientes } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO, type Pendiente } from '@modules/borradores/models/borrador';
import { unoDeCadaTipo } from '@modules/borradores/use-cases/unoDeCadaTipo';
import {
  useFaltaPermiso,
  usePedirPermisoNotificaciones,
} from '@modules/notificaciones/hooks/useRecordatorios';
import { useCuantasEsperan } from '@modules/iglesia/hooks/useIglesia';
import { useHoySi } from '@modules/metas/hooks/useHoySi';
import { useGuardarMeta, useMetas } from '@modules/metas/hooks/useMetas';
import { SUGERENCIAS } from '@modules/metas/models/meta';
import { usePerfil } from '@modules/perfil/hooks/usePerfil';
import { useQuienesEnInicio } from '@modules/personas/hooks/useQuienesEnInicio';
import { useLecturaDeHoy } from '@modules/planes/hooks/useLecturaDeHoy';
import { useHechosRecientes, useTuSemana } from '@modules/progreso/hooks/useHechosRecientes';
import type { CosaDeLaSemana } from '@modules/progreso/models/semana';
import { usePulsoDeHoy } from '@modules/pulso/hooks/usePulso';
import { fechaDeHoy, type EstadoPulso } from '@modules/pulso/models/pulso';
import {
  useReflexionDeLaSemana,
  useSeHaReflexionadoHoy,
} from '@modules/reflexion/hooks/useReflexiones';
import { useCuantoPorDecidir } from '@modules/sincronizacion/hooks/useCuantoPorDecidir';
import { falloDeLoUltimo, useIntento } from '@shared/errores/fallos';
import { moverDia } from '@shared/i18n/calendario';
import { diaDeLaSemanaLegible } from '@shared/i18n/fechas';
import { horaDe } from '@shared/i18n/horas';
import type { OtraPestana } from '@shared/navigation/tipos';
import { compartirTexto } from '@shared/services/compartir/texto';
import type { DeQueEsLaReflexion } from '@shared/services/contenido/reflexionGuardada';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

import { useMiExperiencia } from '../hooks/useMiExperiencia';
import type { Creable } from '../models/creables';
import type { Modulo } from '../models/modulos';
import { dondeSeLee } from '../use-cases/dondeSeLee';
import { PantallaInicio } from './PantallaInicio';

export interface PropsInicioContenedor {
  readonly alAbrirPerfil: () => void;
  readonly alAbrirPorDecidir: () => void;
  /** Con la respuesta que se haya tocado, si se ha tocado una. */
  readonly alAbrirPulso: (elegido?: EstadoPulso) => void;
  readonly alBuscar: () => void;
  readonly alAbrir: (modulo: Modulo) => void;
  readonly alExplorar: () => void;
  /** Abre en blanco lo que se quiere apuntar. Al cerrarlo se vuelve aquí. */
  readonly alApuntar: (que: Creable) => void;
  /** Lleva a donde se elige qué se tiene a mano. */
  readonly alCambiarAccesos: () => void;
  /** Abre «Mi Inicio», donde cada quien lo pone a su manera. */
  readonly alPersonalizar: () => void;
  /** Abre el camino de hoy, por el paso que se haya tocado. */
  readonly alComenzar: (desde?: number) => void;
  /** Sobre el versículo de hoy, o sobre estos días. */
  readonly alReflexionar: (que: DeQueEsLaReflexion) => void;
  /** Lleva derecho al formulario que se quedó a medias. */
  readonly alSeguir: (pendiente: Pendiente) => void;
  /** Abre en la Biblia el capítulo del versículo del día. */
  readonly alLeer: (versiculo: VersiculoDelDia) => void;
  /** Abre algo de hoy en el sitio donde vive. */
  readonly alAbrirDelDia: (renglon: Renglon) => void;
  readonly alVerAgenda: () => void;
  /** Abre la ficha de una persona. */
  readonly alAbrirPersona: (id: string) => void;
  /** Abre en la Agenda una de sus herramientas: `manana`, o `semana/2027-01-04`. */
  readonly alOrganizar: (cual: string) => void;
  readonly alIrA: (pestana: Exclude<OtraPestana, 'Agenda'>) => void;
  /** Todo lo que se ha ido haciendo. */
  readonly alAbrirProgreso: () => void;
  /** Todas, o la que diga la clave: una que ya está, o una por poner. */
  readonly alAbrirMetas: (clave?: string) => void;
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
  const { t, i18n } = useTranslation();
  const reloj = useAhora();
  const ahora = elegida ?? reloj;
  const hoy = fechaDeHoy(ahora);

  const perfil = usePerfil();
  const pulso = usePulsoDeHoy(hoy);
  const porDecidir = useCuantoPorDecidir();
  const aMedias = usePendientes();
  const agenda = useAgenda(hoy, repositorioIglesia);
  const esperanRespuesta = useCuantasEsperan(repositorioIglesia);
  const versiculo = useVersiculoDelDia(hoy);
  const lectura = useLecturaDeHoy(hoy);
  const { marcar, ...delMarcar } = useMarcar();
  const favorito = useGuardarElDelDia(versiculo ?? null);
  // Lo hecho se lee una vez, para la semana y para las metas.
  const recientes = useHechosRecientes(ahora);
  const semana = useTuSemana(recientes, ahora);
  const deMetas = useMetas(recientes, ahora);
  const { alternar: alMarcarMeta, ...delHoySi } = useHoySi();
  const cuidar = useGuardarMeta();
  const compartir = useIntento();
  const mio = useMiExperiencia();
  const personas = useQuienesEnInicio({ hoy, hora: horaDe(ahora.toISOString()) });
  const reflexion = useReflexionDeLaSemana(hoy);
  const reflexionado = useSeHaReflexionadoHoy(hoy, pasajeDelDia(hoy));
  const faltaPermiso = useFaltaPermiso();
  const pedirPermiso = usePedirPermisoNotificaciones();

  const { hay } = agenda;
  const organizado = useOrganizado();
  const elegidas = organizado.dias.get(hoy)?.importantes;
  const { deHoy, deAyer, importantes } = useMemo(() => {
    const ayer = moverDia(hoy, -1);
    const dias = reunirDias(hay, { desde: ayer, hasta: hoy, hoy });
    return {
      deHoy: dias.get(hoy) ?? [],
      deAyer: dias.get(ayer) ?? [],
      importantes: loQueMasImporta(dias, hoy, elegidas ?? []),
    };
  }, [hay, hoy, elegidas]);
  const cuantasDeAntes = useMemo(() => reunirTareas(hay, hoy).deAntes.length, [hay, hoy]);
  const ofrecido = useLoQueToca(
    organizado,
    { hoy, ahora: ahora.getHours() * 60 + ahora.getMinutes() },
    cuantasDeAntes,
  );
  // Lo de la agenda puede fallar sin llevarse por delante lo demás de Inicio.
  const loSabido = agenda.cargando || agenda.sinCargar !== null ? null : deHoy;
  const camino = useCaminoDeHoy({
    hoy,
    ahora,
    deHoy: loSabido,
    importantes,
    lectura,
    estado: pulso.data?.estado ?? null,
    deMetas,
    enInicio: personas,
    experiencia: mio.experiencia,
    inicio: mio.inicio,
  });
  const conAlgo = semana?.dias.some((dia) => dia.conAlgo) ?? false;
  /** Se va a otra parte, donde quizá lo arregle: a la vuelta ya no viene a cuento. */
  const yendose =
    <A extends readonly unknown[]>(ir: (...args: A) => void) =>
    (...args: A): void => {
      delMarcar.olvidarFallo();
      delHoySi.olvidarFallo();
      favorito.olvidarFallo();
      ir(...args);
    };

  const alAbrirMetas = yendose(acciones.alAbrirMetas);
  const abrirLoDe = (que: CosaDeLaSemana): void => {
    if (que === 'tareas') acciones.alVerAgenda();
    else if (que === 'respondidas') acciones.alIrA('Oracion');
    else if (que !== 'lectura') acciones.alAbrir(que);
    else if (dondeSeLee(recientes.hechos ?? [], hoy) === 'planes') acciones.alAbrir('planes');
    else acciones.alIrA('Biblia');
  };

  return (
    <PantallaInicio
      nombre={perfil.data?.nombre ?? null}
      foto={organizado.retrato}
      fecha={diaDeLaSemanaLegible(hoy, i18n.language)}
      pulso={pulso.data?.estado ?? null}
      despues={pulso.data?.despues ?? null}
      experiencia={mio.experiencia}
      porElegir={mio.cargando ? null : mio.porElegir}
      camino={camino}
      deHoy={loSabido}
      conHabitos={agenda.conHabitos}
      deAyer={deAyer}
      importantes={importantes}
      hoy={hoy}
      // Sin nada en siete días no hay semana que enseñar: queda el paisaje.
      semana={semana === null && recientes.sinCargar === null ? undefined : conAlgo ? semana : null}
      metas={deMetas.metas ?? (deMetas.sinCargar === null ? undefined : null)}
      // Si está en el Arca no se dice que esté: se vuelve a preguntar.
      reflexionDeLaSemana={
        reflexion === undefined ? null : reflexion === null ? 'porHacer' : 'hecha'
      }
      personas={personas ?? []}
      predicaciones={hay.predicaciones ?? []}
      accesos={mio.accesos}
      rapidos={mio.rapidos}
      reflexionado={reflexionado}
      versiculo={versiculo}
      versiculoGuardado={favorito.guardado}
      porDecidir={porDecidir}
      esperanRespuesta={esperanRespuesta}
      // De una nota protegida no se dice ni que está a medias.
      aMedias={unoDeCadaTipo((aMedias.data ?? []).filter(({ clave }) => !esDeUnaNota(clave)))}
      faltaPermiso={faltaPermiso}
      ofrecimiento={
        // A quien no lleva aquí su agenda no se le pide que la organice.
        ofrecido === null || agenda.cargando || hay.apuntes.length === 0 ? null : (
          <TarjetaDeLoQueToca
            toca={ofrecido.toca}
            alEmpezar={yendose(() =>
              acciones.alOrganizar(
                ofrecido.toca.que === 'semana'
                  ? `semana/${ofrecido.toca.lunes}`
                  : ofrecido.toca.que,
              ),
            )}
            alDejar={ofrecido.alDejar}
          />
        )
      }
      fallo={
        delMarcar.fallo ??
        delHoySi.fallo ??
        favorito.fallo ??
        falloDeLoUltimo([cuidar, 'errores.cambio']) ??
        mio.fallo ??
        compartir.error
      }
      ahora={ahora}
      alMarcar={marcar}
      alAbrirPerfil={yendose(acciones.alAbrirPerfil)}
      alAbrirPorDecidir={acciones.alAbrirPorDecidir}
      alAbrirPulso={acciones.alAbrirPulso}
      alBuscar={acciones.alBuscar}
      alAbrir={yendose(acciones.alAbrir)}
      alExplorar={yendose(acciones.alExplorar)}
      alApuntar={yendose(acciones.alApuntar)}
      alCambiarAccesos={yendose(acciones.alCambiarAccesos)}
      alPersonalizar={yendose(acciones.alPersonalizar)}
      alElegirExperiencia={(experiencia) => mio.cambiar({ experiencia })}
      alComenzar={yendose(acciones.alComenzar)}
      alReflexionar={yendose(() =>
        acciones.alReflexionar({ de: 'pasaje', pasaje: pasajeDelDia(hoy) }),
      )}
      alReflexionarSobreLaSemana={yendose(() => acciones.alReflexionar({ de: 'semana' }))}
      alSeguir={yendose(acciones.alSeguir)}
      alPermitirAvisos={() => pedirPermiso.mutate()}
      alLeer={yendose(acciones.alLeer)}
      alAbrirDelDia={yendose(acciones.alAbrirDelDia)}
      alAbrirPersona={yendose(acciones.alAbrirPersona)}
      alVerAgenda={yendose(acciones.alVerAgenda)}
      alVerSemana={yendose(acciones.alAbrirProgreso)}
      alAbrirCifra={yendose(abrirLoDe)}
      alAbrirMeta={({ meta }) => alAbrirMetas(meta.id)}
      alMarcarMeta={(contada) => alMarcarMeta(contada, hoy)}
      alCuidar={(clase) => {
        const sugerida = SUGERENCIAS.find((una) => una.clase === clase);
        if (sugerida !== undefined) cuidar.mutate({ ...sugerida, marca: null });
      }}
      alPonerMeta={() => alAbrirMetas(CLAVE_NUEVO)}
      alGuardarVersiculo={favorito.alternar}
      alCompartirVersiculo={() => {
        if (versiculo === null || versiculo === undefined) return;
        const { texto, cita, atribucion } = versiculo;
        void compartir.intentar(
          () =>
            compartirTexto(
              t('biblia.compartir.versiculo', { texto, cita, traduccion: atribucion }),
            ),
          'biblia.compartir.fallo',
        );
      }}
    />
  );
}
