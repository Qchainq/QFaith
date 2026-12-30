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
import { enumerar } from '@shared/i18n/enumerar';
import { referenciaLegible } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { minutosDeLectura } from '../models/lectura';
import {
  comoReferencia,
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
}

export type AccionDePlan = 'pausar' | 'retomar' | 'abandonar';

export interface PropsTarjetaDePlan extends InscripcionConPlan {
  /** Aún está llegando. */
  readonly bajando: boolean;
  readonly empezando: boolean;
  readonly alAbrir: () => void;
  readonly alRepetir: () => void;
  readonly alCambiarEstado: (accion: AccionDePlan) => void;
}

export function TarjetaDePlan({
  inscripcion,
  plan,
  dia,
  diasLeidos,
  reemplazada,
  sePuedeRepetir,
  bajando,
  empezando,
  alAbrir,
  alRepetir,
  alCambiarEstado,
}: PropsTarjetaDePlan) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const { estado, diaActual } = inscripcion;
  const terminado = estado === 'completed';
  /** Ya no se sigue: solo se relee, o se empieza otra vez. */
  const soloSeRelee = terminado || reemplazada;
  const parado = estado === 'paused' || estado === 'abandoned';

  // El del día, si lo tiene: es lo que se va a leer. Encima, de qué plan es.
  const delDia = soloSeRelee ? '' : (dia?.titulo ?? '');
  const titulo = delDia === '' ? (plan?.titulo ?? null) : delDia;
  const posicion = posicionEnPlan(inscripcion, plan?.dias ?? null);
  const lectura =
    soloSeRelee || dia === null
      ? ''
      : dia.lectura !== undefined
        ? // En uno a medida el título ya dice qué capítulos son.
          t('planes.lectura.minutos', { count: minutosDeLectura(dia.lectura) })
        : enumerar(
            dia.referencias.map((una) => referenciaLegible(t, comoReferencia(una))),
            i18n.language,
          );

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
          {[
            t(posicion.clave, posicion.valores),
            // Lo leído, nunca lo que falta.
            soloSeRelee ? t('planes.leidos', { count: diasLeidos }) : lectura,
          ]
            .filter((parte) => parte !== '')
            .join(' · ')}
        </Texto>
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
            onPress={alAbrir}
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
              etiqueta={t('planes.leerElDia', { dia: diaActual })}
              onPress={alAbrir}
            />
          )}
          {estado === 'abandoned' ? (
            otraVez
          ) : (
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-evenly',
                marginVertical: -espaciado.sm,
              }}
            >
              {estado === 'active' ? (
                <Boton
                  variante="texto"
                  compacto
                  etiqueta={t('planes.pausar')}
                  onPress={() => alCambiarEstado('pausar')}
                />
              ) : null}
              <Boton
                variante="texto"
                compacto
                etiqueta={t('planes.abandonar')}
                onPress={() => alCambiarEstado('abandonar')}
              />
            </View>
          )}
        </>
      )}
    </Superficie>
  );
}
