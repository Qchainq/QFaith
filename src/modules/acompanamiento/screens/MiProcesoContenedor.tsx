// «Mi proceso»: lo de quien es acompañado por otra persona. Conecta las pantallas con los hooks.
//
// Todo se guarda aquí primero y funciona sin red. Lo que necesita a la otra persona —mirar un
// código, aceptar, terminar— lo dice si no ha podido.
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { useMentorias } from '@modules/iglesia/hooks/useIglesia';
import { usePerfil } from '@modules/perfil/hooks/usePerfil';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, useIntento } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import type { PorSeguir } from '@shared/navigation/tipos';
import type { QuienInvita } from '@shared/services/supabase/repositorioAcompanamiento';

import { useComoLlega } from '../hooks/useDeDos';
import { useAcompanamientos, useHacerEntreDos } from '../hooks/useEntreDos';
import {
  useLosAcompanamientos,
  useRegistros,
  useRepositorioRegistros,
} from '../hooks/useRegistros';
import { claveDeAcompanar, leerClaveDeAcompanar } from '../models/claves';
import { esquemaFormularioAvance, type FormularioAvance } from '../models/formularioAvance';
import { sinNadaMio, type AvancePropio, type Mio } from '../models/registros';
import { TIPO_ACOMPANAMIENTO } from '../repositories/repositorioRegistros';
import {
  aceptar,
  loVeHasta,
  mirarCodigo,
  participar,
  siguePuesto,
  terminar,
  type CualMio,
  type FuentesEntreDos,
} from '../use-cases/entreDos';
import { loQueEnseno } from '../use-cases/hojas';
import {
  contarAvance,
  marcarHecho,
  pedirHablar,
  ponerEnPausa,
  proponer,
  quitarAvance,
  responder,
  retirarPropuesta,
} from '../use-cases/miProceso';
import {
  losMios,
  misObjetivos,
  pausaPorHacer,
  type MiAcompanamiento,
} from '../use-cases/participar';
import { DeAntes } from './miProceso/DeAntes';
import { DecidesContenedor } from './miProceso/DecidesContenedor';
import { PantallaAceptar } from './miProceso/PantallaAceptar';
import { PantallaAvance } from './miProceso/PantallaAvance';
import { PantallaAvances } from './miProceso/PantallaAvances';
import { PantallaCodigo } from './miProceso/PantallaCodigo';
import { PantallaDerechos } from './miProceso/PantallaDerechos';
import { PantallaObjetivo } from './miProceso/PantallaObjetivo';
import { PantallaProponer } from './miProceso/PantallaProponer';
import { PantallaQueVe } from './miProceso/PantallaQueVe';
import { PantallaRaiz } from './miProceso/PantallaRaiz';
import { PantallaRecuerdo } from './miProceso/PantallaRecuerdo';
import { PantallaUno } from './miProceso/PantallaUno';

export interface PropsMiProcesoContenedor {
  /** Lo que se quiere abrir al llegar: `claveDeAcompanar`, o un acompañamiento. */
  readonly porSeguir?: PorSeguir | undefined;
  readonly alRegresar?: () => void;
}

type Vista =
  | { readonly que: 'codigo' | 'derechos' }
  | { readonly que: 'aceptar'; readonly codigo: string; readonly invita: QuienInvita }
  /** De un acompañamiento. */
  | {
      readonly que: 'uno' | 'avances' | 'proponer' | 'queVe' | 'decides';
      readonly id: string;
    }
  | { readonly que: 'objetivo'; readonly id: string; readonly objetivoId: string }
  | {
      readonly que: 'avance';
      readonly id: string;
      readonly avanceId: string | null;
      readonly objetivoId?: string;
    };

const ESCRIBEN: readonly Vista['que'][] = ['codigo', 'aceptar', 'proponer', 'objetivo', 'avance'];

