// Que participe desde su aplicación, y qué ve cada quien. Conecta las pantallas con los hooks.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAhora } from '@modules/agenda/hooks/useAhora';
import { useLoQuePideOrar } from '@modules/iglesia/components/useLoQuePideOrar';
import { usePerfil } from '@modules/perfil/hooks/usePerfil';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, useIntento } from '@shared/errores/fallos';

import { AsiLoVe } from '../../components/participar/AsiLoVe';
import { EscribirPalabras } from '../../components/participar/EscribirPalabras';
import { Invitar } from '../../components/participar/Invitar';
import { Participa } from '../../components/participar/Participa';
import { usePararOAvisar } from '../../components/PararOAvisar';
import { useComoLlega } from '../../hooks/useDeDos';
import { useAcompanamientos, useHacerEntreDos } from '../../hooks/useEntreDos';
import {
  useHacerConRegistros,
  useLosAcompanamientos,
  useRegistros,
} from '../../hooks/useRegistros';
import { etapaDe } from '../../models/registros';
import {
  darPorVisto,
  decirPalabras,
  elegirQueComparto,
  invitar,
  retirarInvitacion,
} from '../../use-cases/entreDos';
import { loQueLeEnseno, procesoQueVe, type LoDeLaAgenda } from '../../use-cases/hojas';
import { comoParticipa, loQueCuenta } from '../../use-cases/participar';
import { acogerPropuesta } from '../../use-cases/procesos';
import type { PropsVista } from '../vista';

/** Sin haber abierto la agenda, lo de los objetivos y lo demás se sigue sabiendo. */
const SIN_AGENDA: LoDeLaAgenda = { proxima: null, encargos: [] };

