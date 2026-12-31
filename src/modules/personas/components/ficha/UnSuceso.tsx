// Algo que pasó, en la historia de alguien: cuándo, qué fue y lo que se escribió de ello.
//
// Los pasos del camino van con más peso, que es por donde se busca al releer. Lo que cuenta la
// propia persona va en su bocadillo y con su nombre: no se confunde con lo que uno apuntó de ella.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { VistaDeAcompanar } from '@modules/acompanamiento/models/vistas';
import { useTituloDeEncuentro } from '@modules/agenda/components/aspecto';
import { claveDeEncuentro } from '@modules/agenda/models/clave';
import { Emblema } from '@shared/components/Emblema';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { enumerar } from '@shared/i18n/enumerar';
import { diaYMesCorto } from '@shared/i18n/fechas';
import { repeticionLegible } from '@shared/services/contenido/agenda';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTinte } from '@shared/theme/tokens';

import type { AcuerdoDeEntonces, LoQuePaso, Suceso } from '../../use-cases/historia';
import { principio } from '../principio';

const ASPECTO: Readonly<
  Record<LoQuePaso['que'], { readonly icono: NombreIcono; readonly tinte: NombreTinte }>
> = {
  inicio: { icono: 'amanecer', tinte: 'dorado' },
  etapa: { icono: 'accion', tinte: 'arcilla' },
  temas: { icono: 'etiqueta', tinte: 'neutro' },
  temasHablados: { icono: 'hecho', tinte: 'neutro' },
  acordado: { icono: 'metas', tinte: 'arcilla' },
  logrado: { icono: 'bandera', tinte: 'dorado' },
  encuentro: { icono: 'reunion', tinte: 'azul' },
  cita: { icono: 'calendario', tinte: 'azul' },
  avance: { icono: 'diario', tinte: 'oliva' },
  loCuenta: { icono: 'persona', tinte: 'arcilla' },
  oracion: { icono: 'oracion', tinte: 'arcilla' },
  nota: { icono: 'privacidad', tinte: 'neutro' },
  cierre: { icono: 'ocaso', tinte: 'dorado' },
};

interface Dicho {
  /** Qué fue, al lado de la fecha. Un paso del camino se dice a sí mismo. */
  readonly fue: string | null;
  readonly titulo: string;
  readonly detalle?: string | undefined;
  /** Uno de los pasos del camino. */
  readonly hito?: true;
  /** Lo dice ella. */
  readonly deElla?: true;
  readonly acuerdos?: readonly AcuerdoDeEntonces[];
  /** Cómo se lee en voz alta, si lo escrito es largo. */
  readonly seLlama?: string;
  readonly alPulsar?: () => void;
}

export interface LoQueSeAbre {
  readonly alAbrir: (vista: VistaDeAcompanar) => void;
  readonly alAbrirDeLaAgenda: (clave: string) => void;
  readonly alAbrirOracion: (id: string) => void;
}

function useDecirlo(
  nombre: string,
  { alAbrir, alAbrirDeLaAgenda, alAbrirOracion }: LoQueSeAbre,
): (suceso: LoQuePaso) => Dicho {
  const { t, i18n } = useTranslation();
  const tituloDe = useTituloDeEncuentro();
  const idioma = i18n.language;
  /** De un camino que ya terminó no se cambia nada: se lee entero. */
  const enSuCamino =
    (de: { readonly procesoId: string; readonly enMarcha: boolean }, vista: VistaDeAcompanar) =>
    (): void =>
      alAbrir(de.enMarcha ? vista : { que: 'terminado', id: de.procesoId });

  return (paso) => {
    switch (paso.que) {
      case 'inicio':
        return {
          fue: paso.etapa === null ? null : t(`acompanamiento.etapas.${paso.etapa}.nombre`),
          titulo: t(paso.otraVez ? 'personas.historia.otraVez' : 'personas.historia.inicio'),
          detalle: principio(paso.puntoDePartida),
          hito: true,
          alPulsar: enSuCamino(paso, { que: 'empezar' }),
        };
      case 'etapa':
        return {
          fue: t('personas.historia.nuevaEtapa'),
          titulo: t(`acompanamiento.etapas.${paso.etapa}.nombre`),
          hito: true,
          alPulsar: enSuCamino(paso, { que: 'etapa' }),
        };
      case 'temas':
      case 'temasHablados':
        return {
          fue: t(`personas.historia.${paso.que}`),
          titulo: enumerar(paso.temas, idioma),
          alPulsar: enSuCamino(paso, { que: 'temas' }),
        };
      case 'acordado':
        return {
          fue: paso.deElla
            ? t('personas.historia.acordadoSuyo', { nombre })
            : t('personas.historia.acordado'),
          titulo: paso.texto,
          alPulsar: enSuCamino(paso, { que: 'objetivo', id: paso.objetivoId }),
        };
      case 'logrado':
        return {
          fue: t('personas.historia.logrado'),
          titulo: paso.texto,
          hito: true,
          alPulsar: enSuCamino(paso, { que: 'objetivo', id: paso.objetivoId }),
        };
      case 'encuentro': {
        const { lo, tratados, acuerdos } = paso;
        const escrito = principio(lo.notas);
        return {
          fue: t('personas.historia.hablaron'),
          // Una charla sin título no necesita que se diga con quién: es su historia.
          titulo: lo.titulo === '' && lo.personas.length < 2 ? '' : tituloDe(lo),
          detalle:
            escrito === '' && tratados.length > 0
              ? principio(t('personas.historia.tratados', { puntos: enumerar(tratados, idioma) }))
              : escrito,
          acuerdos,
          seLlama: tituloDe(lo),
          alPulsar: () => alAbrirDeLaAgenda(claveDeEncuentro(lo.ids[0])),
        };
      }
      case 'cita': {
        const { apunte } = paso.ocasion;
        return {
          fue: t(
            apunte.repeticion === null
              ? 'personas.historia.cita'
              : 'personas.historia.desdeEntonces',
          ),
          titulo: apunte.titulo,
          detalle:
            apunte.repeticion === null
              ? undefined
              : repeticionLegible(t, idioma, apunte.repeticion, apunte.fecha),
          alPulsar: () => alAbrirDeLaAgenda(apunte.id),
        };
      }
      case 'avance':
        return {
          fue: t(`acompanamiento.avances.${paso.avance.que}`),
          titulo: '',
          detalle: principio(paso.avance.texto),
          seLlama: principio(paso.avance.texto),
          alPulsar: () => alAbrir({ que: 'avance', id: paso.avance.id }),
        };
      case 'loCuenta':
        return {
          fue: t('personas.historia.loCuenta', { nombre }),
          titulo: '',
          detalle: paso.texto,
          deElla: true,
        };
      case 'oracion':
        return {
          fue: t('personas.historia.oracion'),
          titulo: paso.peticion.titulo,
          alPulsar: () => alAbrirOracion(paso.peticion.id),
        };
      case 'nota':
        return {
          fue: null,
          titulo: t('personas.historia.nota'),
          alPulsar: () => alAbrir({ que: 'nota', id: paso.notaId }),
        };
      case 'cierre': {
        const { id, cierre } = paso.proceso;
        return {
          fue: cierre === null ? null : t(`acompanamiento.cierres.${cierre.motivo}`),
          titulo: t('personas.historia.cierre'),
          detalle: principio(cierre?.balance ?? ''),
          hito: true,
          alPulsar: () => alAbrir({ que: 'terminado', id }),
        };
      }
    }
  };
}

