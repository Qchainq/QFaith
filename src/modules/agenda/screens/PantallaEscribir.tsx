// Apuntar algo, o cambiar lo apuntado.
//
// Se escribe una frase, como se diría, y debajo se ve lo que se ha entendido. Casi siempre
// basta con guardar. Lo que no esté bien se toca y se cambia ahí mismo, y a partir de
// entonces la frase ya no lo mueve.
import { useState, type ReactNode } from 'react';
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
import { CampoHora } from '@shared/components/CampoHora';
import { CampoTexto } from '@shared/components/CampoTexto';
import { DiasDeLaSemana } from '@shared/components/DiasDeLaSemana';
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
import { diaDe, diaDeLaSemanaLegible } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import {
  antelacionLegible,
  ANTELACIONES,
  repeticionLegible,
  type Repeticion,
} from '@shared/services/contenido/agenda';

import { AQuienSeEncarga } from '../components/AQuienSeEncarga';
import { useDeQueHoraAQueHora } from '../components/aspecto';
import { ayudaDeAlcance, PreguntaDeAlcance } from '../components/PreguntaDeAlcance';
import {
  CLASES,
  LARGO_DE_LAS_NOTAS,
  LARGO_DEL_LUGAR,
  LARGO_DEL_TITULO,
  type BorradorApunte,
} from '../models/apunte';
import { minutosDe } from '../use-cases/entenderFrase';
import {
  avisoDe,
  borradorDe,
  cambiarAMano,
  conFrase,
  formaDe,
  FORMAS,
  horaMas,
  repeticionDe,
  type Forma,
  type FormularioApunte,
} from '../use-cases/formularioApunte';
import type { Alcance } from '../use-cases/gestionAgenda';

const ANOS_POR_DELANTE = 19;
const DURACIONES = [30, 60, 90, 120] as const;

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
  /**
   * Lo que hay guardado ahora, si al guardar nadie más va a mirar que haya cambiado con esto
   * abierto. Si no, `null`.
   */
  readonly leerLoDeAhora?: (alcance: Alcance) => Promise<FormularioApunte | null>;
  readonly alGuardar: (borrador: BorradorApunte, alcance: Alcance) => Promise<void>;
  readonly alCancelar: () => void;
}

type Fila =
  'titulo' | 'dia' | 'hora' | 'aviso' | 'repite' | 'personas' | 'encargadaA' | 'lugar' | 'notas';

