// Preparar la semana: seis preguntas, una propuesta y guardarla de una vez.
//
// Nada llega a la agenda antes del último botón, y todo lo de antes se puede dejar a medias: es
// un formulario con su borrador, uno por semana. Aquí está el recorrido; cada pregunta, la
// propuesta y el cierre son piezas de `components/semana/`.
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { useOlvidarLoAMedias, usePendientes } from '@modules/borradores/hooks/useBorradores';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { useLoSuyo } from '@modules/personas/hooks/useLoSuyo';
import { useSusAcompanamientos } from '@modules/personas/hooks/useSusAcompanamientos';
import { paraAcompanar } from '@modules/personas/use-cases/acompanar';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Tramos } from '@shared/components/Tramos';
import { useIntento } from '@shared/errores/fallos';
import { moverDia } from '@shared/i18n/calendario';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { esLetraGrande } from '@shared/theme/dimensiones';

import { Cierre } from '../../components/semana/Cierre';
import { ComienzoDeLaSemana } from '../../components/semana/ComienzoDeLaSemana';
import { useRangoDeLaSemana, useTitulosDeLaSemana } from '../../components/semana/comun';
import { HojaDeCambio } from '../../components/semana/HojaDeCambio';
import { PreguntaCompromisos } from '../../components/semana/PreguntaCompromisos';
import { PreguntaDios } from '../../components/semana/PreguntaDios';
import { PreguntaEnsenanza } from '../../components/semana/PreguntaEnsenanza';
import { PreguntaFamilia } from '../../components/semana/PreguntaFamilia';
import { PreguntaPendientes } from '../../components/semana/PreguntaPendientes';
import { PreguntaPersonas } from '../../components/semana/PreguntaPersonas';
import { Propuesta } from '../../components/semana/Propuesta';
import {
  useDeshacerTodo,
  useDonde,
  useGuardarHorario,
  useGuardarTodo,
  type Hecho,
} from '../../hooks/useOrganizar';
import { claveDeSemana } from '../../models/clave';
import {
  DIAS_DE_LA_SEMANA,
  diasDeLaSemana,
  lunesDe,
  semanaPorPreparar,
} from '../../models/organizacion';
import { TIPO_ORGANIZACION } from '../../repositories/repositorioOrganizacion';
import { conLoEscrito, seHaContestadoA } from '../../use-cases/organizar/contestarSemana';
import {
  esquemaFormularioSemana,
  PASOS_DE_LA_SEMANA,
  proponerSemana,
  seHaContestado,
  semanaEnBlanco,
  type FormularioSemana,
  type PasoDeLaSemana,
} from '../../use-cases/organizar/formularioSemana';
import type { Donde } from '../../use-cases/organizar/huecos';
import {
  compromisosDe,
  ensenanzasCerca,
  entenderEnsenanza,
  entenderParaLaSemana,
  loQueHuboAntes,
  porHacer,
  ratosPuestos,
} from '../../use-cases/organizar/paraLaSemana';
import {
  otrasHoras,
  type Ajuste,
  type DeDondeSale,
  type Plan,
} from '../../use-cases/organizar/planificar';
import { minutosEntre } from '../../use-cases/organizar/prepararPredicacion';
import { enHora } from '../../use-cases/organizar/ratos';
import type { PropsHerramienta } from './herramienta';

/** Las preguntas son todos los pasos menos la propuesta. */
const PREGUNTAS = PASOS_DE_LA_SEMANA.length - 1;

/** En cuál se contestó lo que se está cambiando. */
const SU_PREGUNTA: Readonly<Record<DeDondeSale, PasoDeLaSemana>> = {
  compromiso: 'compromisos',
  dios: 'dios',
  familia: 'familia',
  ensenanza: 'ensenanza',
  persona: 'personas',
  pendiente: 'pendientes',
};

interface Guardada {
  readonly hecho: Hecho;
  readonly plan: Plan;
  readonly valores: FormularioSemana;
}

