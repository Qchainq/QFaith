// Apuntar algo, o cambiar lo apuntado.
//
// Se escribe una frase, como se diría, y debajo se ve lo que se ha entendido. Casi siempre
// basta con guardar. Lo que no esté bien se toca y se cambia ahí mismo, y a partir de
// entonces la frase ya no lo mueve.
//
// Quien apunta un café ve lo de un café. Lo demás está detrás de «Más», o sale cuando viene a
// cuento: el tiempo para llegar, al decir a qué lugar.
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Keyboard } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { SituacionDelAviso } from '@modules/notificaciones/components/SituacionDelAviso';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Calendario } from '@shared/components/Calendario';
import { CampoDeNombres, nombresDe } from '@shared/components/CampoDeNombres';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Segmentos } from '@shared/components/Segmentos';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { ErrorApp } from '@shared/errores/erroresApp';
import { useIntento } from '@shared/errores/fallos';
import { EL_PRIMER_DIA, mesDe } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import { diaDe, diaDeLaSemanaLegible } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import {
  antelacionLegible,
  ANTELACIONES,
  MAXIMO_DE_ESPERAS,
  repeticionLegible,
} from '@shared/services/contenido/agenda';

import { AQuienSeEncarga } from '../components/AQuienSeEncarga';
import { useDeQueHoraAQueHora } from '../components/aspecto';
import { AvisoDeChoque } from '../components/escribir/AvisoDeChoque';
import { BuscarHueco, type LoQueYaHay } from '../components/escribir/BuscarHueco';
import { CadaCuanto } from '../components/escribir/CadaCuanto';
import { LaHora } from '../components/escribir/LaHora';
import { DeQueEs, ElTraslado, LaPrioridad } from '../components/escribir/LoDeOrganizar';
import { CadaCuantoElRato, ParaQueEsElRato } from '../components/escribir/ParaQueEsElRato';
import { QueVaAntes } from '../components/escribir/QueVaAntes';
import { useSalida } from '../components/escribir/useSalida';
import { ICONO_DE_AMBITO, useDuracionLegible } from '../components/organizar/aspecto';
import { CampoDeMinutos } from '../components/organizar/CampoDeMinutos';
import { ayudaDeAlcance, PreguntaDeAlcance } from '../components/PreguntaDeAlcance';
import {
  LARGO_DE_LAS_NOTAS,
  LARGO_DEL_LUGAR,
  LARGO_DEL_TITULO,
  type BorradorApunte,
} from '../models/apunte';
import { ambitoDe } from '../models/renglon';
import { minutosDe } from '../use-cases/entenderFrase';
import {
  avisoDe,
  borradorDe,
  cambiarAMano,
  conFrase,
  conLoSobrentendido,
  elegirQue,
  QUE_SE_APUNTA,
  queEs,
  type FormularioApunte,
} from '../use-cases/formularioApunte';
import type { Alcance } from '../use-cases/gestionAgenda';
import { trasladoConocido } from '../use-cases/llegar';
import { enEseHueco } from '../use-cases/loQueEstorba';
import { aCualesPuedeEsperar } from '../use-cases/organizar/esperas';
import type { Hueco } from '../use-cases/organizar/huecos';

const ANOS_POR_DELANTE = 19;
const LO_QUE_LLEVA = [15, 30, 60, 120] as const;

export interface PropsPantallaEscribir {
  readonly partida: FormularioApunte;
  readonly esNuevo: boolean;
  /** Es una de las veces de algo que se repite: hay que saber a cuántas afecta. */
  readonly esDeUnaSerie?: boolean;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioApunte>;
  /** Para decir antes de guardar si el aviso va a sonar. */
  readonly avisos: AvisosDelFormulario;
  /** Los nombres que se proponen al escribir con quién. */
  readonly conocidos?: readonly string[];
  /** Lo que ya está apuntado: con qué se junta, qué va antes, cuánto se tardó otra vez. */
  readonly yaHay?: LoQueYaHay | undefined;
  /**
   * Lo que hay guardado ahora, si al guardar nadie más va a mirar que haya cambiado con esto
   * abierto. Si no, `null`.
   */
  readonly leerLoDeAhora?: (alcance: Alcance) => Promise<FormularioApunte | null>;
  readonly alGuardar: (borrador: BorradorApunte, alcance: Alcance) => Promise<void>;
  readonly alCancelar: () => void;
}