export function PantallaEscribir({
  partida,
  esNuevo,
  esDeUnaSerie = false,
  aMedias,
  avisos,
  conocidos = [],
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
  const { clase, titulo, fecha, fechaFin, hora, horaFin, lugar, notas } = valores;
  const { personas, aviso, repeticion, encargadaA } = valores;
  const { error, enMarcha, intentar } = useIntento(valores);
  const ahora = new Date();
  // Lo que hace otra persona no suena aquí.
  const deOtro = clase === 'tarea' && encargadaA.trim() !== '';
  const pedido = deOtro ? undefined : avisoDe(valores, ahora);
  const situacion = pedido === undefined ? null : avisos.situacionDe(pedido);
  const [abierta, setAbierta] = useState<Fila | null>(null);
  const [preguntando, setPreguntando] = useState(false);
  // Lo recuperado de algo que ya no está vuelve sin su frase: solo queda el título.
  const [porFrase] = useState(esNuevo && !(valores.frase === '' && valores.titulo !== ''));

  const hoy = diaDe(ahora.toISOString());
  const cuando = { hoy, ahora: minutosDe(ahora) };
  const esCita = clase === 'cita';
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
      await alGuardar(borradorDe(await alDia(alcance)), alcance);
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

  const fila = (
    cual: Fila,
    icono: NombreIcono,
    valor: string | null,
    vacio: string,
    dentro: ReactNode,
  ) => (
    <FilaDesplegable
      key={cual}
      icono={icono}
      nombre={t(`agenda.escribir.${cual}`)}
      valor={valor ?? vacio}
      vacia={valor === null}
      abierta={abierta === cual}
      alAlternar={() => setAbierta(abierta === cual ? null : cual)}
    >
      {dentro}
    </FilaDesplegable>
  );
  const oNada = (escrito: string): string | null => (escrito.trim() === '' ? null : escrito);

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
            placeholder={t('agenda.escribir.ejemplo')}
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
          <CampoTexto
            etiqueta={t('agenda.escribir.titulo')}
            value={titulo}
            onChangeText={(escrito) => aMano({ titulo: escrito })}
            maxLength={LARGO_DEL_TITULO}
          />
        )}
        <Segmentos
          nombre={t('agenda.escribir.clase')}
          esAjuste
          opciones={CLASES.map((valor) => ({ valor, etiqueta: t(`agenda.clases.${valor}`) }))}
          valor={clase}
          alElegir={(elegida) => aMano({ clase: elegida })}
        />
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
          <GrupoFilas>
            {porFrase
              ? fila(
                  'titulo',
                  'subrayar',
                  oNada(titulo),
                  t('agenda.escribir.sinTitulo'),
                  <CampoTexto
                    etiqueta={t('agenda.escribir.titulo')}
                    value={titulo}
                    onChangeText={(escrito) => aMano({ titulo: escrito })}
                    maxLength={LARGO_DEL_TITULO}
                  />,
                )
              : null}
            {fila(
              'dia',
              'calendario',
              fecha === ''
                ? null
                : fechaFin === ''
                  ? diaDeLaSemanaLegible(fecha, idioma)
                  : t('agenda.escribir.delAl', {
                      desde: legible(fecha),
                      hasta: legible(fechaFin),
                    }),
              t('agenda.escribir.sinDia'),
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
              </>,
            )}
            {fecha === ''
              ? null
              : fila(
                  'hora',
                  'historial',
                  deQueHoraAQueHora({ hora: hora || null, horaFin: horaFin || null }),
                  t(esCita ? 'agenda.todoElDia' : 'agenda.sinHora'),
                  <LaHora valores={valores} alCambiar={aMano} />,
                )}
            {fecha === '' || deOtro
              ? null
              : fila(
                  'aviso',
                  'notificaciones',
                  aviso === null
                    ? null
                    : t('agenda.escribir.avisoDe', { cuando: antelacionLegible(t, aviso) }),
                  t('agenda.escribir.sinAviso'),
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
                  </>,
                )}
            {fecha === ''
              ? null
              : fila(
                  'repite',
                  'repetir',
                  repeticion === null ? null : repeticionLegible(t, idioma, repeticion, fecha),
                  t('agenda.escribir.noSeRepite'),
                  <CadaCuanto
                    repeticion={repeticion}
                    fecha={fecha}
                    alCambiar={(otra) => aMano({ repeticion: otra })}
                  />,
                )}
            {fila(
              'personas',
              'perfil',
              oNada(personas),
              t('agenda.escribir.sinPersonas'),
              <CampoDeNombres
                etiqueta={t('agenda.escribir.personas')}
                anadir={t('agenda.escribir.persona')}
                campo={t('agenda.escribir.nombreDePersona')}
                quitar={(nombre) => t('agenda.escribir.quitarPersona', { nombre })}
                conocidos={conocidos}
                valor={personas}
                alCambiar={(escrito) => aMano({ personas: escrito })}
              />,
            )}
            {esCita
              ? null
              : fila(
                  'encargadaA',
                  'persona',
                  oNada(encargadaA),
                  t('agenda.escribir.sinEncargar'),
                  <AQuienSeEncarga
                    valor={encargadaA}
                    conocidos={[...nombresDe(personas), ...conocidos]}
                    alCambiar={(nombre) => cambiar({ encargadaA: nombre })}
                    alQuitar={() => cambiar({ encargadaA: '' })}
                  />,
                )}
            {fila(
              'lugar',
              'lugar',
              oNada(lugar),
              t('agenda.escribir.sinLugar'),
              <CampoTexto
                etiqueta={t('agenda.escribir.lugar')}
                value={lugar}
                onChangeText={(escrito) => aMano({ lugar: escrito })}
                maxLength={LARGO_DEL_LUGAR}
              />,
            )}
            {fila(
              'notas',
              'notas',
              oNada(notas),
              t('agenda.escribir.sinNotas'),
              <CampoTexto
                etiqueta={t('agenda.escribir.notas')}
                value={notas}
                onChangeText={(escrito) => aMano({ notas: escrito })}
                maxLength={LARGO_DE_LAS_NOTAS}
                multiline
              />,
            )}
          </GrupoFilas>
        </Tramo>

        <NotaPrivada texto={t('agenda.escribir.privacidad')} />
        {esDeUnaSerie && cambiaLaSerie ? <Aviso texto={t(ayudaDeAlcance(yaPaso))} /> : null}
      </Desplazable>
    </PantallaBase>
  );
}

