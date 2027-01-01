// Una lectura en grupo, con todo lo que hay dentro. Conecta las pantallas puras con los hooks.
//
// Lo del grupo está en el servidor y lo de quien mira, en su plan de este teléfono. Se juntan
// aquí: por dónde va el grupo sale de la fecha, y por dónde va uno, de lo que ha leído.
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { HojaConPregunta } from '@modules/iglesia/components/HojaConPregunta';
import { PantallaAvisarDeAbuso } from '@modules/iglesia/screens/PantallaAvisarDeAbuso';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { Boton } from '@shared/components/Boton';
import { CodigoParaCompartir } from '@shared/components/CodigoParaCompartir';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Fila } from '@shared/components/Fila';
import type { NombreIcono } from '@shared/components/Icono';
import type { AccionDeMenu } from '@shared/components/MenuDeCabecera';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo, useIntento } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import { horaDe } from '@shared/i18n/horas';
import { compartirTexto } from '@shared/services/compartir/texto';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { MOTIVOS } from '@shared/services/supabase/repositorioComparticion';
import {
  MAXIMO_SIN_IGLESIA,
  type Animo,
} from '@shared/services/supabase/repositorioLecturaEnGrupo';

import { DejadoAMedias } from '../components/DejadoAMedias';
import { OpcionesDeUnPensamiento } from '../components/LoQueSeLlevan';
import { FilaDelObjetivo, type MiObjetivo } from '../components/ObjetivoDelGrupo';
import { QuienesLeen } from '../components/QuienesLeen';
import {
  useApuntarReunion,
  useCambiarAnimo,
  useDecirDelObjetivo,
  useElegirRitmo,
  useHacerConUnPensamiento,
  useHacerEnLaLectura,
  useLecturasDelGrupo,
  useLoDeUnaLectura,
  useQuienesLeen,
  useUnirseALectura,
} from '../hooks/useLecturaEnGrupo';
import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import { useMiNombre } from '../hooks/useMiNombre';
import { useMisPlanes, usePlanPorDentro, type PlanPorDentro } from '../hooks/usePlanes';
import { claveDelGrupo } from '../models/clave';
import { esquemaFormularioReunion, type FormularioReunion } from '../models/formulariosDelGrupo';
import {
  diaDeLaLectura,
  diaDeMirarla,
  dondeVaElGrupo,
  llegaronA,
  yaSeCuenta,
} from '../models/grupo';
import {
  animoConocido,
  escribirDestino,
  pideNombre,
  type AlguienDelGrupo,
  type LecturaDelGrupo,
  type Pensamiento,
} from '../models/loDelGrupo';
import { planDelGrupo, semanaDelGrupo, semanaDeLaLectura } from '../use-cases/guiaDelGrupo';
import { miPlanDe, type AccionSobreUnaLectura } from '../use-cases/lecturaEnGrupo';
import type { AccionSobreUnPensamiento } from '../use-cases/pensamientosDelGrupo';
import { proximaReunion, temasDeLaSemana } from '../use-cases/reunionDelGrupo';
import { EscribirAlGrupoContenedor } from './EscribirAlGrupoContenedor';
import { PantallaDescansosDelGrupo } from './PantallaDescansosDelGrupo';
import { PantallaLecturaEnGrupo } from './PantallaLecturaEnGrupo';
import { PantallaNombreDelGrupo } from './PantallaNombreDelGrupo';
import { PantallaObjetivosDelGrupo } from './PantallaObjetivosDelGrupo';
import { PantallaPonerObjetivo } from './PantallaPonerObjetivo';
import { PantallaReunionDelGrupo } from './PantallaReunionDelGrupo';
import { PantallaUnaDelGrupo } from './PantallaUnaDelGrupo';
import { PantallaUnirseAlGrupo } from './PantallaUnirseAlGrupo';

/**
 * Mi plan con esa lectura. Con número, esa de sus lecturas; sin él, por dentro. `destino` es a
 * donde se vuelve al cerrarlo.
 */
export type AbrirMiPlan = (
  inscripcionId: string,
  numero: number | undefined,
  destino: string,
) => void;

export interface PropsUnaLecturaEnGrupoContenedor {
  readonly id: string;
  readonly hoy: string;
  /** Cómo se llega: con algo que decir, o a hacer algo. */
  readonly recienLlegado: {
    readonly hecho?: string;
    readonly escribir?: number;
    readonly reunion?: boolean;
    readonly invitando?: boolean;
    readonly propuesta?: boolean;
  };
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alAbrirPlan: AbrirMiPlan;
  readonly alAbrirEnLaAgenda?: ((apunteId: string, dia: string) => void) | undefined;
  /** Con quienes la leían. */
  readonly alProponerOtra: (conQuienes: {
    readonly grupoId: string | null;
    readonly sinIglesia: boolean;
  }) => void;
  /** Ya no se está en ella, o ya no está. Con lo que hay que decir. */
  readonly alSalir: (hecho: string) => void;
  readonly alVolver: () => void;
}

