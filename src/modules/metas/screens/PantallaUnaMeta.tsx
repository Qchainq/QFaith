// Una meta por dentro: cuánto lleva, los días en que se hizo y por qué se quiere.
//
// Lo que se apunta con la mano se apunta y se quita aquí, también de otro día. Lo demás se
// cuenta solo, y desde aquí se va a hacerlo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { ArcoDeDias } from '@modules/progreso/components/ArcoDeDias';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Calendario } from '@shared/components/Calendario';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { HojaInferior } from '@shared/components/HojaInferior';
import type { AccionDeMenu } from '@shared/components/MenuDeCabecera';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { moverDia } from '@shared/i18n/calendario';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import { Anillo } from '../components/Anillo';
import { ASPECTO_DE_META } from '../components/aspecto';
import { DiasDeLaMeta } from '../components/DiasDeLaMeta';
import { seApuntaAMano, unaPorDia, type ClaseDeMeta } from '../models/meta';
import { desdeQueDia, enOrden, marcaDelDia, type MetaContada } from '../use-cases/avance';
import { frasesDeMeta } from '../use-cases/frases';

/** Las que se hacen en otro módulo. */
export type ClaseDeOtroSitio = Exclude<ClaseDeMeta, 'propia'>;

export interface PropsPantallaUnaMeta {
  readonly contada: MetaContada;
  readonly hoy: string;
  /** Clave de i18n de lo último que se tocó, si no salió. */
  readonly fallo?: string | null;
  /** Cabe otra en marcha: sin sitio, no se puede retomar. */
  readonly cabeOtra: boolean;
  /** Ya hay un recuerdo suyo en el Memorial. */
  readonly conRecuerdo?: boolean;
  /** Se está guardando algo: no se toca dos veces. */
  readonly trabajando?: boolean;
  readonly alApuntar: (dia: string) => void;
  readonly alQuitar: (marcaId: string) => void;
  readonly alCambiar: () => void;
  readonly alPausar: () => void;
  readonly alRetomar: () => void;
  readonly alCumplir: () => void;
  readonly alRecordar: () => void;
  readonly alEliminar: () => Promise<void>;
  /** A donde se hace. */
  readonly alIr: (clase: ClaseDeOtroSitio, id: string | null) => void;
  readonly alVolver: () => void;
}

const LADO = 176;
const LADO_EN_PEQUENO = 132;
const PANTALLA_BAJA = 620;
/** Hasta cuándo se puede apuntar algo que se hizo y no se apuntó, en días. */
const UN_ANO = 365;
/** Las demás se piden: en una de cien veces no se vería lo de debajo. */
const APUNTADAS_A_LA_VISTA = 6;

const ultimosDias = (hoy: string, cuantos: number): readonly string[] =>
  Array.from({ length: cuantos }, (_, i) => moverDia(hoy, i - cuantos + 1));