export function MiProcesoContenedor({ porSeguir, alRegresar }: PropsMiProcesoContenedor) {
  const { t } = useTranslation();
  const hoy = elDiaDe(useAhora());
  const { usuarioId } = useSincronizacion();
  const [pila, setPila] = useState<readonly Vista[]>([]);
  const vista = pila.at(-1);
  const [sinGuardar, setSinGuardar] = useState(false);

  const registros = useRegistros();
  const { mios } = useLosAcompanamientos();
  const servidor = useAcompanamientos();
  // Solo por el nombre: si no se puede preguntar, se dice sin él.
  const mentorias = useMentorias().data;
  const miNombre = usePerfil().data?.nombre ?? '';
  const { hacer, trabajando } = useHacerEntreDos();
  const { error, enMarcha, intentar } = useIntento(vista);

  const todos = useMemo(
    () =>
      losMios(
        mios,
        servidor.datos ?? [],
        (id) => mentorias?.find((una) => una.id === id)?.nombre ?? null,
      ),
    [mios, servidor.datos, mentorias],
  );
  const delQueSeVe =
    vista !== undefined && 'id' in vista ? todos.find(({ id }) => id === vista.id) : undefined;

  const abrir = (otra: Vista): void => setPila((antes) => [...antes, otra]);
  const volver = useCallback((): void => {
    setSinGuardar(false);
    setPila((antes) => antes.slice(0, -1));
  }, []);

  usePorSeguir(
    porSeguir,
    (clave) => {
      const lugar = leerClaveDeAcompanar(clave);
      // Debajo queda de quién es: al cerrarlo se ve con quién.
      setPila([
        { que: 'uno', id: lugar?.de ?? clave },
        ...(lugar === null ? [] : [{ que: 'avance' as const, id: lugar.de, avanceId: lugar.id }]),
      ]);
    },
    { abierto: vista !== undefined && ESCRIBEN.includes(vista.que), sinGuardar },
  );
  useRegresar(porSeguir, vista === undefined, alRegresar);

  const titulo = t('miProceso.titulo');
  const atras = vista === undefined ? {} : { alVolver: volver };
  const sinCargar = cargaFallida(registros);
  if (sinCargar !== null) return <PantallaConError titulo={titulo} carga={sinCargar} {...atras} />;
  const cargando = registros.isPending || (servidor.cargando && mios.length === 0);
  const ocupado = trabajando || enMarcha;

  const unoPorDentro = (lo: MiAcompanamiento, enLaRaiz: boolean) => (
    <UnoPorDentro
      lo={lo}
      hoy={hoy}
      deAntes={servidor.deAntes || servidor.sinCargar !== null}
      noDisponible={servidor.noDisponible}
      trabajando={ocupado}
      fallo={error}
      debajo={
        enLaRaiz ? <DeAntes mios={todos} alAbrir={(id) => abrir({ que: 'uno', id })} /> : null
      }
      hacer={(tarea) => void intentar(() => hacer(tarea), 'errores.cambio')}
      abrir={abrir}
      {...(enLaRaiz ? {} : { alVolver: volver })}
    />
  );

  if (vista === undefined) {
    const vivos = todos.filter(({ como }) => como !== 'terminado');
    const [solo] = vivos;
    // Con una sola persona se entra directamente: la lista sería un toque de más.
    if (!cargando && solo !== undefined && vivos.length === 1 && solo.como === 'enMarcha') {
      return unoPorDentro(solo, true);
    }
    return (
      <PantallaRaiz
        mios={todos}
        cargando={cargando}
        sinCargar={servidor.sinCargar}
        noDisponible={servidor.noDisponible}
        alAbrir={(id) => abrir({ que: 'uno', id })}
        alEscribirCodigo={() => abrir({ que: 'codigo' })}
        alVerDerechos={() => abrir({ que: 'derechos' })}
      />
    );
  }

  switch (vista.que) {
    case 'derechos':
      return <PantallaDerechos alVolver={volver} />;
    case 'codigo':
      return (
        <PantallaCodigo
          mirando={ocupado}
          fallo={error}
          alMirar={(codigo) =>
            void intentar(async () => {
              const invita = await hacer((fuentes) => mirarCodigo(fuentes, codigo));
              abrir({ que: 'aceptar', codigo, invita });
            }, 'errores.generico')
          }
          alVolver={volver}
        />
      );
    case 'aceptar':
      return (
        <PantallaAceptar
          quien={vista.invita.nombre}
          yaLeAcompana={false}
          miNombre={miNombre}
          trabajando={ocupado}
          fallo={error}
          alAceptar={(nombre) =>
            void intentar(async () => {
              const id = await hacer((fuentes) =>
                aceptar(fuentes, {
                  codigo: vista.codigo,
                  quien: vista.invita.nombre,
                  miNombre: nombre,
                  hoy,
                }),
              );
              // Ni el código ni esta pantalla sirven ya: al volver se va al principio.
              setPila([{ que: 'uno', id }]);
            }, 'errores.generico')
          }
          alVolver={() => setPila([])}
        />
      );
    case 'decides':
      return (
        <DecidesContenedor
          acompanamientoId={vista.id}
          quien={nombreDe(delQueSeVe, t('miProceso.sinNombre'))}
          hoy={hoy}
          enPausa={delQueSeVe?.como === 'enMarcha' ? (delQueSeVe.mio?.enPausa ?? null) : null}
          sePuedeTerminar={delQueSeVe !== undefined && seguiria(delQueSeVe)}
          fallo={error}
          alPausar={(enPausa) => {
            const cual = delQueSeVe === undefined ? null : cualEs(delQueSeVe, hoy);
            if (cual === null) return;
            void intentar(
              () => hacer((fuentes) => ponerEnPausa(fuentes, cual, enPausa)),
              'errores.cambio',
            );
          }}
          // Lo que queda es su recuerdo, si llegó a haber algo.
          alTerminado={() =>
            setPila((delQueSeVe?.mio ?? null) === null ? [] : [{ que: 'uno', id: vista.id }])
          }
          alVolver={volver}
        />
      );
  }

  // Lo demás es de un acompañamiento, y puede haberse ido en otro teléfono.
  if (delQueSeVe === undefined) {
    return (
      <PantallaBase
        titulo={titulo}
        alVolver={volver}
        {...(cargando || servidor.cargando ? { mensajeCargando: t('comun.cargando') } : {})}
      >
        {servidor.sinCargar === null ? (
          // Que ya no está solo se dice sabiéndolo.
          <EstadoVacio
            icono="persona"
            tinte="arcilla"
            mensaje={t(
              servidor.noDisponible
                ? 'acompanamiento.errores.noDisponible'
                : servidor.deAntes
                  ? 'miProceso.dentro.sinSaber'
                  : 'miProceso.yaNoEsta',
            )}
          />
        ) : (
          <AvisoDeCarga carga={servidor.sinCargar} />
        )}
      </PantallaBase>
    );
  }
  const quien = nombreDe(delQueSeVe, t('miProceso.sinNombre'));
  const { mio } = delQueSeVe;
  if (mio === null) {
    return (
      <PantallaAceptar
        quien={delQueSeVe.quien}
        yaLeAcompana
        miNombre={miNombre}
        trabajando={ocupado}
        fallo={error}
        alAceptar={(nombre) =>
          void intentar(
            () => hacer((fuentes) => participar(fuentes, cualEs(delQueSeVe, hoy), nombre)),
            'errores.guardar',
          )
        }
        alDecidir={() => abrir({ que: 'decides', id: vista.id })}
        alVolver={volver}
      />
    );
  }

  const cual = cualEs(delQueSeVe, hoy);
  const objetivos = delQueSeVe.el?.hoja?.objetivos ?? [];
  switch (vista.que) {
    case 'uno':
      return delQueSeVe.como === 'terminado' ? (
        <PantallaRecuerdo
          quien={quien}
          mio={mio}
          hoy={hoy}
          // En pausa, y ya retirada, no ve nada: falte lo que falte para que termine.
          loVeHasta={mio.enPausa && !pausaPorHacer(mio, delQueSeVe.el) ? null : loVeHasta(mio)}
          trabajando={ocupado}
          fallo={error}
          alRetirar={() =>
            void intentar(
              () =>
                hacer((fuentes) =>
                  terminar(fuentes, { acompanamientoId: vista.id, usuarioId }, hoy),
                ),
              'errores.cambio',
            )
          }
          alDecidir={() => abrir({ que: 'decides', id: vista.id })}
          alBorrar={
            delQueSeVe.el === null && !siguePuesto(mio)
              ? () =>
                  void intentar(async () => {
                    await hacer(({ registros: donde }) => donde.eliminar(mio.id));
                    volver();
                  }, 'errores.eliminar')
              : undefined
          }
          alVolver={volver}
        />
      ) : (
        unoPorDentro(delQueSeVe, false)
      );
    case 'avances':
      return (
        <PantallaAvances
          mio={mio}
          quien={quien}
          hoy={hoy}
          alAbrir={(avanceId) => abrir({ que: 'avance', id: vista.id, avanceId })}
          alVolver={volver}
        />
      );
    case 'proponer':
      return (
        <PantallaProponer
          enPausa={mio.enPausa}
          alProponer={async (texto, aSabiendas) => {
            await hacer((fuentes) => proponer(fuentes, cual, { texto, dia: hoy, aSabiendas }));
            volver();
          }}
          alVolver={volver}
        />
      );
    case 'queVe':
      return (
        <QueVe
          lo={delQueSeVe}
          mio={mio}
          quien={quien}
          hoy={hoy}
          alVolverACompartir={() =>
            void intentar(
              () => hacer((fuentes) => ponerEnPausa(fuentes, cual, false)),
              'errores.cambio',
            )
          }
          alVolver={volver}
        />
      );
    case 'objetivo': {
      const suyos = misObjetivos(mio, objetivos);
      const objetivo = [...suyos.porContestar, ...suyos.enPie, ...suyos.aparte].find(
        ({ id }) => id === vista.objetivoId,
      );
      if (objetivo === undefined) {
        return (
          <PantallaBase titulo={t('miProceso.objetivos.titulo')} alVolver={volver}>
            <EstadoVacio
              icono="bandera"
              tinte="arcilla"
              mensaje={t('miProceso.objetivos.yaNoEsta')}
            />
          </PantallaBase>
        );
      }
      return (
        <PantallaObjetivo
          // Si cambia lo que dice, se vuelve a preguntar desde el principio.
          key={`${objetivo.id}/${objetivo.vuelta}`}
          objetivo={objetivo}
          quien={quien}
          hoy={hoy}
          enPausa={mio.enPausa}
          alResponder={async (lo) => {
            await hacer((fuentes) => responder(fuentes, cual, objetivo, { ...lo, dia: hoy }));
            volver();
          }}
          alContarAvance={() =>
            abrir({ que: 'avance', id: vista.id, avanceId: null, objetivoId: objetivo.id })
          }
          alVolver={volver}
        />
      );
    }
    case 'avance':
      return (
        <EscribirAvance
          cual={cual}
          avanceId={vista.avanceId}
          objetivoId={vista.objetivoId}
          objetivos={misObjetivos(mio, objetivos).enPie}
          quien={quien}
          hoy={hoy}
          enPausa={mio.enPausa}
          hacer={hacer}
          alTocar={setSinGuardar}
          alVolver={volver}
        />
      );
  }
}