export function UnaLecturaEnGrupoContenedor(props: PropsUnaLecturaEnGrupoContenedor) {
  const { id, hoy, alVolver } = props;
  const { t } = useTranslation();
  const lista = useLecturasDelGrupo();
  const mios = useMisPlanes();
  const mio = miPlanDe(mios.data ?? [], id);
  const dentro = usePlanPorDentro(mio?.id ?? '', hoy);
  const hacer = useHacerEnLaLectura(id);
  const [recienLlegado, setRecienLlegado] = useState(props.recienLlegado);
  const sinNadaAMedias = useCallback((): void => setRecienLlegado({}), []);
  /** Ya se ha enseñado. Al unirse hay que leer el plan nuevo, y no puede cerrarse mientras. */
  const [abierta, setAbierta] = useState(false);

  const lectura = lista.datos?.lecturas.find((una) => una.id === id) ?? null;
  const titulo = lectura?.titulo ?? t('planes.grupo.titulo');
  // Con lo de antes a la vista no se sabe si ya no está, o si es que todavía no había llegado.
  const sinCargar =
    lista.sinCargar ??
    cargaFallida(mios) ??
    dentro.sinCargar ??
    (lectura === null && lista.deAntes
      ? { error: 'errores.cargar', alReintentar: lista.alReintentar }
      : null);
  if (sinCargar !== null) {
    return <PantallaConError titulo={titulo} carga={sinCargar} alVolver={alVolver} />;
  }
  const falta =
    lista.cargando ||
    mios.data === undefined ||
    dentro.datos === undefined ||
    (lectura === null && !lista.alDia && !lista.noDisponible);
  if (!falta && !abierta && lectura !== null) setAbierta(true);
  if (falta && (!abierta || lectura === null)) {
    return (
      <PantallaBase titulo={titulo} mensajeCargando={t('comun.cargando')} alVolver={alVolver} />
    );
  }

  // Se venía a terminar algo de una lectura en la que ya no se está.
  const { escribir, reunion } = recienLlegado;
  if ((escribir !== undefined || reunion === true) && lectura?.participo !== true) {
    return (
      <DejadoAMedias
        destino={
          escribir === undefined
            ? { que: 'reunion', id }
            : { que: 'escribir', id, numero: escribir }
        }
        alAcabar={sinNadaAMedias}
        alVolver={alVolver}
      />
    );
  }

  if (lectura === null) {
    const motivo = lista.noDisponible ? t('planes.grupo.noDisponible.mensaje') : null;
    return (
      <PantallaBase
        titulo={titulo}
        alVolver={alVolver}
        fallo={falloDeLoUltimo([hacer, 'errores.cambio'])}
      >
        <Desplazable>
          <EstadoVacio
            icono="iglesia"
            tinte="oliva"
            mensaje={
              motivo ??
              (mio === null ? t('planes.grupo.errores.noEsta') : t('planes.grupo.yaNoEsta.texto'))
            }
          >
            {motivo !== null || mio === null ? null : (
              <Boton
                etiqueta={t('planes.grupo.yaNoEsta.seguir')}
                cargando={hacer.isPending}
                onPress={() =>
                  hacer.mutate(
                    { hacer: 'seguirPorMiCuenta' },
                    { onSuccess: () => props.alAbrirPlan(mio.id, undefined, '') },
                  )
                }
              />
            )}
          </EstadoVacio>
        </Desplazable>
      </PantallaBase>
    );
  }

  return (
    <PorDentro
      {...props}
      recienLlegado={recienLlegado}
      lectura={lectura}
      plan={dentro.datos ?? null}
      faltaElPlan={dentro.datos === null}
      deAntes={lista.deAntes}
      alReintentar={lista.alReintentar}
    />
  );
}

/** En qué parte de la lectura se está. */
type Vista =
  | { readonly en: 'grupo' }
  | { readonly en: 'una'; readonly numero: number }
  | { readonly en: 'escribir'; readonly numero: number; readonly desde: 'grupo' | 'una' }
  | { readonly en: 'unirse' | 'descansos' | 'renombrar' | 'miNombre' }
  | { readonly en: 'objetivos' }
  /** El de una semana, para ponerlo o cambiarlo. */
  | { readonly en: 'objetivo'; readonly semana: number; readonly antes: Vista }
  | { readonly en: 'reunion'; readonly id: string }
  | { readonly en: 'avisarDeObjetivo'; readonly objetivoId: string }
  /** `null`: del nombre de la lectura. */
  | {
      readonly en: 'avisar';
      readonly de: Pensamiento | null;
      readonly antes: Vista;
    };

