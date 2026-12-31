// «Preparar mañana»: cómo viene el día, lo que quedó del anterior y lo que más importa.
//
// Son dos minutos por la noche. Tres pasos cortos, y el de en medio solo si quedó algo: cada uno
// pide una sola cosa. Quien llega por la mañana prepara el día que empieza, y puede cambiar de uno
// a otro. Al acabar no se vuelve a la agenda sino a una pantalla en calma: ya está, se puede
// soltar.
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScrollView } from 'react-native';

import { leerClaveDePaso } from '@modules/predicaciones/models/clave';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Segmentos } from '@shared/components/Segmentos';
import { Tramos } from '@shared/components/Tramos';
import { useIntento } from '@shared/errores/fallos';
import { moverDia } from '@shared/i18n/calendario';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';

import { useTituloDelDia } from '../../components/aspecto';
import { Aparece } from '../../components/manana/Aparece';
import { Despedida } from '../../components/manana/Despedida';
import { ElDiaDeUnVistazo } from '../../components/manana/ElDiaDeUnVistazo';
import { LasQueMasImportan } from '../../components/manana/LasQueMasImportan';
import { LoQueQuedo } from '../../components/manana/LoQueQuedo';
import { Renglones } from '../../components/RenglonDeAgenda';
import { useChoqueLegible } from '../../components/ver/LoQueSeJunta';
import { useDecididas, useTraerAcciones } from '../../hooks/useDecidir';
import { useMarcar } from '../../hooks/useMarcar';
import { useCambiarDia, useDonde, useGuardarTodo } from '../../hooks/useOrganizar';
import { seRepite } from '../../models/apunte';
import { MAXIMO_DE_IMPORTANTES } from '../../models/organizacion';
import { claveDe, type Renglon } from '../../models/renglon';
import type { Hueco } from '../../use-cases/organizar/huecos';
import {
  comoViene,
  diaPorGuardar,
  loQueQuedo,
  nuevaDe,
  paraElegir,
  pideRato,
  queDiaSePrepara,
  ratosPara,
  tituloDe,
  type Elegida,
} from '../../use-cases/organizar/prepararDia';
import { reunirTareas } from '../../use-cases/reunirDias';
import { loQueMasImporta, verElDia } from '../../use-cases/ver/elDia';
import type { PropsHerramienta } from './herramienta';

type Paso = 'dia' | 'quedo' | 'importa';

export function PrepararManana(props: PropsHerramienta) {
  const { agenda, organizado, cuando, alVolver, alVerAgenda } = props;
  const [dia, setDia] = useState(() => queDiaSePrepara(cuando));
  /** Lo elegido, una vez guardado. */
  const [listo, setListo] = useState<readonly string[] | null>(null);
  const [desde, setDesde] = useState<Paso>('dia');
  const donde = useDonde(agenda.hay, organizado.horario, cuando, { desde: dia, hasta: dia });

  if (listo !== null) {
    return (
      <Despedida
        esHoy={dia === cuando.hoy}
        importantes={listo}
        primero={comoViene(donde, dia).primero}
        alCambiar={() => {
          setDesde('importa');
          setListo(null);
        }}
        alVerlo={() => alVerAgenda(dia, 'dia')}
        alCerrar={alVolver}
      />
    );
  }
  return (
    <Pasos
      // Otro día es empezar de nuevo: lo que quedó y lo que se elige son otros.
      key={dia}
      {...props}
      dia={dia}
      donde={donde}
      desde={desde}
      alCambiarDeDia={setDia}
      alAcabar={setListo}
    />
  );
}

