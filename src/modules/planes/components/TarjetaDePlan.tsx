// Un plan de los que se siguen, y lo que se puede hacer con él.
//
// Uno en pausa o que se dejó se enseña igual de bien que uno en curso: ni apagado ni con
// avisos. Dejar algo a medias es una decisión legítima. Y pausarlo o dejarlo están a la
// vista: que cueste encontrarlos empuja a seguir por inercia.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import { detalleDeLectura } from '../models/nombreDeLectura';
import {
  posicionEnPlan,
  type DiaPlan,
  type Inscripcion,
  type Plan,
  type TrasPararla,
} from '../models/plan';

export interface InscripcionConPlan extends TrasPararla {
  readonly inscripcion: Inscripcion;
  /** `null` si todavía no está en el teléfono. */
  readonly plan: Plan | null;
  /** El día por el que se va. */
  readonly dia: DiaPlan | null;
  readonly diasLeidos: number;
  /** Qué día cae la que toca, `AAAA-MM-DD`. `null` si no se sabe, o si no toca ninguna. */
  readonly cuando: string | null;
  /** Las leídas, por su número. Sin saberlo, todas las de antes de la que toca. */
  readonly leidas?: ReadonlySet<number> | undefined;
}

export type AccionDePlan = 'pausar' | 'retomar' | 'abandonar';

export interface PropsTarjetaDePlan extends InscripcionConPlan {
  readonly hoy: string;
  /** Aún está llegando. */
  readonly bajando: boolean;
  readonly empezando: boolean;
  /** La lectura que toca. */
  readonly alAbrir: () => void;
  /** El plan por dentro. */
  readonly alVerPlan: () => void;
  readonly alRepetir: () => void;
  readonly alCambiarEstado: (accion: AccionDePlan) => void;
}

export function TarjetaDePlan({
  inscripcion,
  plan,
  dia,
  diasLeidos,
  cuando,
  reemplazada,
  sePuedeRepetir,
  hoy,
  bajando,
  empezando,
  alAbrir,
  alVerPlan,
  alRepetir,
  alCambiarEstado,
}: PropsTarjetaDePlan) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const frases = useFrasesDelPlan(hoy);
  const { estado, diaActual, propio, ilegible } = inscripcion;
  const terminado = estado === 'completed';
  /** Ya no se sigue: solo se relee, o se empieza otra vez. */
  const soloSeRelee = terminado || reemplazada;
  const parado = estado === 'paused' || estado === 'abandoned';

  // El del día, si lo tiene: es lo que se va a leer. Encima, de qué plan es.
  const delDia = soloSeRelee ? '' : (dia?.titulo ?? '');
  const titulo = delDia === '' ? (plan?.titulo ?? null) : delDia;
  const posicion = posicionEnPlan(inscripcion, plan?.dias ?? null);
  const lectura = soloSeRelee || dia === null ? '' : detalleDeLectura(t, i18n.language, dia);
  const debajo =
    propio === null || soloSeRelee
      ? [
          t(posicion.clave, posicion.valores),
          // Lo leído, nunca lo que falta.
          soloSeRelee ? t('planes.leidos', { count: diasLeidos }) : lectura,
        ]
      : // En uno a medida se dice cuándo toca y cuánto se tarda: el día 14 no le dice nada a nadie.
        [cuando === null || parado ? '' : frases.cuando(cuando), lectura];

  // Lo que hay no se puede abrir en este teléfono. Sigue siendo suyo, y en otro puede abrirse:
  // como lo demás que no se abre, se dice y no se ofrece quitarlo.
  if (plan === null && ilegible) {
    return (
      <Superficie separacion="md">
        <Texto nivel="nota" tono="secundario">
          {t('planes.propio.tarjeta.ilegible')}
        </Texto>
      </Superficie>
    );
  }

  const otraVez = sePuedeRepetir ? (
    <Boton
      variante="texto"
      compacto
      etiqueta={t(empezando ? 'planes.empezando' : 'planes.volverAEmpezar')}
      deshabilitado={empezando}
      onPress={alRepetir}
    />
  ) : null;

  return (
    <Superficie separacion="md">
      <View style={{ gap: espaciado.xs }}>
        {delDia === '' || plan === null ? null : (
          <Texto nivel="etiqueta" style={{ color: colores.tintes.oliva.color }}>
            {plan.titulo}
          </Texto>
        )}
        {titulo === null ? (
          // Mientras llega no se dice nada: es un momento.
          bajando ? null : (
            <Texto nivel="nota" tono="secundario">
              {t('planes.sinBajar')}
            </Texto>
          )
        ) : (
          <Texto nivel="tituloSecundario" serif accessibilityRole="header">
            {titulo}
          </Texto>
        )}
        <Texto nivel="nota" tono="secundario">
          {debajo.filter((parte) => parte !== '').join(' · ')}
        </Texto>
        {propio === null || soloSeRelee || diasLeidos === 0 ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('planes.propio.tarjeta.llevas', { count: diasLeidos })}
          </Texto>
        )}
        {parado ? (
          <Texto nivel="nota" tono="secundario">
            {t(reemplazada ? 'planes.parado.deOtraVez' : `planes.parado.${estado}`)}
          </Texto>
        ) : null}
      </View>

      {soloSeRelee ? (
        <>
          <Boton
            icono="lectura"
            etiqueta={t('planes.verDiasLeidos')}
            onPress={alVerPlan}
            variante={sePuedeRepetir ? 'secundario' : 'primario'}
          />
          {otraVez}
        </>
      ) : (
        <>
          {parado ? (
            <Boton etiqueta={t('planes.retomar')} onPress={() => alCambiarEstado('retomar')} />
          ) : (
            <Boton
              icono="lectura"
              etiqueta={
                propio === null
                  ? t('planes.leerElDia', { dia: diaActual })
                  : t('planes.propio.tarjeta.leer')
              }
              onPress={alAbrir}
            />
          )}
          {estado === 'abandoned' ? otraVez : null}
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-evenly',
              marginVertical: -espaciado.sm,
            }}
          >
            {plan === null ? null : (
              <Boton
                variante="texto"
                compacto
                etiqueta={t('planes.propio.tarjeta.verPlan')}
                onPress={alVerPlan}
              />
            )}
            {estado === 'active' ? (
              <Boton
                variante="texto"
                compacto
                etiqueta={t('planes.pausar')}
                onPress={() => alCambiarEstado('pausar')}
              />
            ) : null}
            {estado === 'abandoned' ? null : (
              <Boton
                variante="texto"
                compacto
                etiqueta={t('planes.abandonar')}
                onPress={() => alCambiarEstado('abandonar')}
              />
            )}
          </View>
        </>
      )}
    </Superficie>
  );
}