export function PantallaUnaMeta({
  contada,
  hoy,
  fallo = null,
  cabeOtra,
  conRecuerdo = false,
  trabajando = false,
  alApuntar,
  alQuitar,
  alCambiar,
  alPausar,
  alRetomar,
  alCumplir,
  alRecordar,
  alEliminar,
  alIr,
  alVolver,
}: PropsPantallaUnaMeta) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { height, fontScale } = useWindowDimensions();
  const { meta, avance, estado, sinOrigen, sePuedeRetomar } = contada;
  const { clase } = meta;
  const { icono, tono } = ASPECTO_DE_META[clase];
  const frases = frasesDeMeta(t, i18n.language, contada);
  const lleva = frases.avance;
  const { error, enMarcha: eliminandola, intentar } = useIntento();
  const [preguntando, setPreguntando] = useState(false);

  const deHoy = marcaDelDia(contada, hoy);
  const aMano = seApuntaAMano(clase);
  const enCurso = estado === 'enMarcha';
  const cumplida = estado === 'cumplida';
  /** Pone un día que no estaba, o quita lo que hubiera. */
  const alternar = (dia: string): void => {
    if (trabajando) return;
    const marca = marcaDelDia(contada, dia);
    if (marca === null) alApuntar(dia);
    else alQuitar(marca.id);
  };

  const menu: readonly AccionDeMenu[] = [
    { icono: 'editar', etiqueta: t('metas.una.cambiar'), alPulsar: alCambiar },
    ...(enCurso
      ? [{ icono: 'pausar' as const, etiqueta: t('metas.una.dejar'), alPulsar: alPausar }]
      : sePuedeRetomar && cabeOtra
        ? [{ icono: 'reproducir' as const, etiqueta: t('metas.una.retomar'), alPulsar: alRetomar }]
        : []),
    ...(cumplida
      ? []
      : [{ icono: 'hecho' as const, etiqueta: t('metas.una.cumplir'), alPulsar: alCumplir }]),
    {
      icono: 'papelera',
      etiqueta: t('metas.una.eliminar'),
      destructivo: true,
      alPulsar: () => setPreguntando(true),
    },
  ];

  // Lo principal es apuntar, si se apunta con la mano; si no, ir a hacerlo.
  const hacerlo =
    clase === 'propia' || sinOrigen || cumplida ? null : (
      <Boton
        estilo={{ alignSelf: 'stretch' }}
        variante={aMano || !enCurso ? 'secundario' : 'primario'}
        icono={icono}
        etiqueta={t(`metas.una.hacerlo.${clase}`)}
        onPress={() => alIr(clase, meta.de?.id ?? null)}
      />
    );

  return (
    <PantallaBase
      titulo={frases.entera}
      {...(frases.cuando === null ? {} : { descripcion: frases.cuando })}
      alVolver={alVolver}
      fallo={fallo ?? error}
      menu={menu}
      pie={
        preguntando ? (
          <HojaInferior
            titulo={t('metas.una.eliminarPregunta')}
            alCerrar={() => {
              if (!eliminandola) setPreguntando(false);
            }}
          >
            <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
              {t('metas.una.eliminarDetalle')}
            </Texto>
            <Boton
              destructivo
              etiqueta={t('metas.una.eliminar')}
              cargando={eliminandola}
              onPress={() =>
                void intentar(alEliminar, 'errores.eliminar').then((bien) => {
                  // La hoja taparía el aviso.
                  if (!bien) setPreguntando(false);
                })
              }
            />
          </HojaInferior>
        ) : undefined
      }
    >
      <Desplazable separacion="ml">
        <Superficie relleno="lg" separacion="md" estilo={{ alignItems: 'center' }}>
          <Anillo
            lado={height < PANTALLA_BAJA ? LADO_EN_PEQUENO : LADO}
            hecho={avance.hecho}
            cuanto={avance.cuanto}
            llego={avance.llego || cumplida}
            tono={tono}
            icono={icono}
          />
          {lleva === null ? null : (
            <Texto
              // El título ya la dice en grande: con la letra ampliada, esto no lo repite.
              nivel={esLetraGrande(fontScale) ? 'subtitulo' : 'tituloSecundario'}
              serif
              accessibilityLiveRegion="polite"
              style={{ textAlign: 'center' }}
            >
              {lleva}
            </Texto>
          )}
          {!enCurso ? null : aMano ? (
            <Boton estilo={{ alignSelf: 'stretch' }} {...botonDeHoy()} deshabilitado={trabajando} />
          ) : (
            hacerlo
          )}
        </Superficie>

        {frases.aviso === null ? null : (
          <Aviso texto={frases.aviso}>
            <Boton
              variante="secundario"
              compacto
              etiqueta={t(`metas.una.elegirOtro.${clase}`)}
              onPress={alCambiar}
            />
          </Aviso>
        )}

        {estado === 'enPausa' ? (
          <View style={{ gap: espaciado.sm }}>
            <Texto tono="secundario" style={{ textAlign: 'center' }}>
              {t(cabeOtra ? 'metas.una.enPausa' : 'metas.errores.yaHayCinco')}
            </Texto>
            {cabeOtra ? (
              <Boton
                icono="reproducir"
                etiqueta={t('metas.una.retomar')}
                deshabilitado={trabajando}
                onPress={alRetomar}
              />
            ) : null}
          </View>
        ) : null}

        {cumplida ? (
          <View style={{ gap: espaciado.sm }}>
            <Texto tono="secundario" style={{ textAlign: 'center' }}>
              {t(conRecuerdo ? 'metas.una.yaEnElMemorial' : 'metas.una.alMemorial')}
            </Texto>
            <Boton
              icono="memorial"
              variante={conRecuerdo ? 'secundario' : 'primario'}
              etiqueta={t(conRecuerdo ? 'metas.una.verRecuerdo' : 'metas.una.guardarRecuerdo')}
              onPress={alRecordar}
            />
          </View>
        ) : null}

        <LosDias contada={contada} hoy={hoy} {...(enCurso && !trabajando ? { alternar } : {})} />

        {aMano && !unaPorDia(meta) ? (
          <LoApuntado
            contada={contada}
            hoy={hoy}
            sePuede={!trabajando && (enCurso || cumplida)}
            conOtroDia={enCurso}
            alApuntar={alApuntar}
            alQuitar={alQuitar}
          />
        ) : null}

        {meta.porque === '' ? null : (
          <Seccion titulo={t('metas.una.porque')}>
            <Superficie relleno="md">
              <Texto serif>{meta.porque}</Texto>
            </Superficie>
          </Seccion>
        )}

        {enCurso && !aMano ? null : hacerlo}
      </Desplazable>
    </PantallaBase>
  );

  function botonDeHoy() {
    if (unaPorDia(meta)) {
      return deHoy === null
        ? {
            icono: 'anadir' as const,
            etiqueta: t('metas.lista.hoySi'),
            onPress: () => alternar(hoy),
          }
        : {
            variante: 'secundario' as const,
            icono: 'hecho' as const,
            etiqueta: t('metas.una.hoyYaEsta'),
            accessibilityHint: t('metas.una.tocarLoQuita'),
            onPress: () => alternar(hoy),
          };
    }
    return {
      icono: 'anadir' as const,
      etiqueta: t(clase === 'personas' ? 'metas.una.otroEncuentro' : 'metas.una.unaMas'),
      onPress: () => alApuntar(hoy),
    };
  }
}

