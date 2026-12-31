// Lo que cierra «Mi semana»: un paso, el que está más a mano, y otro que se puede escribir.
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { ASPECTO_DE_META } from '@modules/metas/components/aspecto';
import { fraseDeAvance, nombreDeMeta } from '@modules/metas/use-cases/frases';
import type { MetaContada } from '@modules/metas/use-cases/avance';
import type { LoQueSeDiceEnInicio } from '@modules/personas/use-cases/enInicio';
import { tiempoEnFrase } from '@modules/planes/models/lectura';
import { Boton } from '@shared/components/Boton';
import { EmblemaLleno } from '@shared/components/Emblema';
import type { NombreIcono } from '@shared/components/Icono';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { tituloDeCapitulo, type Referencia } from '@shared/services/contenido/referencia';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTono } from '@shared/theme/tokens';

import type { SiguientePaso } from '../use-cases/siguientePaso';

export interface AccionesDelPaso {
  readonly alAbrirMeta: (id: string) => void;
  readonly alPonerMeta: () => void;
  /** Abre la lectura de un plan (`claveDeDia`) por ese capítulo. */
  readonly alLeerDelPlan: (clave: string, capitulo: Referencia | null) => void;
  readonly alAbrirPersona: (id: string) => void;
  /** Una tarea nueva, por escribir. */
  readonly alApuntarPaso: () => void;
}

export interface PropsElSiguientePaso extends AccionesDelPaso {
  readonly paso: SiguientePaso;
}

interface Dicho {
  readonly icono: NombreIcono;
  readonly tono: NombreTono;
  readonly titulo: string;
  readonly detalle: string;
}

const deLaMeta = (t: TFunction, { meta, nombre }: MetaContada) => ({
  ...ASPECTO_DE_META[meta.clase],
  titulo: nombreDeMeta(t, { clase: meta.clase, titulo: nombre }),
});

/** Por qué con esa persona. Lo mismo que se dice de ella en Inicio, sin la hora. */
function porqueEsaPersona(t: TFunction, dice: LoQueSeDiceEnInicio): string {
  if (dice.que === 'escribirle') return t('inicio.personas.escribirle');
  return dice.que === 'cumple'
    ? t(`inicio.personas.cumple.${dice.dia}`)
    : t(`inicio.personas.seVen.${dice.dia}.sinHora`);
}

function comoSeDice(t: TFunction, paso: SiguientePaso): Dicho {
  switch (paso.que) {
    case 'unoMas': {
      const { unidad, cuanto } = paso.contada.avance;
      return {
        ...deLaMeta(t, paso.contada),
        detalle: t(`semana.paso.unoMas.${unidad}`, { cuanto }),
      };
    }
    case 'empezar':
      return { ...deLaMeta(t, paso.contada), detalle: fraseDeAvance(t, paso.contada.avance) };
    case 'lectura':
      return {
        icono: 'biblia',
        tono: 'marino',
        titulo: t('semana.paso.lectura', { cita: tituloDeCapitulo(t, paso.va.pasaje) }),
        detalle: tiempoEnFrase(t, paso.va.minutos),
      };
    case 'dia':
      return {
        icono: 'planes',
        tono: 'oliva',
        titulo: t('semana.paso.dia', { titulo: paso.dia.titulo }),
        detalle: tiempoEnFrase(t, paso.dia.minutos),
      };
    case 'persona': {
      const { persona, dice } = paso.quien;
      return {
        icono: 'persona',
        tono: 'arcilla',
        titulo: t(`semana.paso.persona.${dice.que}`, { nombre: persona.nombre }),
        detalle: porqueEsaPersona(t, dice),
      };
    }
    case 'ponerMeta':
      return {
        icono: 'metas',
        tono: 'oliva',
        titulo: t('metas.ponerUna.titulo'),
        detalle: t('metas.ponerUna.detalle'),
      };
    case 'elegir':
      return {
        icono: 'accion',
        tono: 'oliva',
        titulo: t('semana.paso.elegir.titulo'),
        detalle: t('semana.paso.elegir.detalle'),
      };
  }
}

export function ElSiguientePaso({
  paso,
  alAbrirMeta,
  alPonerMeta,
  alLeerDelPlan,
  alAbrirPersona,
  alApuntarPaso,
}: PropsElSiguientePaso) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const apilado = esLetraGrande(useWindowDimensions().fontScale);
  const { icono, tono, titulo, detalle } = comoSeDice(t, paso);

  const accion = (): string => {
    if (paso.que === 'elegir') return t('semana.paso.apuntar');
    if (paso.que === 'dia') return t('semana.paso.ir.dia', { dia: paso.dia.numero });
    return t(`semana.paso.ir.${paso.que}`);
  };
  const ir = (): void => {
    if (paso.que === 'unoMas' || paso.que === 'empezar') alAbrirMeta(paso.contada.meta.id);
    else if (paso.que === 'lectura') alLeerDelPlan(paso.clave, paso.va.pasaje);
    else if (paso.que === 'dia') alLeerDelPlan(paso.clave, null);
    else if (paso.que === 'persona') alAbrirPersona(paso.quien.persona.id);
    else if (paso.que === 'ponerMeta') alPonerMeta();
    else alApuntarPaso();
  };

  return (
    <Seccion titulo={t('semana.paso.titulo')}>
      <Superficie tinte="oliva" relleno="ml" separacion="md">
        <View
          style={{
            flexDirection: apilado ? 'column' : 'row',
            alignItems: apilado ? 'flex-start' : 'center',
            gap: espaciado.md,
          }}
        >
          <EmblemaLleno icono={icono} tono={tono} />
          <View style={apilado ? { alignSelf: 'stretch', gap: 2 } : { flex: 1, gap: 2 }}>
            <Texto nivel="subtitulo" serif>
              {titulo}
            </Texto>
            <Texto nivel="nota" tono="secundario">
              {detalle}
            </Texto>
          </View>
        </View>
        <Boton compacto etiqueta={accion()} onPress={ir} />
        {paso.que === 'elegir' ? null : (
          // El aire que trae el botón ya separa.
          <View style={{ marginTop: -espaciado.sm, marginBottom: -espaciado.sm }}>
            <Boton
              compacto
              variante="texto"
              etiqueta={t('semana.paso.apuntar')}
              onPress={alApuntarPaso}
            />
          </View>
        )}
      </Superficie>
    </Seccion>
  );
}
