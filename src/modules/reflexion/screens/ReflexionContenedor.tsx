// Contenedor de las reflexiones. Vale como pantalla suelta y como un paso del camino de hoy.
//
// Lo escrito se queda a medias con su clave aunque se salga por donde se salga, y se guarda con
// un identificador decidido de antemano: volver, reintentar o que la aplicación se cierre en
// mal momento no deja dos entradas en el diario.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { usePasaje } from '@modules/biblia/hooks/usePasaje';
import { FormularioAbierto, type Abierto } from '@modules/borradores/components/FormularioAbierto';
import { useBuscarEntrada, useGuardarEntrada } from '@modules/diario/hooks/useDiario';
import { fechaDeHoy, type EntradaDiario } from '@modules/diario/models/entradaDiario';
import { TIPO_ENTIDAD } from '@modules/diario/repositories/repositorioDiario';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida } from '@shared/errores/fallos';
import { diaYMesCorto } from '@shared/i18n/fechas';
import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';

import type { PasoDelRecorrido } from '../components/HojaDeReflexion';
import { useComoSeAbre } from '../hooks/useReflexiones';
import { claveDeReflexion, type QueReflexion } from '../models/clave';
import {
  cuerpoDe,
  esquemaDePasaje,
  esquemaDeSemana,
  principioDeLaSemana,
  TIPO_EN_EL_DIARIO,
  type FormularioDePasaje,
  type FormularioDeSemana,
} from '../models/reflexion';
import { PantallaReflexionDeLaSemana } from './PantallaReflexionDeLaSemana';
import { PantallaReflexionDePasaje } from './PantallaReflexionDePasaje';
import { PantallaReflexionEscrita } from './PantallaReflexionEscrita';

export interface PropsReflexionContenedor {
  readonly que: QueReflexion;
  /** Por cuál se va, si es un paso de un recorrido. */
  readonly paso?: PasoDelRecorrido | undefined;
  /** Con poco tiempo: de un pasaje, solo «¿Cómo lo aplico hoy?». Las otras se pueden pedir. */
  readonly soloUna?: boolean | undefined;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly hoy?: string | undefined;
  /** De la semana: lo hecho esos días, para acordarse. */
  readonly resumen?: ReactNode | undefined;
  /** Se ha acabado: con la entrada del diario, o sin ninguna si no se escribió nada. */
  readonly alTerminar: (entradaId: string | null) => void;
  /** Sin decirlo, a la pantalla de antes. */
  readonly alVolver?: (() => void) | undefined;
  readonly alAbrirEntrada?: ((id: string) => void) | undefined;
}

export function ReflexionContenedor({ hoy = fechaDeHoy(), ...props }: PropsReflexionContenedor) {
  // El día en que se abrió: a medianoche no cambia debajo de quien está escribiendo.
  const [dia] = useState(hoy);
  // Con la clave: lo que se decide dentro es de una sola.
  return <DeUna key={claveDeReflexion(props.que)} {...props} hoy={dia} />;
}

type PropsDeUna = Omit<PropsReflexionContenedor, 'hoy'> & { readonly hoy: string };

function DeUna(props: PropsDeUna) {
  const { que, hoy, alVolver } = props;
  const { t } = useTranslation();
  // Se fija al empezar: guardar vuelve a mirar el diario, y no puede cambiar la pantalla por
  // debajo de quien escribe.
  const [id, setId] = useState<string | null>(null);
  const abierta = useComoSeAbre(que, hoy, id === null);
  if (id === null && abierta.data?.para === 'escribir') setId(abierta.data.id);

  const titulo = t(`reflexion.${que.de}.pantalla`);
  const salida = alVolver === undefined ? {} : { alVolver };
  if (id === null) {
    const sinCargar = cargaFallida(abierta);
    if (sinCargar !== null) {
      return <PantallaConError titulo={titulo} carga={sinCargar} {...salida} />;
    }
    if (que.de === 'pasaje' && abierta.data?.para === 'leer') {
      return <YaEscrita {...props} pasaje={que.pasaje} entrada={abierta.data.entrada} />;
    }
    // Son milésimas: un indicador de carga solo parpadearía.
    return <PantallaBase titulo={titulo} forma="formulario" {...salida} />;
  }
  return que.de === 'pasaje' ? (
    <DePasaje {...props} pasaje={que.pasaje} id={id} titulo={titulo} />
  ) : (
    <DeLaSemana {...props} id={id} titulo={titulo} />
  );
}