type CualFila =
  | 'titulo'
  | 'dia'
  | 'hora'
  | 'prioridad'
  | 'lleva'
  | 'traslado'
  | 'aviso'
  | 'repite'
  | 'personas'
  | 'encargadaA'
  | 'lugar'
  | 'notas'
  | 'esperaA'
  | 'ambito';

interface UnaFila {
  readonly cual: CualFila;
  readonly icono: NombreIcono;
  /** Cómo está. `null` si no tiene nada puesto. */
  readonly valor: string | null;
  readonly vacio: string;
  readonly detalle?: string | undefined;
  /** Sin nada puesto, se deja detrás de «Más». */
  readonly detras?: boolean;
  readonly dentro: ReactNode;
}

const NINGUNO: readonly never[] = [];

export function PantallaEscribir({
  partida,
  esNuevo,
  esDeUnaSerie = false,
  aMedias,
  avisos,
  conocidos = NINGUNO,
  yaHay,
  leerLoDeAhora,
  alGuardar,
  alCancelar,
}: PropsPantallaEscribir) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const legible = useFechaLegible();
  const deQueHoraAQueHora = useDeQueHoraAQueHora();
  const formulario = useFormulario<FormularioApunte>({
    partida,
    esNuevo,
    aMedias,
    // De dónde salió cada cosa no es algo escrito.
    loQueCuenta: ({ partida: _, aMano: __, dura: ___, ...escrito }) => escrito,
  });
  const { valores, cambiar, sinGuardar, descartar, ponerAlDia } = formulario;
  const duracion = useDuracionLegible();
  const salida = useSalida();
  const apuntes = yaHay?.hay.apuntes ?? NINGUNO;
  const loDeOtraVez = useMemo(
    () => trasladoConocido(valores.lugar, apuntes),
    [valores.lugar, apuntes],
  );
  const ahora = new Date();
  const hoy = diaDe(ahora.toISOString());
  const cuando = { hoy, ahora: minutosDe(ahora) };
  const entero = (escrito: FormularioApunte): FormularioApunte =>
    conLoSobrentendido(
      escrito,
      {
        nombreDelBloque: escrito.bloque === null ? '' : t(`agenda.bloques.${escrito.bloque}`),
        traslado: loDeOtraVez,
        enSilencio: (uno) => avisos.situacionDe(avisoDe(uno, ahora)) === 'silencio',
      },
      cuando,
    );
  // Lo que se ve y lo que se guarda. Lo escrito, tal cual, sigue en `valores`.
  const visto = entero(valores);
  const { clase, titulo, fecha, fechaFin, hora, horaFin, lugar, notas } = visto;
  const { personas, aviso, repeticion, encargadaA } = visto;
  const { ambito, prioridad, bloque, traslado, lleva, esperaA } = visto;
  const { error, enMarcha, intentar } = useIntento(valores);
  // Lo que hace otra persona no suena aquí.
  const deOtro = clase === 'tarea' && encargadaA.trim() !== '';
  const pedido = deOtro ? undefined : avisoDe(visto, ahora);
  const situacion = pedido === undefined ? null : avisos.situacionDe(pedido);
  const [abierta, setAbierta] = useState<CualFila | null>(null);
  const [conTodo, setConTodo] = useState(false);
  const [preguntando, setPreguntando] = useState(false);
  // Lo recuperado de algo que ya no está vuelve sin su frase: solo queda el título.
  const [porFrase] = useState(esNuevo && !(valores.frase === '' && valores.titulo !== ''));

  const esCita = clase === 'cita';
  const que = queEs(visto);
  const aMano = (cambio: Parameters<typeof cambiarAMano>[1]): void =>
    cambiar(cambiarAMano(valores, cambio, cuando));
  const escribirFrase = (frase: string): void =>
    cambiar(conFrase(valores, frase, { idioma, ...cuando }));

  const alDia = async (alcance: Alcance): Promise<FormularioApunte> => {
    const actual = (await leerLoDeAhora?.(alcance)) ?? null;
    if (actual === null) return valores;
    // Cada cuánto se repite no es cosa de un solo día: que cambiara allí no choca con moverlo.
    const { repeticion: laDeAntes } = formulario.partida;
    const { valores: juntos, choca } = ponerAlDia(
      alcance === 'soloEste' ? { ...actual, repeticion: laDeAntes } : actual,
    );
    if (!choca) return juntos;
    // Junto al botón: el aviso de arriba puede no verse. Si se vuelve a guardar, ya se sabe.
    throw new ErrorApp({
      codigo: 'APUNTE_CAMBIADO',
      categoria: 'sincronizacion',
      claveMensaje: 'borradores.cambiado',
      puedeReintentarse: true,
    });
  };
  const guardar = (alcance: Alcance) =>
    intentar(async () => {
      await alGuardar(borradorDe(entero(await alDia(alcance))), alcance);
      await descartar();
    }, 'errores.guardar').then((bien) => {
      // La pregunta taparía el aviso.
      if (!bien) setPreguntando(false);
    });
  // Cambiar cada cuánto se repite no puede ser cosa de un solo día. Pasar la del martes al
  // miércoles sí, aunque con el día cambie lo que dice.
  const cambiaLaSerie =
    JSON.stringify(repeticion) !==
    JSON.stringify(cambiarAMano(formulario.partida, { fecha }, cuando).repeticion);

  // De una serie, el día desde el que se cambia, y no al que se lleva.
  const yaPaso = esDeUnaSerie && partida.fecha !== '' && partida.fecha < hoy;

  const oNada = (escrito: string): string | null => (escrito.trim() === '' ? null : escrito);
  const ponerHueco = (hueco: Hueco): void => {
    cambiar(enEseHueco(visto, hueco, cuando));
    setAbierta(null);
  };
  // De un retiro no se busca hueco, y de lo que hace otro, tampoco.
  const buscarHueco =
    yaHay === undefined || fechaFin !== '' || deOtro ? null : (
      <BuscarHueco escrito={visto} yaHay={yaHay} cuando={cuando} alElegir={ponerHueco} />
    );

  const seSobrentiende = ambitoDe({ de: clase, ...(bloque === null ? {} : { bloque }) });
  const vanAntes = apuntes.filter(({ id }) => esperaA.includes(id));
  const podrianIrAntes =
    esCita || esperaA.length >= MAXIMO_DE_ESPERAS
      ? NINGUNO
      : aCualesPuedeEsperar(yaHay?.id, apuntes).filter(({ id }) => !esperaA.includes(id));
  const predicacion =
    valores.preparaA === ''
      ? undefined
      : yaHay?.hay.predicaciones?.find(({ id }) => id === valores.preparaA);

  const campoDelTitulo = (
    <CampoTexto
      etiqueta={t('agenda.escribir.titulo')}
      value={valores.titulo}
      onChangeText={(escrito) => aMano({ titulo: escrito })}
      maxLength={LARGO_DEL_TITULO}
      // Un rato se llama como lo que es mientras no se escriba otra cosa.
      {...(bloque === null ? {} : { placeholder: t(`agenda.bloques.${bloque}`) })}
    />
  );
  const cuandoEs: readonly (UnaFila | null)[] = [
    porFrase
      ? {
          cual: 'titulo',
          icono: 'subrayar',
          valor: oNada(titulo),
          vacio: t('agenda.escribir.sinTitulo'),
          dentro: campoDelTitulo,
        }
      : null,
    {
      cual: 'dia',
      icono: 'calendario',
      valor:
        fecha === ''
          ? null
          : fechaFin === ''
            ? diaDeLaSemanaLegible(fecha, idioma)
            : t('agenda.escribir.delAl', { desde: legible(fecha), hasta: legible(fechaFin) }),
      vacio: t('agenda.escribir.sinDia'),
      dentro: (
        <>
          <Calendario
            tarjeta="sin"
            elegidos={fecha === '' ? [] : [fecha]}
            empezarEn={fecha === '' ? hoy : fecha}
            hoy={hoy}
            desde={EL_PRIMER_DIA}
            hasta={`${mesDe(hoy).ano + ANOS_POR_DELANTE}-12-31`}
            alElegir={(dia) => {
              aMano({ fecha: dia });
              setAbierta(null);
              // El calendario desaparece: sin esto no se sabría si ha valido.
              AccessibilityInfo.announceForAccessibility(legible(dia));
            }}
          />
          {hora === '' ? buscarHueco : null}
          {esCita ? (
            <CampoFecha
              etiqueta={t('agenda.escribir.acabaEl')}
              valor={fechaFin}
              desde={fecha}
              cuando="porVenir"
              alCambiar={(dia) => aMano({ fechaFin: dia === fecha ? '' : dia })}
            />
          ) : fecha === '' ? null : (
            <Boton
              variante="texto"
              etiqueta={t('agenda.escribir.quitarDia')}
              onPress={() => aMano({ fecha: '' })}
            />
          )}
        </>
      ),
    },
    fecha === ''
      ? null
      : {
          cual: 'hora',
          icono: 'historial',
          valor: deQueHoraAQueHora({ hora: hora || null, horaFin: horaFin || null }),
          vacio: t(esCita ? 'agenda.todoElDia' : 'agenda.sinHora'),
          dentro: <LaHora valores={valores} alCambiar={aMano} buscar={buscarHueco} />,
        },
  ];
  const loDemas: readonly (UnaFila | null)[] = [
    esCita
      ? null
      : {
          cual: 'prioridad',
          icono: 'bandera',
          valor:
            prioridad === null || prioridad === 'normal'
              ? null
              : t(`agenda.prioridades.${prioridad}`),
          vacio: t('agenda.escribir.sinPrioridad'),
          dentro: (
            <LaPrioridad prioridad={prioridad} alElegir={(cual) => aMano({ prioridad: cual })} />
          ),
        },
    esCita
      ? null
      : {
          cual: 'lleva',
          icono: 'duracion',
          valor:
            lleva === null ? null : t('agenda.escribir.llevaTanto', { cuanto: duracion(lleva) }),
          vacio: t('agenda.escribir.sinLleva'),
          dentro: (
            <CampoDeMinutos
              titulo={t('agenda.escribir.lleva')}
              medidas={LO_QUE_LLEVA}
              sinDecir={t('agenda.escribir.noDecirlo')}
              valor={lleva}
              alElegir={(minutos) => aMano({ lleva: minutos })}
            />
          ),
        },
    fecha === '' || deOtro
      ? null
      : {
          cual: 'aviso',
          icono: 'notificaciones',
          valor:
            aviso === null
              ? null
              : t('agenda.escribir.avisoDe', { cuando: antelacionLegible(t, aviso) }),
          vacio: t('agenda.escribir.sinAviso'),
          dentro: (
            <>
              <Opciones
                opciones={[...new Set([...ANTELACIONES, aviso])].map((minutos) => ({
                  valor: minutos,
                  etiqueta:
                    minutos === null
                      ? t('agenda.escribir.sinAviso')
                      : antelacionLegible(t, minutos),
                }))}
                valor={aviso}
                alElegir={(minutos) => aMano({ aviso: minutos })}
              />
              {aviso !== null && hora === '' ? (
                <Texto nivel="nota" tono="secundario">
                  {t('agenda.escribir.avisoSinHora')}
                </Texto>
              ) : null}
            </>
          ),
        },
    fecha === ''
      ? null
      : {
          cual: 'repite',
          icono: 'repetir',
          valor: repeticion === null ? null : repeticionLegible(t, idioma, repeticion, fecha),
          vacio: t('agenda.escribir.noSeRepite'),
          // De un rato nuevo se pregunta aparte, justo encima.
          detras: que === 'bloque' && esNuevo,
          dentro: (
            <CadaCuanto
              repeticion={repeticion}
              fecha={fecha}
              alCambiar={(otra) => aMano({ repeticion: otra })}
            />
          ),
        },
    {
      cual: 'personas',
      icono: 'perfil',
      valor: oNada(personas),
      vacio: t('agenda.escribir.sinPersonas'),
      detras: que !== 'cita',
      dentro: (
        <CampoDeNombres
          etiqueta={t('agenda.escribir.personas')}
          anadir={t('agenda.escribir.persona')}
          campo={t('agenda.escribir.nombreDePersona')}
          quitar={(nombre) => t('agenda.escribir.quitarPersona', { nombre })}
          conocidos={conocidos}
          valor={personas}
          alCambiar={(escrito) => aMano({ personas: escrito })}
        />
      ),
    },
    esCita
      ? null
      : {
          cual: 'encargadaA',
          icono: 'persona',
          valor: oNada(encargadaA),
          vacio: t('agenda.escribir.sinEncargar'),
          dentro: (
            <AQuienSeEncarga
              valor={encargadaA}
              conocidos={[...nombresDe(personas), ...conocidos]}
              alCambiar={(nombre) => cambiar({ encargadaA: nombre })}
              alQuitar={() => cambiar({ encargadaA: '' })}
            />
          ),
        },
    {
      cual: 'lugar',
      icono: 'lugar',
      valor: oNada(lugar),
      vacio: t('agenda.escribir.sinLugar'),
      detras: que !== 'cita',
      dentro: (
        <CampoTexto
          etiqueta={t('agenda.escribir.lugar')}
          value={lugar}
          onChangeText={(escrito) => aMano({ lugar: escrito })}
          maxLength={LARGO_DEL_LUGAR}
        />
      ),
    },
    !esCita || hora === ''
      ? null
      : {
          cual: 'traslado',
          icono: 'accion',
          valor:
            traslado === null
              ? null
              : t('agenda.escribir.trasladoDe', { cuanto: duracion(traslado) }),
          vacio: t('agenda.escribir.sinTraslado'),
          detalle: salida(hora, traslado) ?? undefined,
          // A donde no se dice no se sabe si hay que ir.
          detras: lugar.trim() === '',
          dentro: (
            <ElTraslado
              traslado={traslado}
              deOtraVez={loDeOtraVez}
              alElegir={(minutos) => aMano({ traslado: minutos })}
            />
          ),
        },
    {
      cual: 'notas',
      icono: 'notas',
      valor: oNada(notas),
      vacio: t('agenda.escribir.sinNotas'),
      detras: que === 'bloque',
      dentro: (
        <CampoTexto
          etiqueta={t('agenda.escribir.notas')}
          value={notas}
          onChangeText={(escrito) => aMano({ notas: escrito })}
          maxLength={LARGO_DE_LAS_NOTAS}
          multiline
        />
      ),
    },
    // Sin ninguna que elegir, ni se nombra: llevaría a una lista vacía.
    esCita || (vanAntes.length === 0 && podrianIrAntes.length === 0)
      ? null
      : {
          cual: 'esperaA',
          icono: 'tarea',
          valor:
            vanAntes.length === 0
              ? null
              : t('agenda.escribir.antes', {
                  titulos: enumerar(
                    vanAntes.map((una) => una.titulo),
                    idioma,
                  ),
                }),
          vacio: t('agenda.escribir.sinEspera'),
          detras: true,
          dentro: (
            <QueVaAntes
              elegidas={vanAntes}
              posibles={podrianIrAntes}
              alPoner={(id) => aMano({ esperaA: [...esperaA, id] })}
              alQuitar={(id) => aMano({ esperaA: esperaA.filter((otra) => otra !== id) })}
            />
          ),
        },
    {
      cual: 'ambito',
      icono: ambito === null ? 'etiqueta' : ICONO_DE_AMBITO[ambito],
      valor: ambito === null ? null : t(`agenda.ambitos.${ambito}`),
      vacio:
        seSobrentiende === null
          ? t('agenda.escribir.sinAmbito')
          : t(`agenda.ambitos.${seSobrentiende}`),
      detras: true,
      dentro: (
        <DeQueEs
          ambito={ambito}
          seSobrentiende={seSobrentiende}
          alElegir={(cual) => aMano({ ambito: cual })}
        />
      ),
    },
  ];
  const hayQue = (una: UnaFila | null): una is UnaFila => una !== null;
  // La que se está cambiando no se va, aunque se quede sin nada.
  const seVe = ({ cual, valor, detras = false }: UnaFila): boolean =>
    conTodo || !detras || valor !== null || abierta === cual;
  const alaVista = loDemas.filter(hayQue).filter(seVe);
  const guardadas = loDemas.filter(hayQue).filter((una) => !seVe(una));

  const pintar = ({ cual, icono, valor, vacio, detalle, dentro }: UnaFila) => (
    <FilaDesplegable
      key={cual}
      icono={icono}
      nombre={t(`agenda.escribir.${cual}`)}
      valor={valor ?? vacio}
      detalle={detalle}
      vacia={valor === null}
      abierta={abierta === cual}
      alAlternar={() => setAbierta(abierta === cual ? null : cual)}
    >
      {dentro}
    </FilaDesplegable>
  );

  return (
    <PantallaBase
      titulo={t(esNuevo ? 'agenda.escribir.nuevo' : 'agenda.escribir.editar')}
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      // Siempre a la vista, también con el teclado abierto: casi siempre basta con la frase.
      forma="formulario"
      guardar={{
        etiqueta: t(enMarcha ? 'comun.guardando' : 'comun.guardar'),
        cargando: enMarcha,
        alPulsar: () => {
          Keyboard.dismiss();
          if (esDeUnaSerie && !cambiaLaSerie) setPreguntando(true);
          else void guardar('siguientes');
        },
      }}
      pie={
        preguntando ? (
          <PreguntaDeAlcance
            titulo={t('agenda.alcance.titulo')}
            yaPaso={yaPaso}
            trabajando={enMarcha}
            alCerrar={() => setPreguntando(false)}
            alElegir={(alcance) => void guardar(alcance)}
          />
        ) : undefined
      }
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        {porFrase ? (
          <CampoTexto
            etiqueta={t('agenda.escribir.frase')}
            placeholder={t(
              que === 'cita' ? 'agenda.escribir.ejemplo' : `agenda.escribir.ejemplos.${que}`,
            )}
            value={valores.frase}
            onChangeText={escribirFrase}
            maxLength={LARGO_DEL_TITULO}
            autoFocus={valores.frase === ''}
            // Dos líneas para leerla entera. «Intro» no la parte: cierra el teclado.
            multiline
            lineas={2}
            submitBehavior="blurAndSubmit"
            returnKeyType="done"
          />
        ) : (
          campoDelTitulo
        )}
        <Segmentos
          nombre={t('agenda.escribir.clase')}
          esAjuste
          opciones={QUE_SE_APUNTA.map((valor) => ({
            valor,
            etiqueta: t(`agenda.escribir.que.${valor}`),
          }))}
          valor={que}
          alElegir={(elegida) => {
            cambiar(elegirQue(valores, elegida, { idioma, ...cuando }));
            setAbierta(null);
          }}
        />
        {bloque === null || !esCita ? null : (
          <ParaQueEsElRato
            bloque={bloque}
            predicacion={predicacion?.titulo ?? null}
            esDePreparar={valores.preparaA !== ''}
            alElegir={(cual) => aMano({ bloque: cual })}
          />
        )}
        {porFrase && valores.frase.trim() !== '' ? (
          <Texto nivel="nota" tono="secundario">
            {t('agenda.escribir.entendido')}
          </Texto>
        ) : null}
        {/* Aquí y no dentro de su fila: cerrada, nadie sabría que no va a sonar. */}
        {situacion === null && avisos.error === null ? null : (
          <Superficie relleno="md">
            <SituacionDelAviso situacion={situacion} avisos={avisos} />
          </Superficie>
        )}

        <Tramo>
          <GrupoFilas>{cuandoEs.filter(hayQue).map(pintar)}</GrupoFilas>
        </Tramo>
        {/* Al lado de la hora, que es lo que se cambiaría. */}
        {yaHay === undefined || deOtro ? null : (
          <AvisoDeChoque
            escrito={visto}
            yaHay={yaHay}
            cuando={cuando}
            esDeUnaSerie={esDeUnaSerie}
            alElegir={ponerHueco}
          />
        )}
        {que === 'bloque' && esNuevo ? (
          <CadaCuantoElRato
            repeticion={repeticion}
            fecha={fecha}
            alCambiar={(otra) => aMano({ repeticion: otra })}
          />
        ) : null}
        <Tramo>
          <GrupoFilas>
            {alaVista.map(pintar)}
            {guardadas.length === 0 ? null : (
              <FilaDesplegable
                icono="mas"
                nombre={t('agenda.escribir.mas')}
                valor={t('agenda.escribir.mas')}
                detalle={guardadas.map(({ cual }) => t(`agenda.escribir.${cual}`)).join(' · ')}
                abierta={false}
                alAlternar={() => setConTodo(true)}
              >
                {null}
              </FilaDesplegable>
            )}
          </GrupoFilas>
        </Tramo>

        <NotaPrivada texto={t('agenda.escribir.privacidad')} />
        {esDeUnaSerie && cambiaLaSerie ? <Aviso texto={t(ayudaDeAlcance(yaPaso))} /> : null}
      </Desplazable>
    </PantallaBase>
  );
}
