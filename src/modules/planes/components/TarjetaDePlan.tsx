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

import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import { dondeVaElGrupo } from '../models/grupo';
import type { PorDondeVa } from '../models/lectura';
import { detalleDeLectura, tituloDePlan } from '../models/nombreDeLectura';
import {
  posicionEnPlan,
  type DiaPlan,
  type Inscripcion,
  type Plan,
  type TrasPararla,
} from '../models/plan';
import { aMedida } from '../models/planPropio';

export interface InscripcionConPlan extends TrasPararla {
  readonly inscripcion: Inscripcion;
  /** `null` si todavía no está en el teléfono. */
  readonly plan: Plan | null;
  /** El día por el que se va. */
  readonly dia: DiaPlan | null;
  /** Por qué capítulo de ese día. `null` si no se lee abriendo la Biblia. */
  readonly va?: PorDondeVa | null;
  readonly diasLeidos: number;
  /** Qué día cae la que toca, `AAAA-MM-DD`. `null` si no se sabe, o si no toca ninguna. */
  readonly cuando: string | null;
  /** Las leídas, por su número. Sin saberlo, todas las de antes de la que toca. */
  readonly leidas?: ReadonlySet<number> | undefined;
}

export type AccionDePlan = 'pausar' | 'retomar' | 'abandonar';

export interface PropsTarjetaDePlan extends InscripcionConPlan {
  readonly hoy: string;
  /** Con qué grupo se lee, si es de una lectura en grupo. `null` si no se sabe su nombre. */
  readonly nombreDelGrupo?: string | null;
  /** Aún está llegando. */
  readonly bajando: boolean;
  readonly empezando: boolean;
  /** Lee la que toca: en la Biblia si es a medida, y si es del catálogo, en su día. */
  readonly alLeer: () => void;
  /** El plan por dentro. */
  readonly alVerPlan: () => void;
  readonly alRepetir: () => void;
  readonly alCambiarEstado: (accion: AccionDePlan) => void;
}

export function TarjetaDePlan({
  inscripcion,
  plan,
  dia,
  va = null,
  diasLeidos,
  cuando,
  reemplazada,
  sePuedeRepetir,
  hoy,
  nombreDelGrupo = null,
  bajando,
  empezando,
  alLeer,
  alVerPlan,
  alRepetir,
  alCambiarEstado,
}: PropsTarjetaDePlan) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const frases = useFrasesDelPlan(hoy);
  const delGrupo = useFrasesDelGrupo(hoy);
  const { estado, diaActual, propio, ilegible } = inscripcion;
  /** Se cuentan lecturas y se dice cuándo toca. En los que vienen escritos, días. */
  const deCapitulos = aMedida(inscripcion) !== null;
  const terminado = estado === 'completed';
  /** Ya no se sigue: solo se relee, o se empieza otra vez. */
  const soloSeRelee = terminado || reemplazada;
  const parado = estado === 'paused' || estado === 'abandoned';

  // El del día, si lo tiene: es lo que se va a leer. Encima, de qué plan es.
  const delDia = soloSeRelee ? '' : (dia?.titulo ?? '');
  const titulo = delDia === '' ? (plan === null ? null : tituloDePlan(plan.titulo)) : delDia;
  const posicion = posicionEnPlan(inscripcion, plan?.dias ?? null);
  const lectura = soloSeRelee || dia === null ? '' : detalleDeLectura(t, i18n.language, dia, va);
  const debajo =
    !deCapitulos || soloSeRelee
      ? [
          t(posicion.clave, posicion.valores),
          // Lo leído, nunca lo que falta. En uno a medida se pueden leer varias en un día.
          !soloSeRelee
            ? lectura
            : deCapitulos
              ? t('planes.propio.plan.lecturas', { count: diasLeidos })
              : t('planes.leidos', { count: diasLeidos }),
        ]
      : // En uno a medida se dice cuándo toca y cuánto se tarda: el día 14 no le dice nada a
        // nadie. Empezada, ya no importa cuándo tocaba.
        [cuando === null || parado || va?.aMedias === true ? '' : frases.cuando(cuando), lectura];

  // De quién son las lecturas, y por qué hoy no toca ninguna: sin esto, en un descanso del grupo
  // parece que el plan se ha parado solo.
  const grupo = soloSeRelee ? null : (propio?.grupo ?? null);
  const donde =
    grupo === null || propio === null || parado
      ? null
      : dondeVaElGrupo({ ...grupo, lecturas: propio.lecturas }, hoy);
  const descanso = donde?.clase === 'otroDia' ? donde.descanso : null;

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
            {tituloDePlan(plan.titulo)}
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
        {!deCapitulos || soloSeRelee || diasLeidos === 0 ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('planes.propio.tarjeta.llevas', { count: diasLeidos })}
          </Texto>
        )}
        {grupo === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {[
              nombreDelGrupo === null
                ? t('planes.propio.tarjeta.enGrupo')
                : t('planes.propio.tarjeta.conElGrupo', { nombre: nombreDelGrupo }),
              ...(descanso === null
                ? []
                : [t('planes.grupo.hoy.descansoCorta', { dia: delGrupo.dia(descanso.hasta) })]),
            ].join(' · ')}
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
            etiqueta={t(deCapitulos ? 'planes.propio.tarjeta.verPlan' : 'planes.verDiasLeidos')}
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
                !deCapitulos
                  ? t('planes.leerElDia', { dia: diaActual })
                  : t(
                      va?.aMedias === true
                        ? 'planes.propio.plan.seguirLeyendo'
                        : 'planes.propio.tarjeta.leer',
                    )
              }
              onPress={alLeer}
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
