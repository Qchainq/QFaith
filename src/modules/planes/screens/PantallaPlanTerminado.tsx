// Un plan que se ha leído entero. Pantalla pura.
//
// Tranquila: qué se leyó, de cuándo a cuándo y lo que se escribió por el camino. No dice cuánto
// se tardó, ni pide nada a cambio.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { ALTO_DE_SENDERO } from '@shared/components/dibujos/Sendero';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { Superficie } from '@shared/components/Superficie';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { aspectoDePlan } from '../components/aspectoDePlanes';
import { BorrarElPlan } from '../components/BorrarElPlan';
import { CaminoDelPlan } from '../components/CaminoDelPlan';
import { LoQueTePropusiste } from '../components/guiado/LoQueTePropusiste';
import { LoQueSeLleva } from '../components/LoQueSeLleva';
import type { PlanPorDentro } from '../hooks/usePlanes';
import type { Practica } from '../models/guia';
import { habitoQueSigue } from '../models/habitoQueSigue';
import { fichaEnFrase, nombreDeLectura, tituloDePlan } from '../models/nombreDeLectura';
import { diasLeidos, type DiaPlan, type Plan } from '../models/plan';
import { antesYDespues, cuantasHechas, loEscritoEn, type LoPropuesto } from '../use-cases/loGuiado';
import { alTerminar } from '../use-cases/recorrido';

/** Lo que cabe leer de lo escrito sin abrirlo. */
const RENGLONES = 4;

/** Lo que deja el sol para el título, en un teléfono de los estrechos. */
const LIBRE = 244;

export interface PropsPantallaPlanTerminado {
  readonly plan: PlanPorDentro;
  /** `false` si ya se está leyendo otra vez, o si ya no queda nada que leer. */
  readonly sePuedeRepetir: boolean;
  /** Lo del último día, si fue hace poco y no se ha dicho cómo fue. */
  readonly propuesto?: LoPropuesto | null;
  readonly alPonerPractica?: ((numero: number, practica: Practica) => Promise<void>) | undefined;
  /** Ya se guardó en el Memorial, y sigue allí. */
  readonly guardado: boolean;
  readonly ocupado: boolean;
  readonly fallo: string | null;
  readonly sitio?: Sitio;
  readonly alAbrir: (numero: number) => void;
  readonly alVerTodas: () => void;
  /** Lo abre para guardarlo o, si ya lo está, para verlo. */
  readonly alGuardarEnMemorial: () => void;
  readonly alRepetir: () => void;
  readonly alCrearOtro: () => void;
  /** El que viene bien detrás, si este es de la casa. */
  readonly siguiente?: Plan | null;
  readonly alAbrirSiguiente?: ((planId: string) => void) | undefined;
  /** Quedarse con algo de él: abre el hábito, ya propuesto. */
  readonly alCrearHabito?: ((idea: string) => void) | undefined;
  /** Con este plan se participa en una lectura en grupo. */
  readonly delGrupo?: boolean;
  /** Con `true`, saliendo antes de la lectura en grupo. */
  readonly alBorrar: (saliendo: boolean) => void;
  readonly alVolver: () => void;
}