export function PrepararSemana(props: PropsHerramienta) {
  const { pedida, organizado, cuando, alVolver, alVerAgenda } = props;
  const { t } = useTranslation();
  const { hoy } = cuando;
  const pendientes = usePendientes();
  const olvidar = useOlvidarLoAMedias();
  const deshacer = useDeshacerTodo();
  const [elegido, setElegido] = useState<string | null>(pedida);
  const [guardada, setGuardada] = useState<Guardada | null>(null);
  const [deVuelta, setDeVuelta] = useState<FormularioSemana | null>(null);
  const titulo = t('agenda.organizar.semana.titulo');

  // La que toca, o la que se dejó a medias. Se decide una vez: al empezar a contestar aparece un
  // borrador, y la semana no puede cambiar debajo de quien la prepara.
  if (elegido === null && !pendientes.isPending) {
    const porTocar = semanaPorPreparar(hoy);
    const empezadas = new Set(
      (pendientes.data ?? []).flatMap(({ tipo, clave }) =>
        tipo === TIPO_ORGANIZACION ? [clave] : [],
      ),
    );
    const esta = lunesDe(hoy);
    setElegido(
      [porTocar, esta, moverDia(esta, DIAS_DE_LA_SEMANA)].find((lunes) =>
        empezadas.has(claveDeSemana(lunes)),
      ) ?? porTocar,
    );
  }
  if (elegido === null) return <PantallaBase titulo={titulo} forma="clara" alVolver={alVolver} />;

  if (guardada !== null) {
    const { hecho, plan, valores } = guardada;
    return (
      <Cierre
        lunes={elegido}
        plan={plan}
        alCerrar={alVolver}
        alVerAgenda={() => alVerAgenda(elegido >= hoy ? elegido : hoy, 'semana')}
        alDeshacer={async () => {
          await deshacer.mutateAsync(hecho);
          // Otra vez: con la de antes, lo que se acaba de quitar volvería a ser lo mismo.
          setDeVuelta({ ...valores, vez: generarUuid() });
          setGuardada(null);
        }}
      />
    );
  }

  if (diasDeLaSemana(elegido, hoy).length === 0) {
    return (
      <PantallaBase titulo={titulo} forma="clara" alVolver={alVolver}>
        <EstadoVacio
          icono="calendario"
          titulo={t('agenda.organizar.semana.yaPaso.titulo')}
          mensaje={t('agenda.organizar.semana.yaPaso.texto')}
        >
          <Boton
            etiqueta={t('agenda.organizar.semana.yaPaso.otra')}
            onPress={() => {
              const vieja = claveDeSemana(elegido);
              void olvidar(TIPO_ORGANIZACION, (clave) => clave === vieja);
              setElegido(semanaPorPreparar(hoy));
            }}
          />
        </EstadoVacio>
      </PantallaBase>
    );
  }

  return (
    <FormularioAbierto<FormularioSemana, never>
      tipo={TIPO_ORGANIZACION}
      clave={claveDeSemana(elegido)}
      esquema={esquemaFormularioSemana}
      titulo={titulo}
      forma="clara"
      alVolver={alVolver}
    >
      {({ aMedias }) => (
        <Recorrido
          {...props}
          lunes={elegido}
          yaPreparada={(organizado.semanas.get(elegido)?.preparadaEl ?? null) !== null}
          aMedias={aMedias}
          deVuelta={deVuelta}
          alElegirSemana={(lunes) => {
            setDeVuelta(null);
            setElegido(lunes);
          }}
          alGuardar={setGuardada}
        />
      )}
    </FormularioAbierto>
  );
}

interface PropsRecorrido extends PropsHerramienta {
  readonly lunes: string;
  readonly yaPreparada: boolean;
  readonly aMedias: AMedias<FormularioSemana>;
  /** Lo que se contestó, si se acaba de deshacer. */
  readonly deVuelta: FormularioSemana | null;
  readonly alElegirSemana: (lunes: string) => void;
  readonly alGuardar: (guardada: Guardada) => void;
}