/** Lo que sale desde abajo, sin irse de donde se está. */
type Hoja =
  | { readonly de: 'quienes' | 'invitar' | 'salir' | 'terminar' | 'retirar' }
  | { readonly de: 'sacar'; readonly persona: AlguienDelGrupo }
  | { readonly de: 'objetivo'; readonly semana: number }
  | { readonly de: 'pensamiento'; readonly cual: Pensamiento };

const EL_GRUPO: Vista = { en: 'grupo' };

interface PropsPorDentro extends PropsUnaLecturaEnGrupoContenedor {
  readonly lectura: LecturaDelGrupo;
  /** `null` si no está en este teléfono, o si todavía no se participa. */
  readonly plan: PlanPorDentro | null;
  /** Se sabe que no está, y no que aún se está leyendo. */
  readonly faltaElPlan: boolean;
  readonly deAntes: boolean;
  readonly alReintentar: () => void;
}

function PorDentro({
  id,
  hoy,
  lectura,
  plan,
  faltaElPlan,
  deAntes,
  alReintentar,
  recienLlegado,
  alTocar,
  alAbrirPlan,
  alAbrirEnLaAgenda,
  alProponerOtra,
  alSalir,
  alVolver,
}: PropsPorDentro) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const frases = useFrasesDelGrupo(hoy);
  const [vista, setVista] = useState<Vista>(() =>
    recienLlegado.escribir !== undefined
      ? { en: 'escribir', numero: recienLlegado.escribir, desde: 'grupo' }
      : recienLlegado.reunion === true
        ? { en: 'reunion', id: generarUuid() }
        : EL_GRUPO,
  );
  const [hoja, setHoja] = useState<Hoja | null>(
    recienLlegado.invitando === true ? { de: 'invitar' } : null,
  );
  const [hecho, setHecho] = useState<string | null>(recienLlegado.hecho ?? null);
  const [recienPropuesta, setRecienPropuesta] = useState(recienLlegado.propuesta === true);
  /** Lo de un pensamiento se dice junto a ellos, que es donde se está mirando. */
  const [hechoConUno, setHechoConUno] = useState<string | null>(null);
  /**
   * Cómo era al pulsar «Unirme». Se sigue viendo la misma ficha hasta que se haya leído el plan
   * nuevo: sin él, tocar la lectura de hoy volvería a preguntar por dónde se empieza.
   */
  const [uniendose, setUniendose] = useState<LecturaDelGrupo | null>(null);
  const sitio = useRef(0);
  const sitioDeObjetivos = useRef(0);
  /** Se dice arriba del todo: si se había bajado, hay que volver a subir para que se lea. */
  const decirArriba = (dicho: string): void => {
    sitio.current = 0;
    setHecho(dicho);
  };
  /**
   * Al volver de escribir una frase, o de avisar de una. Se olvida por dónde se iba: es esa parte
   * la que se trae a la vista (`LoQueSeLlevan`), que con lo recién escrito ha cambiado de sitio.
   */
  const decirJuntoALasFrases = (dicho: string): void => {
    sitio.current = 0;
    setHechoConUno(dicho);
  };

  const { usuarioId } = useSincronizacion();
  const { participo, cerrada, personas } = lectura;
  const organizo = lectura.organizadorId === usuarioId;
  const entreNosotros = pideNombre({ id: lectura.iglesiaId });
  const [miNombre, setMiNombre] = useMiNombre();
  const donde = dondeVaElGrupo(lectura, diaDeMirarla(lectura, hoy));
  /** La de hoy, o la última que ha leído el grupo. */
  const reciente = Math.max(1, llegaronA(donde));
  const numero = 'numero' in vista ? vista.numero : reciente;
  const sePuedeEscribir = !cerrada && yaSeCuenta(lectura, numero, hoy);
  const semanaDeAhora = semanaDeLaLectura(lectura, reciente);

  const lo = useLoDeUnaLectura(participo ? lectura : null, numero);
  const quienes = useQuienesLeen(lectura, hoja?.de === 'quienes' || vista.en === 'miNombre');
  const unirse = useUnirseALectura();
  const hacer = useHacerEnLaLectura(id);
  const conUno = useHacerConUnPensamiento(id);
  const animar = useCambiarAnimo();
  const ritmo = useElegirRitmo();
  const decirObjetivo = useDecirDelObjetivo();
  const apuntar = useApuntarReunion();
  const compartir = useIntento();

  if (uniendose !== null && unirse.isSuccess && plan !== null) setUniendose(null);

  const acciones = [unirse, hacer, conUno, animar, ritmo, decirObjetivo];
  const trabajando = acciones.some(({ isPending }) => isPending);
  const fallo = falloDeLoUltimo(...acciones.map((accion) => [accion, 'errores.cambio'] as const));
  /** Lo que se dijo de lo anterior ya no viene a cuento. */
  const empezarDeNuevo = (): void => {
    for (const accion of acciones) accion.reset();
    setHecho(null);
    setRecienPropuesta(false);
    setHechoConUno(null);
    setHoja(null);
  };
  const ir = (a: Vista): void => {
    empezarDeNuevo();
    alTocar(false);
    setVista(a);
  };
  const alGrupo = (): void => ir(EL_GRUPO);
  const alAvisar = (de: Pensamiento | null) => (): void => ir({ en: 'avisar', de, antes: vista });
  const escribir = (): void =>
    ir({ en: 'escribir', numero, desde: vista.en === 'una' ? 'una' : 'grupo' });

  const accion = (
    icono: NombreIcono,
    cual:
      | 'verPlan'
      | 'objetivos'
      | 'descansos'
      | 'renombrar'
      | 'terminar'
      | 'retirar'
      | 'salir'
      | 'avisar',
    alPulsar: () => void,
  ): AccionDeMenu => ({
    icono,
    etiqueta: t(`planes.grupo.menu.${cual}`),
    alPulsar,
    destructivo: cual === 'retirar' || cual === 'terminar',
  });
  const paraRetirar = lectura.puedoRetirarla
    ? [accion('papelera', 'retirar', () => setHoja({ de: 'retirar' }))]
    : [];
  // Del nombre que uno mismo le ha puesto no hay de qué avisar.
  const paraAvisar = organizo ? [] : [accion('aviso', 'avisar', alAvisar(null))];

  const mio = useMemo(
    () =>
      plan === null
        ? null
        : {
            actual: plan.recorrido.actual,
            leidas: new Set(
              plan.delUsuario.flatMap((dia) => (dia.completadoEn === null ? [] : [dia.numero])),
            ),
          },
    [plan],
  );

  /** Sin el plan aquí no hay dónde apuntarlo, y antes de empezar no hay nada que haber hecho. */
  const miObjetivo = (semana: number): MiObjetivo | null =>
    plan === null || donde.clase === 'porEmpezar'
      ? null
      : {
          cumplido: (plan.inscripcion.objetivos ?? []).includes(semana),
          comparto: lectura.comparto,
          alMarcar: (cumplido) => {
            if (trabajando) return;
            setHecho(null);
            decirObjetivo.mutate({
              inscripcionId: plan.inscripcion.id,
              semana,
              cumplido,
              loVeEl: lectura.comparto ? id : null,
            });
          },
        };

  const hacerEsto = (
    accion: AccionSobreUnaLectura,
    alAcabar: () => void = () => undefined,
  ): void => {
    empezarDeNuevo();
    hacer.mutate(accion, { onSuccess: alAcabar });
  };
  const conElPensamiento = (accion: AccionSobreUnPensamiento): void => {
    empezarDeNuevo();
    conUno.mutate(accion, {
      onSuccess: () => {
        if (accion.hacer === 'avisar') setVista(vista.en === 'avisar' ? vista.antes : EL_GRUPO);
        if (accion.hacer !== 'avisar') {
          setHechoConUno(t(`planes.grupo.llevo.hecho.${accion.hacer}`));
        } else if (accion.pensamientoId === null) decirArriba(t('planes.grupo.avisar.hecho'));
        else decirJuntoALasFrases(t('planes.grupo.llevo.hecho.avisar'));
      },
    });
  };

  const preguntar = (cual: 'salir' | 'terminar' | 'retirar') => (
    <HojaConPregunta
      titulo={t(`planes.grupo.${cual}.titulo`)}
      quePasa={
        cual !== 'salir'
          ? t(`planes.grupo.${cual}.quePasa`)
          : personas <= 1
            ? t('planes.grupo.salir.quePasaSiEstasSolo')
            : organizo
              ? t(
                  lectura.alcance === 'church'
                    ? 'planes.grupo.salir.quePasaSiOrganizasIglesia'
                    : 'planes.grupo.salir.quePasaSiOrganizas',
                )
              : t('planes.grupo.salir.quePasa')
      }
      confirmar={t(`planes.grupo.${cual}.si`)}
      trabajando={hacer.isPending}
      alConfirmar={() =>
        hacerEsto({ hacer: cual }, () => {
          const dicho = t(`planes.grupo.${cual}.hecho`);
          if (cual === 'terminar') decirArriba(dicho);
          else alSalir(dicho);
        })
      }
      alCerrar={() => setHoja(null)}
    />
  );
  const deLaHoja = (): ReactNode => {
    if (hoja === null) return undefined;
    switch (hoja.de) {
      case 'quienes':
        return (
          <QuienesLeen
            personas={quienes.data}
            sinCargar={cargaFallida(quienes)}
            organizadorId={lectura.organizadorId}
            alSacar={
              organizo && !cerrada && lectura.alcance === 'invited'
                ? (persona) => setHoja({ de: 'sacar', persona })
                : undefined
            }
            alCambiarMiNombre={
              entreNosotros && participo ? () => ir({ en: 'miNombre' }) : undefined
            }
            alCerrar={() => setHoja(null)}
          />
        );
      case 'sacar': {
        const { usuarioId: personaId, nombre } = hoja.persona;
        return (
          <HojaConPregunta
            titulo={t('planes.grupo.sacar.titulo', {
              nombre: nombre ?? t('planes.grupo.sinNombre'),
            })}
            quePasa={t('planes.grupo.sacar.quePasa')}
            confirmar={t('planes.grupo.sacar.si')}
            trabajando={hacer.isPending}
            alConfirmar={() =>
              hacerEsto({ hacer: 'sacar', personaId }, () =>
                decirArriba(t('planes.grupo.sacar.hecho')),
              )
            }
            alCerrar={() => setHoja({ de: 'quienes' })}
          />
        );
      }
      case 'invitar':
        return (
          <HojaInferior titulo={t('planes.grupo.grupo.invitar')} alCerrar={() => setHoja(null)}>
            <CodigoParaCompartir
              codigo={lectura.codigo ?? ''}
              rotulo={t('planes.grupo.codigo.deLaLectura')}
              nota={
                entreNosotros
                  ? t('planes.grupo.codigo.soloParaTuGente', { caben: MAXIMO_SIN_IGLESIA })
                  : t('planes.grupo.codigo.soloDeAqui', { iglesia: lectura.iglesia })
              }
              mensaje={t('planes.grupo.codigo.mensaje', {
                titulo: lectura.titulo,
                codigo: lectura.codigo,
              })}
              compartir={t('planes.grupo.codigo.compartir')}
              copiar={t('planes.grupo.codigo.copiar')}
              copiado={t('planes.grupo.codigo.copiado')}
            />
          </HojaInferior>
        );
      case 'objetivo': {
        const { semana } = hoja;
        const { objetivo } = semanaDelGrupo(lectura, semana, idioma);
        if (objetivo === null) return undefined;
        return (
          <HojaInferior
            titulo={t('planes.grupo.objetivo.soloSemana', { cual: semana })}
            alCerrar={() => setHoja(null)}
          >
            <View>
              <FilaDelObjetivo
                texto={objetivo.texto}
                // De una semana a la que el grupo no ha llegado, tampoco.
                mio={semana > semanaDeAhora ? null : miObjetivo(semana)}
              />
              {organizo ? (
                <Fila
                  icono="editar"
                  tinte="neutro"
                  titulo={t('planes.grupo.objetivos.cambiar')}
                  alPulsar={() => ir({ en: 'objetivo', semana, antes: { en: 'objetivos' } })}
                />
              ) : objetivo.id === null ? null : (
                <Fila
                  icono="aviso"
                  tinte="neutro"
                  titulo={t('planes.grupo.menu.avisar')}
                  alPulsar={() =>
                    objetivo.id === null
                      ? undefined
                      : ir({ en: 'avisarDeObjetivo', objetivoId: objetivo.id })
                  }
                />
              )}
            </View>
          </HojaInferior>
        );
      }
      case 'pensamiento':
        return (
          <OpcionesDeUnPensamiento
            pensamiento={hoja.cual}
            numero={numero}
            trabajando={trabajando}
            sePuedeEscribir={sePuedeEscribir}
            alHacer={conElPensamiento}
            alEscribir={escribir}
            alAvisar={alAvisar(hoja.cual)}
            alCerrar={() => setHoja(null)}
          />
        );
      default:
        return preguntar(hoja.de);
    }
  };

  // ── Lo que ocupa la pantalla entera ──────────────────────────────────

  if (vista.en === 'avisar') {
    const { de, antes } = vista;
    return (
      <PantallaAvisarDeAbuso
        motivos={MOTIVOS}
        nota={t(de === null ? 'planes.grupo.avisar.nota' : 'planes.grupo.llevo.avisarNota')}
        deAlguien={de !== null}
        trabajando={conUno.isPending}
        fallo={fallo}
        alEnviar={(motivo, dejarDeRecibir) =>
          conElPensamiento({
            hacer: 'avisar',
            pensamientoId: de?.id ?? null,
            motivo,
            dejarDeRecibir,
          })
        }
        alCerrar={() => ir(antes)}
      />
    );
  }

  if (vista.en === 'avisarDeObjetivo') {
    const { objetivoId } = vista;
    return (
      <PantallaAvisarDeAbuso
        motivos={MOTIVOS}
        nota={t('planes.grupo.avisar.objetivoNota')}
        deAlguien={false}
        trabajando={hacer.isPending}
        fallo={fallo}
        alEnviar={(motivo) =>
          hacerEsto({ hacer: 'avisarDeObjetivo', objetivoId, motivo }, () => {
            setVista({ en: 'objetivos' });
            setHecho(t('planes.grupo.avisar.hecho'));
          })
        }
        alCerrar={() => ir({ en: 'objetivos' })}
      />
    );
  }

  if (!participo || vista.en === 'unirse' || uniendose !== null) {
    return (
      <PantallaUnirseAlGrupo
        lectura={uniendose ?? lectura}
        hoy={hoy}
        trabajando={uniendose !== null}
        fallo={fallo}
        hecho={uniendose === null ? hecho : null}
        menu={participo ? [] : [...paraRetirar, ...paraAvisar]}
        miNombre={miNombre}
        alNombrarme={setMiNombre}
        alUnirse={(como) => {
          empezarDeNuevo();
          setUniendose(lectura);
          unirse.mutate(
            { ficha: lectura, hoy, nombre: miNombre, ...como },
            {
              onSuccess: () => {
                setVista(EL_GRUPO);
                setHecho(t('planes.grupo.ficha.hecha'));
              },
              onError: () => setUniendose(null),
            },
          );
        }}
        hoja={deLaHoja()}
        alVolver={participo ? alGrupo : alVolver}
      />
    );
  }

  if (vista.en === 'escribir') {
    return (
      <EscribirAlGrupoContenedor
        // El de cada lectura es otro.
        key={vista.numero}
        lecturaId={id}
        numero={vista.numero}
        escrita={frases.lectura(lectura, vista.numero)}
        lo={lo}
        alTocar={alTocar}
        alEnviado={(dicho) => {
          ir(vista.desde === 'una' ? { en: 'una', numero: vista.numero } : EL_GRUPO);
          decirJuntoALasFrases(dicho);
        }}
        alVolver={() => ir(vista.desde === 'una' ? { en: 'una', numero: vista.numero } : EL_GRUPO)}
      />
    );
  }

  if (vista.en === 'descansos') {
    return (
      <PantallaDescansosDelGrupo
        // Con lo que se acaba de poner, los campos proponen otra vez.
        key={lectura.descansos.map(({ desde, hasta }) => desde + hasta).join()}
        calendario={lectura}
        hoy={hoy}
        trabajando={hacer.isPending}
        fallo={fallo}
        alPoner={(descanso) => hacerEsto({ hacer: 'descanso', ...descanso })}
        alQuitar={(desde) => hacerEsto({ hacer: 'quitarDescanso', desde })}
        alVolver={alGrupo}
      />
    );
  }

  if (vista.en === 'renombrar') {
    return (
      <PantallaNombreDelGrupo
        nombre={lectura.titulo}
        alTocar={alTocar}
        alGuardar={async (titulo) => {
          await hacer.mutateAsync({ hacer: 'renombrar', titulo });
          alGrupo();
        }}
        alVolver={alGrupo}
      />
    );
  }

  if (vista.en === 'miNombre') {
    return (
      <PantallaNombreDelGrupo
        de="mi"
        nombre={quienes.data?.find(({ soyYo }) => soyYo)?.nombre ?? ''}
        alTocar={alTocar}
        alGuardar={async (nombre) => {
          await hacer.mutateAsync({ hacer: 'ponermeNombre', nombre });
          alGrupo();
        }}
        alVolver={alGrupo}
      />
    );
  }

  if (vista.en === 'objetivo') {
    const { semana: cual, antes } = vista;
    const semana = semanaDelGrupo(lectura, cual, idioma);
    return (
      <PantallaPonerObjetivo
        key={cual}
        semana={semana}
        alTocar={alTocar}
        alGuardar={async (texto) => {
          await hacer.mutateAsync({ hacer: 'objetivo', semana: cual, texto });
          ir(antes);
          const dicho =
            texto !== null ? 'guardado' : semana.delPlan === null ? 'quitado' : 'devuelto';
          if (antes.en === 'grupo') decirArriba(t(`planes.grupo.objetivo.${dicho}`));
          else {
            sitioDeObjetivos.current = 0;
            setHecho(t(`planes.grupo.objetivo.${dicho}`));
          }
        }}
        alVolver={() => ir(antes)}
      />
    );
  }

  if (vista.en === 'objetivos') {
    return (
      <PantallaObjetivosDelGrupo
        lectura={lectura}
        hoy={hoy}
        ahora={semanaDeAhora}
        organizo={organizo}
        cumplidos={plan?.inscripcion.objetivos ?? []}
        hecho={hecho}
        fallo={fallo}
        hoja={deLaHoja()}
        sitio={sitioDeObjetivos}
        alAbrir={({ cual, objetivo }) => {
          setHecho(null);
          if (objetivo === null) ir({ en: 'objetivo', semana: cual, antes: { en: 'objetivos' } });
          else setHoja({ de: 'objetivo', semana: cual });
        }}
        alVolver={alGrupo}
      />
    );
  }

  if (vista.en === 'reunion') {
    return (
      <FormularioAbierto<FormularioReunion, never>
        tipo="user_reading_plans"
        clave={claveDelGrupo(escribirDestino({ que: 'reunion', id }))}
        esquema={esquemaFormularioReunion}
        titulo={t('planes.grupo.reunion.titulo', { context: entreNosotros ? 'juntos' : '' })}
        forma="clara"
        alVolver={alGrupo}
        alTocar={alTocar}
      >
        {({ aMedias }) => (
          <PantallaReunionDelGrupo
            calendario={lectura}
            nombre={lectura.alcance === 'group' ? frases.conQuien(lectura) : lectura.titulo}
            entreNosotros={entreNosotros}
            hoy={hoy}
            loQueSeBuscaba={(dia) => {
              const hasta = llegaronA(dondeVaElGrupo(lectura, dia));
              if (hasta === 0) return {};
              const suya = semanaDelGrupo(lectura, semanaDeLaLectura(lectura, hasta), idioma);
              return {
                objetivo: suya.objetivo?.texto ?? null,
                temas: temasDeLaSemana(lectura, dia, idioma),
              };
            }}
            proxima={proximaReunion(lectura.seReune, {
              dia: hoy,
              hora: horaDe(new Date().toISOString()),
            })}
            id={vista.id}
            aMedias={aMedias}
            alApuntar={async (reunion) => void (await apuntar.mutateAsync(reunion))}
            alAbrirEnLaAgenda={alAbrirEnLaAgenda}
            alVolver={alGrupo}
          />
        )}
      </FormularioAbierto>
    );
  }

  // ── La lectura, y una de las suyas ───────────────────────────────────

  const suya = plan?.delUsuario.find((dia) => dia.numero === numero);
  const leida = suya?.completadoEn ?? null;
  const alElegirAnimo = (animo: Animo | null): void => {
    if (plan === null || leida === null) return;
    setHecho(null);
    animar.mutate({
      lecturaId: id,
      inscripcionId: plan.inscripcion.id,
      numero,
      leida: diaDe(leida),
      animo,
    });
  };
  const deUna = {
    lo,
    esLaDeHoy: !cerrada && donde.clase === 'hoy' && numero === donde.numero,
    // Hoy no toca ninguna, y arriba se ve la siguiente: hay que decir de cuál se habla.
    cual:
      vista.en === 'grupo' && (cerrada || donde.clase !== 'hoy')
        ? frases.enFrase(lectura, numero)
        : undefined,
    // Se ve lo que el grupo ve de uno: sin compartirlo, no hay a quién dejarle un ánimo.
    animo:
      leida === null || !lectura.comparto || cerrada
        ? null
        : { elegido: animoConocido(suya?.animo), alElegir: alElegirAnimo },
    sePuedeEscribir,
    aunNo: !cerrada && !sePuedeEscribir,
    hecho: hechoConUno,
    alEscribir: escribir,
    alAbrirOpciones: (cual: Pensamiento) => {
      setHechoConUno(null);
      setHoja({ de: 'pensamiento', cual });
    },
  };
  const aqui = escribirDestino({ que: 'lectura', id });
  /** Se lee en el plan de cada cual: lo que se marca ahí es lo que cuenta. */
  const alLeer = (cual: number): void =>
    plan === null ? ir({ en: 'unirse' }) : alAbrirPlan(plan.inscripcion.id, cual, aqui);

  if (vista.en === 'una') {
    return (
      <PantallaUnaDelGrupo
        titulo={frases.lectura(lectura, vista.numero)}
        leer={
          planDelGrupo(lectura, idioma) === null
            ? t('planes.grupo.una.leer', { lectura: frases.lectura(lectura, vista.numero) })
            : t('planes.guiado.hoy.abrir', { dia: vista.numero })
        }
        dia={diaDeLaLectura(lectura, vista.numero)}
        hoy={hoy}
        fallo={fallo}
        trabajando={trabajando}
        hoja={deLaHoja()}
        deUna={deUna}
        alLeer={plan === null ? null : () => alLeer(vista.numero)}
        alVolver={alGrupo}
      />
    );
  }

  return (
    <PantallaLecturaEnGrupo
      lectura={lectura}
      hoy={hoy}
      donde={donde}
      mio={mio}
      aMiRitmo={plan?.inscripcion.propio?.grupo?.aMiRitmo ?? false}
      faltaElPlan={faltaElPlan}
      deAntes={deAntes}
      alReintentar={alReintentar}
      hecho={hecho}
      fallo={fallo ?? compartir.error}
      trabajando={trabajando}
      hoja={deLaHoja()}
      sitio={sitio}
      menu={[
        ...(plan === null
          ? []
          : [accion('planes', 'verPlan', () => alAbrirPlan(plan.inscripcion.id, undefined, aqui))]),
        ...(organizo && !cerrada
          ? [
              ...(lectura.objetivos === null
                ? []
                : [accion('bandera', 'objetivos', () => ir({ en: 'objetivos' }))]),
              accion('ocaso', 'descansos', () => ir({ en: 'descansos' })),
              accion('editar', 'renombrar', () => ir({ en: 'renombrar' })),
              accion('hecho', 'terminar', () => setHoja({ de: 'terminar' })),
            ]
          : []),
        ...paraAvisar,
        accion('salir', 'salir', () => setHoja({ de: 'salir' })),
        ...paraRetirar,
      ]}
      deUna={deUna}
      objetivo={
        cerrada
          ? null
          : {
              semana: semanaDelGrupo(lectura, semanaDeAhora, idioma),
              mio: miObjetivo(semanaDeAhora),
              hanCumplido: lo.datos?.hanCumplido ?? [],
              alVerTodos: () => {
                sitioDeObjetivos.current = 0;
                ir({ en: 'objetivos' });
              },
              alPoner:
                organizo && lectura.objetivos !== null
                  ? () => ir({ en: 'objetivo', semana: semanaDeAhora, antes: EL_GRUPO })
                  : undefined,
            }
      }
      alLeer={alLeer}
      alAbrirUna={(cual) => ir({ en: 'una', numero: cual })}
      alIrConElGrupo={(cual) => {
        if (plan === null) return;
        empezarDeNuevo();
        ritmo.mutate(
          { inscripcionId: plan.inscripcion.id, conElGrupo: cual },
          { onSuccess: () => setHecho(t('planes.grupo.miSitio.yaVas')) },
        );
      }}
      alSeguirAMiRitmo={() => {
        if (plan === null) return;
        empezarDeNuevo();
        ritmo.mutate({ inscripcionId: plan.inscripcion.id, conElGrupo: null });
      }}
      alPonerEnMarcha={() => ir({ en: 'unirse' })}
      alCompartir={(comparto) => hacerEsto({ hacer: 'compartir', comparto })}
      alVerQuienes={() => setHoja({ de: 'quienes' })}
      alPrepararReunion={() => ir({ en: 'reunion', id: generarUuid() })}
      alInvitar={
        lectura.alcance === 'invited' && lectura.codigo !== null
          ? () => setHoja({ de: 'invitar' })
          : null
      }
      alContar={
        lectura.alcance === 'invited' || cerrada
          ? null
          : () =>
              void compartir.intentar(
                () =>
                  compartirTexto(
                    t('planes.grupo.contar.mensaje', {
                      titulo: lectura.titulo,
                      nombre: lectura.grupo ?? lectura.iglesia ?? '',
                    }),
                  ),
                'errores.generico',
              )
      }
      recienPropuesta={recienPropuesta}
      alProponerOtra={() => alProponerOtra({ grupoId: lectura.grupoId, sinIglesia: entreNosotros })}
      alVolver={alVolver}
    />
  );
}