export function PantallaPlanTerminado({
  plan,
  sePuedeRepetir,
  propuesto = null,
  alPonerPractica,
  guardado,
  ocupado,
  fallo,
  sitio,
  alAbrir,
  alVerTodas,
  alGuardarEnMemorial,
  alRepetir,
  alCrearOtro,
  siguiente = null,
  alAbrirSiguiente,
  alCrearHabito,
  delGrupo = false,
  alBorrar,
  alVolver,
}: PropsPantallaPlanTerminado) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado, escena } = useTema();
  const legible = useFechaLegible();
  const { recorrido, delUsuario, lleva, dias } = plan;
  const { desde, hasta, escrito } = alTerminar(delUsuario);
  const { total } = recorrido;
  const { guia } = plan.plan;
  const comparado = guia === undefined ? null : antesYDespues(plan);
  // Lo que había al entrar: contestarlo no lo quita de delante de golpe.
  const [deEntonces] = useState(propuesto);
  const { error, enMarcha, intentar } = useIntento();
  const habito = guia === undefined ? null : habitoQueSigue(guia.numero);

  return (
    <PantallaBase
      // El nombre, debajo: puede ser largo, y aquí caería sobre el sol y el camino.
      titulo={t('planes.posicion.completado')}
      alVolver={alVolver}
      fallo={error ?? fallo}
      dibujo={{
        alto: ALTO_DE_SENDERO,
        pintado: (
          <CaminoDelPlan plan={{ total, vaPor: total + 1, leidas: recorrido.leidas, alAbrir }} />
        ),
        libre: LIBRE,
        tono: 'marino',
        color: escena.sendero.cielo.colores[0],
      }}
    >
      <Desplazable separacion="lg" sitio={sitio}>
        <View style={{ gap: espaciado.xs }}>
          <Texto nivel="tituloSecundario" serif accessibilityRole="header">
            {tituloDePlan(plan.plan.titulo)}
          </Texto>
          {desde === null || hasta === null ? null : (
            <Texto tono="secundario">
              {desde === hasta
                ? t('planes.propio.fin.unDia', { dia: legible(desde) })
                : t('planes.propio.fin.fechas', { desde: legible(desde), hasta: legible(hasta) })}
            </Texto>
          )}
          <Texto tono="secundario">{t('planes.propio.fin.mensaje')}</Texto>
        </View>

        <LoQueSeLleva
          lecturas={diasLeidos(delUsuario)}
          lleva={lleva}
          hechas={guia === undefined ? undefined : cuantasHechas(delUsuario)}
        />

        {deEntonces === null || alPonerPractica === undefined ? null : (
          <LoQueTePropusiste
            propuesto={deEntonces}
            ocupado={ocupado || enMarcha}
            alContestar={(dicho) =>
              intentar(() => alPonerPractica(deEntonces.numero, dicho), 'errores.cambio')
            }
          />
        )}

        {comparado === null ? null : (
          <Superficie separacion="md">
            <LoDeEntonces
              etiqueta={t('planes.guiado.fin.alEmpezar')}
              pregunta={comparado.pregunta}
              respuesta={comparado.antes}
            />
            {comparado.despues === null ? null : (
              <LoDeEntonces etiqueta={t('planes.guiado.fin.alTerminar')} {...comparado.despues} />
            )}
          </Superficie>
        )}

        {guardado ? (
          <View style={{ gap: espaciado.sm }}>
            <Texto
              tono="secundario"
              accessibilityLiveRegion="polite"
              style={{ textAlign: 'center' }}
            >
              {t('planes.propio.fin.guardado')}
            </Texto>
            <Boton
              variante="secundario"
              color="dorado"
              icono="memorial"
              etiqueta={t('planes.propio.fin.verRecuerdo')}
              onPress={alGuardarEnMemorial}
            />
          </View>
        ) : (
          <Boton
            icono="memorial"
            color="dorado"
            etiqueta={t('planes.propio.fin.memorial')}
            onPress={alGuardarEnMemorial}
          />
        )}

        {escrito.length === 0 ? null : (
          <Seccion titulo={t('planes.loQueEscribiste')}>
            {escrito.map(({ numero, reflexion, ilegible }) => {
              const dia = dias.find((uno) => uno.numero === numero);
              const nombre =
                dia === undefined
                  ? t('planes.posicion.sinTotal', { dia: numero })
                  : nombreDeLectura(t, i18n.language, dia);
              return (
                <TarjetaPulsable
                  key={numero}
                  etiqueta={nombre}
                  pista={ilegible ? t('planes.ilegible') : reflexion}
                  alPulsar={() => alAbrir(numero)}
                >
                  <Texto nivel="etiqueta" style={{ color: colores.tintes.oliva.color }}>
                    {nombre}
                  </Texto>
                  {ilegible ? (
                    <Texto nivel="nota" tono="secundario">
                      {t('planes.ilegible')}
                    </Texto>
                  ) : (
                    <Texto numberOfLines={RENGLONES}>{soloLoContestado(dia, reflexion)}</Texto>
                  )}
                </TarjetaPulsable>
              );
            })}
          </Seccion>
        )}

        {guia === undefined ? null : (
          <Seccion titulo={t('planes.guiado.fin.seguir')}>
            <GrupoFilas>
              {habito === null || alCrearHabito === undefined ? null : (
                <Fila
                  icono="repetir"
                  tinte="oliva"
                  titulo={t(`habitos.ideas.${habito}`)}
                  detalle={t('planes.guiado.fin.habito')}
                  alPulsar={() => alCrearHabito(habito)}
                />
              )}
              {siguiente === null || alAbrirSiguiente === undefined ? null : (
                <Fila
                  {...aspectoDePlan(siguiente)}
                  titulo={tituloDePlan(siguiente.titulo)}
                  detalle={fichaEnFrase(t, siguiente)}
                  alPulsar={() => alAbrirSiguiente(siguiente.id)}
                />
              )}
            </GrupoFilas>
          </Seccion>
        )}

        <Tramo style={{ gap: espaciado.sm }}>
          <Boton
            variante="secundario"
            icono="lectura"
            etiqueta={t('planes.propio.plan.todas')}
            onPress={alVerTodas}
          />
          {sePuedeRepetir ? (
            <Boton
              variante="secundario"
              icono="repetir"
              etiqueta={t('planes.propio.fin.repetir')}
              deshabilitado={ocupado}
              onPress={alRepetir}
            />
          ) : null}
          <Boton
            variante="texto"
            etiqueta={t(
              guia === undefined ? 'planes.propio.fin.otro' : 'planes.guiado.fin.masPlanes',
            )}
            deshabilitado={ocupado}
            onPress={alCrearOtro}
          />
          <BorrarElPlan delGrupo={delGrupo} deshabilitado={ocupado} alBorrar={alBorrar} />
        </Tramo>
      </Desplazable>
    </PantallaBase>
  );
}

/** En uno guiado cada respuesta va debajo de su pregunta. Aquí basta con lo que se contestó. */
function soloLoContestado(dia: DiaPlan | undefined, reflexion: string): string {
  if (dia?.guia === undefined) return reflexion;
  const { respuestas, aparte } = loEscritoEn(dia, reflexion);
  return [...respuestas, aparte].filter((parte) => parte !== '').join('\n');
}

function LoDeEntonces({
  etiqueta,
  pregunta,
  respuesta,
}: {
  readonly etiqueta: string;
  readonly pregunta: string;
  readonly respuesta: string;
}) {
  const { colores, espaciado } = useTema();
  return (
    <View style={{ gap: espaciado.xs }}>
      <Texto nivel="etiqueta" style={{ color: colores.tintes.oliva.color }}>
        {etiqueta}
      </Texto>
      <Texto nivel="nota" tono="secundario">
        {pregunta}
      </Texto>
      <Texto nivel="lectura" serif>
        {respuesta}
      </Texto>
    </View>
  );
}