const nombreDe = (lo: MiAcompanamiento | undefined, sinNombre: string): string =>
  lo === undefined || lo.quien === '' ? sinNombre : lo.quien;

const cualEs = ({ id, quien, mio, el }: MiAcompanamiento, hoy: string): CualMio => {
  const empezo = el?.desde ?? null;
  return { id, quien, desde: mio?.desde ?? (empezo === null ? hoy : diaDe(empezo)) };
};

/** Queda algo que terminar: está en marcha, o el servidor todavía lo tiene. */
const seguiria = ({ mio, el }: MiAcompanamiento): boolean =>
  el !== null || (mio !== null && siguePuesto(mio));

function UnoPorDentro({
  lo,
  hoy,
  deAntes,
  noDisponible,
  trabajando,
  fallo,
  debajo,
  hacer,
  abrir,
  alVolver,
}: {
  readonly lo: MiAcompanamiento;
  readonly hoy: string;
  readonly deAntes: boolean;
  readonly noDisponible: boolean;
  readonly trabajando: boolean;
  readonly fallo: string | null;
  readonly debajo: React.ReactNode;
  readonly hacer: (tarea: (fuentes: FuentesEntreDos) => Promise<unknown>) => void;
  readonly abrir: (vista: Vista) => void;
  readonly alVolver?: () => void;
}) {
  const { t } = useTranslation();
  const { id, mio, el } = lo;
  const hoja = useMemo(() => (mio === null ? null : loQueEnseno(mio)), [mio]);
  const porLlegar = useComoLlega(el, hoja) === 'porLlegar';
  if (mio === null) return null;
  const cual = cualEs(lo, hoy);
  return (
    <PantallaUno
      quien={nombreDe(lo, t('miProceso.sinNombre'))}
      mio={mio}
      el={el}
      hoy={hoy}
      porLlegar={porLlegar}
      deAntes={deAntes}
      noDisponible={noDisponible}
      trabajando={trabajando}
      fallo={fallo}
      menu={
        noDisponible
          ? []
          : [
              {
                icono: 'anadir',
                etiqueta: t('miProceso.otroCodigo'),
                alPulsar: () => abrir({ que: 'codigo' }),
              },
            ]
      }
      debajo={debajo}
      alAbrirObjetivo={(objetivoId) => abrir({ que: 'objetivo', id, objetivoId })}
      alProponer={() => abrir({ que: 'proponer', id })}
      alRetirarPropuesta={(cualPropuesta) =>
        hacer((fuentes) => retirarPropuesta(fuentes, cual, cualPropuesta))
      }
      alMarcarHecho={(encargoId, hecho) =>
        hacer((fuentes) => marcarHecho(fuentes, cual, encargoId, hecho))
      }
      alContar={() => abrir({ que: 'avance', id, avanceId: null })}
      alAbrirAvance={(avanceId) => abrir({ que: 'avance', id, avanceId })}
      alVerAvances={() => abrir({ que: 'avances', id })}
      alPedirHablar={(quiere) =>
        hacer((fuentes) => pedirHablar(fuentes, cual, quiere ? hoy : null))
      }
      alVolverACompartir={() => hacer((fuentes) => ponerEnPausa(fuentes, cual, false))}
      alVerQueVe={() => abrir({ que: 'queVe', id })}
      alVerDerechos={() => abrir({ que: 'derechos' })}
      alDecidir={() => abrir({ que: 'decides', id })}
      alVolver={alVolver}
    />
  );
}