export function VistaParticipar({
  persona: { id: personaId, nombre },
  hoy,
  agenda,
  alAbrir,
  alVolver,
}: PropsVista) {
  const { t } = useTranslation();
  const ahora = useAhora();
  const registros = useRegistros();
  const { proceso, terminados, vinculo } = useLosAcompanamientos().de(personaId);
  const servidor = useAcompanamientos();
  const miNombre = usePerfil().data?.nombre ?? '';
  const { hacer, trabajando } = useHacerEntreDos();
  const { hacer: apuntar, trabajando: apuntando } = useHacerConRegistros();
  const { error, enMarcha, intentar } = useIntento();
  const [abierto, setAbierto] = useState<'asiLoVe' | 'palabras' | null>(null);
  const [aMedias, setAMedias] = useState<string | null>(null);

  const como = comoParticipa(vinculo, servidor.datos ?? [], ahora);
  const el = como.que === 'participa' ? como.el : null;
  // El mismo que se le enseña: de uno que se cerró antes de que participara no ve nada.
  const suProceso = procesoQueVe({ proceso, terminados, vinculo });
  const cerrado = proceso === null && suProceso !== null;
  const parar = usePararOAvisar({
    acompanamientoId: el?.id ?? vinculo.acompanamientoId,
    hoy,
    termina: {
      titulo: t('acompanamiento.participar.parar.terminar'),
      detalle: t('acompanamiento.participar.parar.terminarDetalle'),
      quePasa: t(
        `acompanamiento.participar.parar.${cerrado ? 'terminarCerrado' : 'terminarPregunta'}`,
      ),
      confirmar: t('acompanamiento.participar.parar.terminarSi'),
    },
    alTerminado: () => setAbierto(null),
  });

  const hoja = useMemo(
    () => loQueLeEnseno({ proceso, terminados, vinculo }, agenda ?? SIN_AGENDA),
    [proceso, terminados, vinculo, agenda],
  );
  const llega = useComoLlega(el, hoja);
  const oraciones = useLoQuePideOrar(el?.otraPersonaId ?? null, nombre);

  // «Nuevo» se queda mientras se mira, aunque ya esté apuntado que se ha visto.
  const [leidoAlEntrar, setLeidoAlEntrar] = useState<readonly string[] | null>(null);
  if (leidoAlEntrar === null && registros.data !== undefined) setLeidoAlEntrar(vinculo.leido);
  const suya = el?.hoja ?? null;
  const contado = useMemo(
    () =>
      suya === null
        ? []
        : loQueCuenta(suya, {
            objetivos: suProceso?.objetivos ?? [],
            encargos: agenda?.encargos ?? [],
            leido: leidoAlEntrar ?? [],
          }),
    [suya, suProceso, agenda, leidoAlEntrar],
  );
  const apuntados = useRef(new Set<string>());
  useEffect(() => {
    if (leidoAlEntrar === null) return;
    const leido = contado
      .map(({ id }) => id)
      .filter((id) => !vinculo.leido.includes(id) && !apuntados.current.has(id));
    if (leido.length === 0) return;
    for (const id of leido) apuntados.current.add(id);
    // Si no se ha podido apuntar, la próxima vez volverá a salir como nuevo: no hay nada que decir.
    void apuntar((donde) => darPorVisto({ registros: donde }, personaId, { leido })).catch(
      () => undefined,
    );
  }, [contado, apuntar, leidoAlEntrar, personaId, vinculo.leido]);

  if (parar.pantalla !== null) return <>{parar.pantalla}</>;

  const titulo = t('acompanamiento.participar.titulo');
  const sinCargar = cargaFallida(registros);
  if (sinCargar !== null) {
    return <PantallaConError titulo={titulo} carga={sinCargar} alVolver={alVolver} />;
  }
  if (registros.isPending) {
    return (
      <PantallaBase titulo={titulo} mensajeCargando={t('comun.cargando')} alVolver={alVolver} />
    );
  }

  const ocupado = trabajando || apuntando || enMarcha;
  if (como.que !== 'participa') {
    return (
      <Invitar
        nombre={nombre}
        como={como}
        miNombre={vinculo.miNombre === '' ? miNombre : vinculo.miNombre}
        sinProceso={proceso === null}
        noDisponible={servidor.noDisponible}
        trabajando={ocupado}
        fallo={parar.fallo ?? error}
        alInvitar={(elegido) =>
          void intentar(
            () => hacer((fuentes) => invitar(fuentes, { personaId, nombre: elegido }, new Date())),
            'errores.generico',
          )
        }
        alRetirar={() =>
          void intentar(
            () => hacer((fuentes) => retirarInvitacion(fuentes, personaId)),
            'errores.cambio',
          )
        }
        alHacerOtro={() =>
          void intentar(
            () =>
              hacer(async (fuentes) => {
                await retirarInvitacion(fuentes, personaId);
                await invitar(fuentes, { personaId, nombre: vinculo.miNombre }, new Date());
              }),
            'errores.cambio',
          )
        }
        alEmpezar={() => alAbrir({ que: 'empezar' })}
        alVolver={alVolver}
      />
    );
  }

  if (abierto === 'asiLoVe') {
    return (
      <AsiLoVe
        nombre={nombre}
        hoja={hoja}
        comparto={vinculo.comparto}
        hoy={hoy}
        sinAgenda={agenda === null}
        como={llega}
        alVolver={() => setAbierto(null)}
      />
    );
  }

  return (
    <Participa
      nombre={nombre}
      hoy={hoy}
      el={el}
      nada={como.nada && !oraciones.hay}
      // Con la agenda sin abrir no se sabe qué se le enseña, y tampoco se publica.
      porLlegar={agenda !== null && llega === 'porLlegar'}
      deAntes={servidor.deAntes || servidor.sinCargar !== null}
      cerrado={cerrado}
      alEmpezar={suProceso === null ? () => alAbrir({ que: 'empezar' }) : undefined}
      contado={contado}
      vinculo={vinculo}
      etapa={suProceso === null ? null : etapaDe(suProceso)}
      agenda={agenda}
      oraciones={oraciones.seccion}
      parar={parar}
      trabajando={ocupado}
      fallo={parar.fallo ?? error ?? oraciones.fallo}
      hoja={
        oraciones.hoja ??
        (abierto === 'palabras' ? (
          <EscribirPalabras
            nombre={nombre}
            escritas={vinculo.palabras?.texto ?? ''}
            aMedias={aMedias}
            alGuardar={async (texto, aSabiendas) => {
              await hacer((fuentes) =>
                decirPalabras(fuentes, personaId, { texto, dia: hoy, aSabiendas }),
              );
              setAMedias(null);
              setAbierto(null);
            }}
            alCerrar={(escrito) => {
              setAMedias(escrito);
              setAbierto(null);
            }}
          />
        ) : null)
      }
      alAtender={(hablarAtendido) =>
        void intentar(
          () => hacer((fuentes) => darPorVisto(fuentes, personaId, { hablarAtendido })),
          'errores.cambio',
        )
      }
      alAcoger={
        proceso === null
          ? undefined
          : (propuesto) =>
              void intentar(
                () => apuntar((donde) => acogerPropuesta(donde, proceso.id, propuesto, hoy)),
                'errores.guardar',
              )
      }
      alCompartir={(comparto) =>
        void intentar(
          () => hacer((fuentes) => elegirQueComparto(fuentes, personaId, comparto)),
          'errores.cambio',
        )
      }
      alVerComoLoVe={() => setAbierto('asiLoVe')}
      alEscribirPalabras={() => setAbierto('palabras')}
      alQuitarPalabras={() =>
        void intentar(
          () =>
            hacer((fuentes) =>
              decirPalabras(fuentes, personaId, { texto: '', dia: hoy, aSabiendas: true }),
            ),
          'errores.cambio',
        )
      }
      alAbrirGuia={() => alAbrir({ que: 'guia' })}
      alVolver={alVolver}
    />
  );
}