function Pasos({
  agenda: { hay },
  organizado,
  cuando,
  dia,
  donde,
  desde,
  alCambiarDeDia,
  alAcabar,
  alVolver,
  alAbrir,
}: PropsHerramienta & {
  readonly dia: string;
  readonly donde: ReturnType<typeof useDonde>;
  readonly desde: Paso;
  readonly alCambiarDeDia: (dia: string) => void;
  readonly alAcabar: (importantes: readonly string[]) => void;
}) {
  const { t, i18n } = useTranslation();
  const { hoy } = cuando;
  const esHoy = dia === hoy;
  const cual = esHoy ? 'hoy' : 'manana';
  const tituloDelDia = useTituloDelDia(hoy);
  const tareas = useMemo(() => reunirTareas(hay, hoy), [hay, hoy]);
  const viene = useMemo(() => comoViene(donde, dia), [donde, dia]);
  const preparado = organizado.dias.get(dia);

  // Como estaba al empezar: lo que se decide sigue a la vista, para poder deshacerlo.
  const [quedo] = useState(() => loQueQuedo(tareas, dia, hoy));
  const decididas = useDecididas(hay, hoy);
  const pasos: readonly Paso[] =
    quedo.length === 0 ? ['dia', 'importa'] : ['dia', 'quedo', 'importa'];
  const [paso, setPaso] = useState<Paso>(desde);
  const [haciaAtras, setHaciaAtras] = useState(false);
  const enCual = pasos.indexOf(paso);

  const [elegidas, setElegidas] = useState<readonly Elegida[]>(() =>
    loQueMasImporta(donde.dias, dia, preparado?.importantes ?? []).map((renglon) => ({
      clave: claveDe(renglon),
      renglon,
    })),
  );
  const [rato, setRato] = useState<Hueco | null>(null);
  const [vez] = useState(generarUuid);
  const guardar = useGuardarTodo();
  const traerAcciones = useTraerAcciones(hay.acciones);
  const cambiarDia = useCambiarDia();
  const { error, enMarcha, intentar } = useIntento();

  const entre = useMemo(
    () =>
      paraElegir(
        viene.renglones,
        tareas,
        dia,
        cuando,
        new Set(hay.apuntes.filter(seRepite).map(({ id }) => id)),
      ),
    [viene, tareas, dia, cuando, hay.apuntes],
  );
  const [primera] = elegidas;
  const ratos = useMemo(() => {
    if (primera === undefined || !pideRato(primera)) return [];
    const lleva = 'renglon' in primera ? primera.renglon.lleva : primera.nueva.lleva;
    return ratosPara(donde, dia, lleva);
  }, [primera, donde, dia]);

  const cuerpo = useRef<ScrollView>(null);
  const quieto = useMovimientoReducido();
  const cambiarElegidas = (otras: readonly Elegida[]): void => {
    // Al elegir la primera se sube a verla en su sitio, con el rato que se le puede apartar.
    if (elegidas.length === 0) cuerpo.current?.scrollTo({ y: 0, animated: !quieto });
    // El rato era para la que iba primera.
    if (otras[0]?.clave !== primera?.clave) setRato(null);
    setElegidas(otras);
  };
  const ir = (a: number): void => {
    const otro = pasos[a];
    if (otro === undefined) return;
    setHaciaAtras(a < enCual);
    setPaso(otro);
  };
  const alGuardar = async (): Promise<void> => {
    const { porGuardar, acciones, importantes } = diaPorGuardar(
      elegidas,
      dia,
      hay.apuntes,
      rato,
      ({ id }) => leerClaveDePaso(id)?.predicacionId ?? null,
    );
    const bien = await intentar(async () => {
      const nuevos =
        porGuardar.length === 0 ? [] : (await guardar.mutateAsync({ vez, porGuardar, hoy })).nuevos;
      await traerAcciones(acciones, dia);
      await cambiarDia.mutateAsync({
        dia,
        cambio: { importantes: [...importantes(nuevos)], preparado: true },
      });
    }, 'errores.guardar');
    if (bien) alAcabar(elegidas.map(tituloDe));
  };

  const esElUltimo = enCual === pasos.length - 1;
  const cuantos = t('agenda.organizar.manana.paso', { paso: enCual + 1, total: pasos.length });
  return (
    <PantallaBase
      titulo={t(`agenda.organizar.manana.pasos.${paso}.${cual}`)}
      forma="clara"
      descripcion={
        paso === 'dia' ? tituloDelDia(dia) : t(`agenda.organizar.manana.pasos.${paso}.detalle`)
      }
      cabeceraSeVa
      seCierra={enCual === 0}
      sinPestanas
      bajoElTitulo={
        <Tramos etiqueta={cuantos} total={pasos.length} hechos={enCual} actual={enCual + 1} />
      }
      alVolver={enCual === 0 ? alVolver : () => ir(enCual - 1)}
      fallo={error ?? decididas.error}
      pie={
        <Boton
          etiqueta={t(
            esElUltimo
              ? `agenda.organizar.manana.guardar.${cual}`
              : 'agenda.organizar.manana.seguir',
          )}
          cargando={enMarcha}
          deshabilitado={decididas.enMarcha}
          onPress={() => {
            if (esElUltimo) void alGuardar();
            else ir(enCual + 1);
          }}
        />
      }
    >
      <Desplazable key={paso} ref={cuerpo} separacion="lg">
        <Aparece clave={paso} haciaAtras={haciaAtras}>
          {paso === 'dia' ? (
            <>
              <Segmentos
                nombre={t('agenda.organizar.manana.cual')}
                opciones={[
                  { valor: hoy, etiqueta: t('agenda.cuando.hoy') },
                  { valor: moverDia(hoy, 1), etiqueta: t('agenda.cuando.manana') },
                ]}
                valor={dia}
                alElegir={alCambiarDeDia}
              />
              <ComoViene {...{ viene, donde, dia, alAbrir }} aSabiendas={preparado?.aSabiendas} />
            </>
          ) : paso === 'quedo' ? (
            <LoQueQuedo renglones={quedo} decididas={decididas} dia={dia} hoy={hoy} />
          ) : (
            <LasQueMasImportan
              elegidas={elegidas}
              entre={entre}
              hoy={hoy}
              esHoy={esHoy}
              ratos={ratos}
              rato={rato}
              alElegir={(renglon) => {
                if (elegidas.length < MAXIMO_DE_IMPORTANTES)
                  cambiarElegidas([...elegidas, { clave: claveDe(renglon), renglon }]);
              }}
              alQuitar={(clave) => cambiarElegidas(elegidas.filter((una) => una.clave !== clave))}
              alEscribir={(frase) =>
                cambiarElegidas([
                  ...elegidas,
                  {
                    clave: `nueva:${generarUuid()}`,
                    nueva: nuevaDe(frase, dia, { ...cuando, idioma: i18n.language }),
                  },
                ])
              }
              alApartar={setRato}
            />
          )}
        </Aparece>
      </Desplazable>
    </PantallaBase>
  );
}