function QueVe({
  lo: { el },
  mio,
  quien,
  hoy,
  alVolverACompartir,
  alVolver,
}: {
  readonly lo: MiAcompanamiento;
  readonly mio: Mio;
  readonly quien: string;
  readonly hoy: string;
  readonly alVolverACompartir: () => void;
  readonly alVolver: () => void;
}) {
  // La misma que se sella y se envía.
  const hoja = useMemo(() => loQueEnseno(mio), [mio]);
  const objetivos = el?.hoja?.objetivos ?? [];
  return (
    <PantallaQueVe
      quien={quien}
      hoja={hoja}
      como={useComoLlega(el, hoja)}
      hoy={hoy}
      textoDe={(id) =>
        [...objetivos, ...mio.acepte, ...mio.propuestos].find((uno) => uno.id === id)?.texto ?? null
      }
      encargos={el?.hoja?.encargos ?? []}
      alVolverACompartir={alVolverACompartir}
      alVolver={alVolver}
    />
  );
}

function EscribirAvance({
  cual,
  avanceId,
  objetivoId,
  objetivos,
  quien,
  hoy,
  enPausa,
  hacer,
  alTocar,
  alVolver,
}: {
  readonly cual: CualMio;
  readonly avanceId: string | null;
  readonly objetivoId: string | undefined;
  readonly objetivos: readonly { readonly id: string; readonly texto: string }[];
  readonly quien: string;
  readonly hoy: string;
  readonly enPausa: boolean;
  readonly hacer: <T>(tarea: (fuentes: FuentesEntreDos) => Promise<T>) => Promise<T>;
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alVolver: () => void;
}) {
  const { t } = useTranslation();
  const repositorio = useRepositorioRegistros();
  const id = repositorio.idDe(sinNadaMio(cual.id, cual));
  const esNuevo = avanceId === null;
  const titulo = t(`miProceso.avances.${esNuevo ? 'contar' : 'corregir'}`);
  return (
    <FormularioAbierto<FormularioAvance, AvancePropio>
      tipo={TIPO_ACOMPANAMIENTO}
      clave={claveDeAcompanar({ que: 'mio', de: cual.id, id: avanceId })}
      esquema={esquemaFormularioAvance}
      idDe={() => id}
      {...(esNuevo
        ? {}
        : {
            buscar: async () => {
              const mio = await repositorio.obtener(id);
              return mio?.clase === 'mio'
                ? (mio.avances.find((avance) => avance.id === avanceId) ?? null)
                : null;
            },
            siNoEsta: (
              <EstadoVacio
                icono="notas"
                tinte="arcilla"
                mensaje={t('miProceso.avances.yaNoEsta')}
              />
            ),
          })}
      titulo={titulo}
      alVolver={alVolver}
      alTocar={alTocar}
    >
      {({ registro: avance, aMedias, marca }) => (
        <PantallaAvance
          avance={avance}
          objetivoId={objetivoId}
          objetivos={objetivos}
          quien={quien}
          hoy={hoy}
          enPausa={enPausa}
          aMedias={aMedias}
          alGuardar={async (escrito, aSabiendas) => {
            await hacer((fuentes) =>
              contarAvance(fuentes, cual, { ...escrito, id: avance?.id, aSabiendas, marca }),
            );
          }}
          alQuitar={
            avance === undefined
              ? undefined
              : async () => {
                  await hacer((fuentes) => quitarAvance(fuentes, cual, avance.id));
                }
          }
          alVolver={alVolver}
        />
      )}
    </FormularioAbierto>
  );
}