/** Los días en que hubo algo, dentro de lo que se cuenta. */
function LosDias({
  contada,
  hoy,
  alternar,
}: {
  readonly contada: MetaContada;
  readonly hoy: string;
  readonly alternar?: (dia: string) => void;
}) {
  const { t } = useTranslation();
  const { meta, avance, sinOrigen } = contada;
  const seTocan = unaPorDia(meta) && alternar !== undefined;
  // De un paso no se sabe el día, y de lo que ya no está tampoco.
  if (meta.clase === 'predicacion' || sinOrigen) return null;
  // En total, los días son los de lo apuntado, que va debajo.
  if (meta.clase === 'propia' && meta.ventana === 'total') return null;
  const ayuda = seTocan
    ? t('metas.una.tocaUnDia')
    : unaPorDia(meta)
      ? null
      : t(`metas.comoSeCuenta.${meta.clase}`);
  const enUnMes = meta.ventana === 'mes';
  return (
    <Seccion titulo={t(enUnMes ? 'metas.una.treintaDias' : 'metas.una.sieteDias')}>
      {!enUnMes ? (
        <DiasDeLaMeta dias={avance.dias} hoy={hoy} {...(seTocan ? { alTocar: alternar } : {})} />
      ) : seTocan ? (
        <Calendario
          elegidos={avance.dias}
          empezarEn={hoy}
          hoy={hoy}
          desde={desdeQueDia('mes', hoy)}
          hasta={hoy}
          alElegir={alternar}
        />
      ) : (
        <ArcoDeDias dias={ultimosDias(hoy, 30)} conAlgo={new Set(avance.dias)} />
      )}
      {ayuda === null ? null : (
        <Texto nivel="nota" tono="secundario">
          {ayuda}
        </Texto>
      )}
    </Seccion>
  );
}

/** Cada vez que se apuntó, con lo último primero, y cómo poner la de otro día. */
function LoApuntado({
  contada: { meta },
  hoy,
  sePuede,
  conOtroDia,
  alApuntar,
  alQuitar,
}: {
  readonly contada: MetaContada;
  readonly hoy: string;
  readonly sePuede: boolean;
  readonly conOtroDia: boolean;
  readonly alApuntar: (dia: string) => void;
  readonly alQuitar: (marcaId: string) => void;
}) {
  const { t } = useTranslation();
  const legible = useFechaLegible();
  const [todas, setTodas] = useState(false);
  const [eligiendoDia, setEligiendoDia] = useState(false);
  const desde = desdeQueDia(meta.ventana, hoy);
  const marcas = enOrden(meta.marcas)
    .filter(({ dia }) => dia >= desde)
    .reverse();
  const aLaVista = todas ? marcas : marcas.slice(0, APUNTADAS_A_LA_VISTA);
  const deOtroDia = !conOtroDia ? null : eligiendoDia ? (
    <Calendario
      elegidos={[]}
      empezarEn={hoy}
      hoy={hoy}
      desde={desde === '' ? moverDia(hoy, -UN_ANO) : desde}
      hasta={hoy}
      alElegir={(dia) => {
        setEligiendoDia(false);
        alApuntar(dia);
      }}
    />
  ) : (
    <Boton
      variante="texto"
      icono="calendario"
      etiqueta={t('metas.una.otroDia')}
      deshabilitado={!sePuede}
      onPress={() => setEligiendoDia(true)}
    />
  );
  // Sin nada apuntado no hay de qué ser el título.
  if (marcas.length === 0) return deOtroDia;
  return (
    <Seccion titulo={t('metas.una.apuntado')}>
      <GrupoFilas>
        {aLaVista.map(({ id, dia }) => {
          const cuando = dia === hoy ? t('metas.una.hoy') : legible(dia);
          return (
            <Fila
              key={id}
              titulo={cuando}
              {...(sePuede
                ? {
                    quitar: {
                      nombre: t('metas.una.quitar', { dia: cuando }),
                      alPulsar: () => alQuitar(id),
                    },
                  }
                : {})}
            />
          );
        })}
      </GrupoFilas>
      {aLaVista.length === marcas.length ? null : (
        <Boton
          variante="texto"
          etiqueta={t('metas.una.verApuntado')}
          onPress={() => setTodas(true)}
        />
      )}
      {deOtroDia}
    </Seccion>
  );
}