/** El día de un vistazo, lo que se junta y todo lo que hay. */
function ComoViene({
  viene,
  donde,
  dia,
  aSabiendas,
  alAbrir,
}: {
  readonly viene: ReturnType<typeof comoViene>;
  readonly donde: ReturnType<typeof useDonde>;
  readonly dia: string;
  readonly aSabiendas: readonly string[] | undefined;
  readonly alAbrir: (renglon: Renglon) => void;
}) {
  const { t } = useTranslation();
  const choqueLegible = useChoqueLegible();
  const { marcar, fallo } = useMarcar();
  const { hoy } = donde.cuando;
  const { choques, salidas } = useMemo(
    () => verElDia(dia, donde, aSabiendas),
    [dia, donde, aSabiendas],
  );
  return (
    <>
      <ElDiaDeUnVistazo viene={viene} dia={dia} donde={donde} />
      {fallo === null ? null : <Aviso clase="error" texto={t(fallo)} />}
      {choques.length === 0 ? null : (
        <Aviso
          tinte="dorado"
          icono="duracion"
          texto={[
            ...choques.map((choque) => choqueLegible(choque)),
            t('agenda.ver.choque.queHacer'),
          ].join('\n')}
        />
      )}
      {viene.renglones.length === 0 ? null : (
        <Seccion titulo={t(`agenda.organizar.manana.loQueHay.${dia === hoy ? 'hoy' : 'manana'}`)}>
          <Renglones
            renglones={viene.renglones}
            salidas={salidas}
            alAbrir={alAbrir}
            alMarcar={marcar}
          />
        </Seccion>
      )}
    </>
  );
}