function YaEscrita({
  pasaje,
  entrada,
  paso,
  alTerminar,
  alVolver,
  alAbrirEntrada,
}: PropsDeUna & { readonly pasaje: Referencia; readonly entrada: EntradaDiario }) {
  const { t } = useTranslation();
  return (
    <PantallaReflexionEscrita
      entrada={entrada}
      cita={referenciaLegible(t, pasaje)}
      pasaje={usePasaje(pasaje)}
      paso={paso}
      alTerminar={alTerminar}
      alVolver={alVolver}
      alAbrirEntrada={alAbrirEntrada}
    />
  );
}

/** Lo que las dos necesitan para escribirse. */
type PropsDeEscribir = PropsDeUna & { readonly id: string; readonly titulo: string };

function DePasaje({
  que,
  pasaje,
  id,
  titulo,
  hoy,
  paso,
  soloUna = false,
  alTerminar,
  alVolver,
}: PropsDeEscribir & { readonly pasaje: Referencia }) {
  const { t } = useTranslation();
  const leido = usePasaje(pasaje);
  const guardar = useGuardarEntrada();
  const clave = claveDeReflexion(que);
  const cita = referenciaLegible(t, pasaje);
  return (
    <FormularioAbierto<FormularioDePasaje, EntradaDiario>
      tipo={TIPO_ENTIDAD}
      clave={clave}
      esquema={esquemaDePasaje}
      idDe={() => id}
      titulo={titulo}
      {...(alVolver === undefined ? {} : { alVolver })}
    >
      {({ aMedias, marca, yaGuardado }) => (
        <PantallaReflexionDePasaje
          id={id}
          clave={clave}
          cita={cita}
          pasaje={leido}
          soloUna={soloUna}
          paso={paso}
          aMedias={aMedias}
          alTerminar={alTerminar}
          alVolver={alVolver}
          alGuardar={async (valores) => {
            const guardada = await guardar.mutateAsync({
              id,
              titulo: t('reflexion.pasaje.titulo', { cita }),
              cuerpo: cuerpoDe(valores, (una) => t(`reflexion.pasaje.preguntas.${una}`)),
              etiquetas: [],
              tipo: TIPO_EN_EL_DIARIO.pasaje,
              fecha: hoy,
              reflexion: que,
              marca,
            });
            await yaGuardado();
            return guardada.id;
          }}
        />
      )}
    </FormularioAbierto>
  );
}

function DeLaSemana({
  que,
  id,
  titulo,
  hoy,
  paso,
  resumen,
  alTerminar,
  alVolver,
}: PropsDeEscribir) {
  const { t, i18n } = useTranslation();
  const guardar = useGuardarEntrada();
  const buscar = useBuscarEntrada();
  const clave = claveDeReflexion(que);

  const escribir = ({
    registro: entrada,
    aMedias,
    marca,
    yaGuardado,
  }: Abierto<FormularioDeSemana, EntradaDiario>) => {
    // La que se corrige es de la semana que acababa cuando se escribió.
    const fecha = entrada?.fecha ?? hoy;
    const deCuando = {
      desde: diaYMesCorto(principioDeLaSemana(fecha), i18n.language),
      hasta: diaYMesCorto(fecha, i18n.language),
    };
    return (
      <PantallaReflexionDeLaSemana
        id={id}
        clave={clave}
        entrada={entrada}
        fechas={t('reflexion.semana.fechas', deCuando)}
        resumen={resumen}
        paso={paso}
        aMedias={aMedias}
        alTerminar={alTerminar}
        alVolver={alVolver}
        alGuardar={async ({ texto }) => {
          const guardada = await guardar.mutateAsync({
            // Lo que se le haya puesto en el diario se queda como está.
            titulo: entrada?.titulo ?? t('reflexion.semana.titulo', deCuando),
            etiquetas: entrada?.etiquetas ?? [],
            tipo: entrada?.tipo ?? TIPO_EN_EL_DIARIO.semana,
            esFavorita: entrada?.esFavorita ?? false,
            id,
            cuerpo: texto,
            fecha,
            reflexion: que,
            marca,
          });
          await yaGuardado();
          return guardada.id;
        }}
      />
    );
  };

  return (
    <FormularioAbierto<FormularioDeSemana, EntradaDiario>
      tipo={TIPO_ENTIDAD}
      clave={clave}
      esquema={esquemaDeSemana}
      idDe={() => id}
      buscar={() => buscar(id)}
      titulo={titulo}
      {...(alVolver === undefined ? {} : { alVolver })}
    >
      {escribir}
    </FormularioAbierto>
  );
}