export interface PropsUnSuceso extends LoQueSeAbre {
  readonly suceso: Suceso;
  readonly nombre: string;
  /** Debajo no hay otro con el que unirlo. */
  readonly esElUltimo: boolean;
}

export function UnSuceso({ suceso, nombre, esElUltimo, ...alTocar }: PropsUnSuceso) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const dicho = useDecirlo(nombre, alTocar)(suceso);
  const { fue, titulo, detalle = '', hito, deElla, acuerdos = [], alPulsar } = dicho;
  const cuando = diaYMesCorto(suceso.dia, i18n.language);
  const encabeza = [cuando, ...(fue === null ? [] : [fue])].join(' · ');

  const cuerpo = (
    <View style={{ flexDirection: 'row', gap: espaciado.sm, minHeight: AREA_TACTIL_MINIMA }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Texto
          nivel="pie"
          tono="secundario"
          style={deElla ? { color: colores.tintes.arcilla.color } : undefined}
        >
          {encabeza}
        </Texto>
        {titulo === '' ? null : hito ? (
          <Texto nivel="subtitulo" serif style={{ fontSize: 20, lineHeight: 26 }}>
            {titulo}
          </Texto>
        ) : (
          <Texto nivel="boton">{titulo}</Texto>
        )}
        {detalle === '' ? null : deElla ? (
          <Superficie tinte="arcilla" relleno="md" estilo={{ marginTop: espaciado.xs }}>
            <Texto selectable style={{ color: colores.tintes.arcilla.color }}>
              {detalle}
            </Texto>
          </Superficie>
        ) : (
          <Texto
            nivel={titulo === '' ? 'texto' : 'nota'}
            tono={titulo === '' ? 'principal' : 'secundario'}
          >
            {detalle}
          </Texto>
        )}
        {acuerdos.length === 0 ? null : (
          <View style={{ gap: 2, marginTop: espaciado.xs }}>
            {acuerdos.map(({ id, texto, suyo }) => (
              <View key={id} style={{ flexDirection: 'row', gap: espaciado.xs + 2 }}>
                <View style={{ paddingTop: 2 }}>
                  <Icono nombre="pasoA" color={colores.textoTenue} tamano={15} />
                </View>
                <Texto nivel="nota" style={{ flex: 1 }}>
                  {suyo
                    ? t('personas.historia.loSuyo', { nombre, texto })
                    : t('personas.historia.loTuyo', { texto })}
                </Texto>
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );

  return (
    <View style={{ flexDirection: 'row', gap: espaciado.sm + espaciado.xs }}>
      <View style={{ alignItems: 'center' }}>
        <Emblema {...ASPECTO[suceso.que]} tamano="pequeno" />
        {esElUltimo ? null : (
          <View
            style={{
              flex: 1,
              width: 2,
              marginVertical: espaciado.xs,
              borderRadius: 1,
              backgroundColor: colores.campoBorde,
            }}
          />
        )}
      </View>
      <View style={{ flex: 1, paddingBottom: espaciado.ml }}>
        {alPulsar === undefined ? (
          cuerpo
        ) : (
          <Pulsable
            onPress={alPulsar}
            accessibilityLabel={dicho.seLlama ?? titulo}
            accessibilityHint={encabeza}
          >
            {cuerpo}
          </Pulsable>
        )}
      </View>
    </View>
  );
}