function Recorrido({
  agenda: { hay },
  organizado: { horario, conHorario },
  cuando,
  conocidos,
  lunes,
  yaPreparada,
  aMedias,
  deVuelta,
  alVolver,
  alIr,
  alAbrir,
  alElegirSemana,
  alGuardar,
}: PropsRecorrido) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const grande = esLetraGrande(useWindowDimensions().fontScale);
  const rango = useRangoDeLaSemana();
  const titulos = useTitulosDeLaSemana();
  const { hoy, ahora } = cuando;
  const dias = useMemo(() => diasDeLaSemana(lunes, hoy), [lunes, hoy]);
  const domingo = moverDia(lunes, DIAS_DE_LA_SEMANA - 1);
  const primero = dias[0] ?? hoy;

  const [partida] = useState(() => semanaEnBlanco(lunes, generarUuid(), horario));
  const [alEntrar] = useState(() => deVuelta ?? conSuDescanso(aMedias, horario.descanso));
  const formulario = useFormulario<FormularioSemana>({
    partida,
    esNuevo: true,
    // Pasar de pregunta sin contestar no es algo a medias.
    loQueCuenta: ({ paso: _paso, vez: _vez, ...loDemas }) => loDemas,
    aMedias,
    alEntrar,
  });
  const { valores, cambiar, aviso, sinGuardar, descartar, dejarComoEstaba } = formulario;
  const { paso, descanso, ajustes } = valores;
  const [entrada] = useState(paso);
  const { error, enMarcha, intentar } = useIntento(valores);

  const guardarHorario = useGuardarHorario();
  const guardarTodo = useGuardarTodo();
  const suyo = useLoSuyo();
  const { suyos: acompanamientos } = useSusAcompanamientos();

  // Un sermón se prepara para dentro de dos domingos, y ahí también se mira.
  const vivo = useDonde(hay, horario, cuando, {
    desde: lunes,
    hasta: moverDia(domingo, DIAS_DE_LA_SEMANA),
  });
  // Mientras se guarda, lo ya guardado va llegando a la agenda: se vería dos veces.
  const [quieto, setQuieto] = useState<{ readonly donde: Donde; readonly hay: typeof hay } | null>(
    null,
  );
  const { donde, hay: loQueHay } = quieto ?? { donde: vivo, hay };
  const plan = useMemo(
    () =>
      paso !== 'propuesta'
        ? null
        : proponerSemana(valores, {
            donde,
            apuntes: loQueHay.apuntes,
            predicaciones: loQueHay.predicaciones ?? [],
            horario,
            titulos,
          }),
    [paso, valores, donde, loQueHay, horario, titulos],
  );
  const [tocada, setTocada] = useState<string | null>(null);

  const entender = useCallback(
    (frase: string) => entenderParaLaSemana(frase, lunes, { idioma, hoy, ahora }),
    [lunes, idioma, hoy, ahora],
  );
  const entenderLaEnsenanza = (frase: string) =>
    entenderEnsenanza(frase, lunes, { idioma, hoy, ahora });
  const propuestas = useMemo(
    () =>
      paraAcompanar(
        suyo.personas,
        { reparto: suyo.reparto, acompanamientos },
        { hoy: primero, hora: primero === hoy ? enHora(ahora) : '00:00' },
        { hasta: domingo },
      ),
    [suyo.personas, suyo.reparto, acompanamientos, primero, hoy, ahora, domingo],
  );
  const hacer = useMemo(() => porHacer(hay, dias, hoy), [hay, dias, hoy]);
  const huboAntes = useMemo(
    () => loQueHuboAntes(hay, lunes, { hoy, ahora }),
    [hay, lunes, hoy, ahora],
  );
  const diaDeAntes = useMemo(
    () => new Map(loQueHay.apuntes.map(({ id, fecha }) => [id, fecha])),
    [loQueHay],
  );

  const cual = PASOS_DE_LA_SEMANA.indexOf(paso);
  const mover = (cuanto: 1 | -1): void => {
    const otro = PASOS_DE_LA_SEMANA[cual + cuanto];
    if (otro === undefined) return;
    const escrito = conLoEscrito(valores, {
      entender,
      entenderEnsenanza: entenderLaEnsenanza,
      propuestas: propuestas.map(({ persona }) => persona),
      nuevoId: generarUuid,
    });
    cambiar({ ...escrito, paso: otro });
  };
  const ajustar = (clave: string, ajuste: Ajuste): void => {
    cambiar({ ajustes: { ...ajustes, [clave]: { ...ajustes[clave], ...ajuste } } });
    if (ajuste.quitada === true) setTocada(null);
  };

  const guardar = () =>
    intentar(async () => {
      if (plan === null) return;
      setQuieto({ donde, hay: loQueHay });
      const hecho = await guardarTodo.mutateAsync({
        vez: valores.vez,
        porGuardar: plan.propuestas,
        lunes,
        hoy,
      });
      await descartar();
      alGuardar({ hecho, plan, valores });
    }, 'errores.guardar');

  const contestado = seHaContestado(valores);
  const enPropuesta = paso === 'propuesta';
  const enCual = t('agenda.organizar.semana.paso', { cual: cual + 1, de: PREGUNTAS });
  const comunes = { valores, cambiar, dias, hoy };
  const laTocada =
    tocada === null
      ? undefined
      : (plan?.propuestas.find(({ clave }) => clave === tocada) ??
        plan?.sinSitio.find(({ clave }) => clave === tocada));

  return (
    <PantallaBase
      titulo={
        enPropuesta
          ? t('agenda.organizar.semana.propuesta.titulo')
          : t(`agenda.organizar.semana.preguntas.${paso}`)
      }
      forma="clara"
      descripcion={enPropuesta ? rango(lunes) : `${rango(lunes)} · ${enCual}`}
      cabeceraSeVa={grande || enPropuesta}
      bajoElTitulo={
        enPropuesta ? undefined : (
          <Tramos etiqueta={enCual} total={PREGUNTAS} hechos={cual} actual={cual + 1} />
        )
      }
      seCierra={cual === 0}
      sinPestanas
      volverInactivo={enMarcha}
      alVolver={cual === 0 ? alVolver : () => mover(-1)}
      {...(cual === 0
        ? {}
        : {
            botones: [
              {
                icono: 'cerrar',
                etiqueta: t('agenda.organizar.semana.dejarlo'),
                alPulsar: alVolver,
                inactivo: enMarcha,
              },
            ],
          })}
      fallo={error}
      pie={
        <>
          {enPropuesta ? (
            <Boton
              etiqueta={t(`agenda.organizar.semana.propuesta.${contestado ? 'guardar' : 'asi'}`)}
              cargando={enMarcha}
              onPress={() => void guardar()}
            />
          ) : (
            <Boton
              etiqueta={t(
                `agenda.organizar.semana.${
                  cual === PREGUNTAS - 1
                    ? 'verMiSemana'
                    : cual === 0 || seHaContestadoA(valores)
                      ? 'siguiente'
                      : 'pasar'
                }`,
              )}
              variante={
                cual === 0 || cual === PREGUNTAS - 1 || seHaContestadoA(valores)
                  ? 'primario'
                  : 'secundario'
              }
              onPress={() => mover(1)}
            />
          )}
          {laTocada === undefined || plan === null ? null : (
            <HojaDeUna
              una={laTocada}
              plan={plan}
              donde={{ ...donde, horario: { ...donde.horario, descanso } }}
              dias={dias}
              ajuste={ajustes[laTocada.clave]}
              alCambiar={(ajuste) => ajustar(laTocada.clave, ajuste)}
              alIrASuPregunta={() => {
                setTocada(null);
                cambiar({ paso: SU_PREGUNTA[laTocada.de] });
              }}
              alCerrar={() => setTocada(null)}
            />
          )}
        </>
      }
    >
      {/* Con la clave: cada pregunta empieza por arriba. */}
      <Desplazable key={paso} separacion="lg">
        {aviso === 'recuperado' ? (
          sinGuardar && paso === entrada ? (
            <Aviso texto={t('agenda.organizar.semana.seguimos')}>
              <Boton
                variante="texto"
                compacto
                etiqueta={t('agenda.organizar.semana.deNuevo')}
                onPress={dejarComoEstaba}
              />
            </Aviso>
          ) : null
        ) : (
          <AvisoDeBorrador formulario={formulario} />
        )}
        {paso === 'compromisos' ? (
          <>
            <ComienzoDeLaSemana
              lunes={lunes}
              hoy={hoy}
              yaPreparada={yaPreparada}
              huboAntes={huboAntes}
              alElegirSemana={alElegirSemana}
            />
            <PreguntaCompromisos
              {...comunes}
              yaEstan={compromisosDe(donde.dias, dias)}
              entender={entender}
              alAbrir={alAbrir}
            />
          </>
        ) : paso === 'personas' ? (
          <PreguntaPersonas
            {...comunes}
            propuestas={propuestas}
            conocidos={conocidos}
            sinPersonas={suyo.sinCargar !== null}
          />
        ) : paso === 'ensenanza' ? (
          <PreguntaEnsenanza
            {...comunes}
            cercanas={ensenanzasCerca(hay, dias, horario.preparacion.minutos)}
            preparacion={horario.preparacion}
            entender={entenderLaEnsenanza}
          />
        ) : paso === 'dios' ? (
          <PreguntaDios
            {...comunes}
            ahora={ahora}
            yaPuesto={{
              oracion: ratosPuestos(donde.dias, dias, 'oracion'),
              estudio: ratosPuestos(donde.dias, dias, 'estudio'),
            }}
          />
        ) : paso === 'pendientes' ? (
          <PreguntaPendientes {...comunes} porHacer={hacer} entender={entender} />
        ) : paso === 'familia' ? (
          <PreguntaFamilia
            {...comunes}
            yaPuesto={ratosPuestos(donde.dias, dias, 'familia')}
            descansoDeSiempre={horario.descanso}
            alDejarSiempre={(siempre) =>
              void intentar(
                () => guardarHorario.mutateAsync({ descanso: siempre }),
                'errores.guardar',
              )
            }
          />
        ) : plan === null ? null : (
          <Propuesta
            plan={plan}
            valores={valores}
            contestado={contestado}
            dias={dias}
            hoy={hoy}
            horario={horario}
            conHorario={conHorario}
            diaDeAntes={diaDeAntes}
            alIrAMiHorario={() => alIr('horario')}
            alAbrir={alAbrir}
            alTocar={setTocada}
            alQuitar={(clave) => ajustar(clave, { quitada: true })}
            alVolverAPoner={() =>
              cambiar({
                ajustes: Object.fromEntries(
                  Object.entries(ajustes).map(([clave, { quitada: _quitada, ...suyos }]) => [
                    clave,
                    suyos,
                  ]),
                ),
              })
            }
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

/** Si se dejó a medias y luego se dijo en el horario qué día se descansa, es ese. */
function conSuDescanso(
  { contenido }: AMedias<FormularioSemana>,
  descanso: number | null,
): Partial<FormularioSemana> {
  if (contenido === null || contenido.partida.descanso !== contenido.valores.descanso) return {};
  return { descanso };
}

/** La hoja de lo que se ha tocado, con lo que hace falta calcular de ella. */
function HojaDeUna({
  una,
  plan,
  donde,
  dias,
  ajuste,
  ...props
}: {
  readonly una: Plan['propuestas'][number] | Plan['sinSitio'][number];
  readonly plan: Plan;
  readonly donde: Donde;
  readonly dias: readonly string[];
  readonly ajuste: Ajuste | undefined;
  readonly alCambiar: (ajuste: Ajuste) => void;
  readonly alIrASuPregunta: () => void;
  readonly alCerrar: () => void;
}) {
  const { clave, de, borrador, seMueve } = una;
  const puesta = 'dias' in una ? una : null;
  // Si no ha cabido, lo que se le haya dicho.
  const dia = puesta?.dias[0] ?? ajuste?.dia ?? null;
  const hora = puesta === null ? (ajuste?.hora ?? null) : puesta.borrador.hora;
  const minutos = 'dias' in una ? minutosEntre(hora ?? '', una.borrador.horaFin) : una.minutos;
  const conHora = borrador.clase === 'cita';
  return (
    <HojaDeCambio
      titulo={borrador.titulo}
      dias={dias}
      dia={dia}
      hora={hora}
      conHora={conHora}
      horas={
        dia === null || !conHora
          ? []
          : otrasHoras(donde, plan, { clave, de, borrador, minutos }, dia, hora)
      }
      seMueve={seMueve}
      noCabe={puesta === null && dia !== null}
      {...props}
    />
  );
}