function LaHora({
  valores,
  alCambiar,
}: {
  readonly valores: FormularioApunte;
  readonly alCambiar: (cambio: Partial<Pick<FormularioApunte, 'hora' | 'horaFin'>>) => void;
}) {
  const { t } = useTranslation();
  const { clase, hora, horaFin, dura } = valores;
  const esCita = clase === 'cita';
  return (
    <>
      <CampoHora
        conAyuda
        etiqueta={t(esCita ? 'agenda.escribir.empieza' : 'agenda.escribir.aLas')}
        valor={hora}
        alCambiar={(escrita) => alCambiar({ hora: escrita })}
      />
      {hora === '' || !esCita ? null : (
        <>
          <Opciones
            titulo={t('agenda.escribir.dura')}
            opciones={DURACIONES.map((minutos) => ({
              valor: minutos as number,
              etiqueta: t(`agenda.escribir.duraciones.${minutos}`),
            }))}
            valor={horaFin === '' ? 0 : (dura ?? 0)}
            alElegir={(minutos) => alCambiar({ horaFin: horaMas(hora, minutos) })}
          />
          <CampoHora
            etiqueta={t('agenda.escribir.acaba')}
            valor={horaFin}
            alCambiar={(escrita) => alCambiar({ horaFin: escrita })}
          />
        </>
      )}
      {hora === '' ? null : (
        <Boton
          variante="texto"
          etiqueta={t(esCita ? 'agenda.todoElDia' : 'agenda.sinHora')}
          onPress={() => alCambiar({ hora: '' })}
        />
      )}
    </>
  );
}

/** La que no es ninguna de las que se ofrecen: «cada 3 meses», dicho en la frase. */
type FormaElegida = Forma | 'otra';

function CadaCuanto({
  repeticion,
  fecha,
  alCambiar,
}: {
  readonly repeticion: Repeticion | null;
  readonly fecha: string;
  readonly alCambiar: (repeticion: Repeticion | null) => void;
}) {
  const { t, i18n } = useTranslation();
  const forma: FormaElegida = formaDe(repeticion) ?? 'otra';
  const hasta = repeticion?.hasta ?? null;
  const deCadaSemana = repeticion?.cada === 'semana';

  const decir = (una: Repeticion | null): string =>
    una === null
      ? t('agenda.escribir.noSeRepite')
      : repeticionLegible(t, i18n.language, { ...una, hasta: null }, fecha);
  const formas: readonly FormaElegida[] = forma === 'otra' ? [...FORMAS, 'otra'] : FORMAS;

  return (
    <>
      <Opciones<FormaElegida>
        opciones={formas.map((una) => ({
          valor: una,
          // La elegida, como está: «Cada martes y jueves».
          etiqueta: decir(una === forma || una === 'otra' ? repeticion : repeticionDe(una, fecha)),
        }))}
        valor={forma}
        alElegir={(elegida) => {
          if (elegida === 'otra' || elegida === forma) return;
          const nueva = repeticionDe(elegida, fecha);
          alCambiar(nueva === null ? null : { ...nueva, hasta });
        }}
      />
      {repeticion !== null && deCadaSemana ? (
        <DiasDeLaSemana
          titulo={t('agenda.escribir.queDias')}
          elegidos={repeticion.dias}
          // Sin ninguno no se repetiría: el último que queda no se quita.
          alElegir={(dias) => {
            if (dias.length > 0) alCambiar({ ...repeticion, dias });
          }}
        />
      ) : null}
      {repeticion === null ? null : (
        <CampoFecha
          etiqueta={t('agenda.escribir.hastaCuando')}
          valor={hasta ?? ''}
          desde={fecha}
          cuando="porVenir"
          alCambiar={(dia) => alCambiar({ ...repeticion, hasta: dia === '' ? null : dia })}
        />
      )}
    </>
  );
}
