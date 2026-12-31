// Un plan que se ha leído entero. Pantalla pura.
//
// Tranquila: qué se leyó, de cuándo a cuándo y lo que se escribió por el camino. No dice cuánto
// se tardó, ni pide nada a cambio.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { Desplazable } from '@shared/components/Desplazable';
import { ALTO_DE_SENDERO } from '@shared/components/dibujos/Sendero';
import { Icono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { Superficie } from '@shared/components/Superficie';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { CaminoDelPlan } from '../components/CaminoDelPlan';
import { LoQueSeLleva } from '../components/LoQueSeLleva';
import type { PlanPorDentro } from '../hooks/usePlanes';
import { nombreDeLectura } from '../models/nombreDeLectura';
import { diasLeidos } from '../models/plan';
import { alTerminar } from '../use-cases/recorrido';

/** Lo que cabe leer de lo escrito sin abrirlo. */
const RENGLONES = 4;

export interface PropsPantallaPlanTerminado {
  readonly plan: PlanPorDentro;
  /** `false` si ya se está leyendo otra vez, o si ya no queda nada que leer. */
  readonly sePuedeRepetir: boolean;
  /** Ya se ha guardado en el Memorial, desde aquí mismo. */
  readonly guardado: boolean;
  readonly ocupado: boolean;
  readonly fallo: string | null;
  readonly sitio?: Sitio;
  readonly alAbrir: (numero: number) => void;
  readonly alVerTodas: () => void;
  readonly alGuardarEnMemorial: () => void;
  readonly alRepetir: () => void;
  readonly alCrearOtro: () => void;
  readonly alBorrar: () => void;
  readonly alVolver: () => void;
}

export function PantallaPlanTerminado({
  plan,
  sePuedeRepetir,
  guardado,
  ocupado,
  fallo,
  sitio,
  alAbrir,
  alVerTodas,
  alGuardarEnMemorial,
  alRepetir,
  alCrearOtro,
  alBorrar,
  alVolver,
}: PropsPantallaPlanTerminado) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado, escena } = useTema();
  const legible = useFechaLegible();
  const { recorrido, delUsuario, lleva, dias } = plan;
  const { desde, hasta, escrito } = alTerminar(delUsuario);
  const { total } = recorrido;

  return (
    <PantallaBase
      titulo={plan.plan.titulo}
      alVolver={alVolver}
      fallo={fallo}
      dibujo={{
        alto: ALTO_DE_SENDERO,
        pintado: (
          <CaminoDelPlan plan={{ total, vaPor: total + 1, leidas: recorrido.leidas, alAbrir }} />
        ),
        tono: 'marino',
        color: escena.sendero.cielo.colores[0],
      }}
    >
      <Desplazable separacion="lg" sitio={sitio}>
        <View style={{ gap: espaciado.xs }}>
          <Texto nivel="tituloSecundario" serif accessibilityRole="header">
            {t('planes.propio.fin.mensaje')}
          </Texto>
          {desde === null || hasta === null ? null : (
            <Texto tono="secundario">
              {desde === hasta
                ? t('planes.propio.fin.unDia', { dia: legible(desde) })
                : t('planes.propio.fin.fechas', { desde: legible(desde), hasta: legible(hasta) })}
            </Texto>
          )}
        </View>

        <LoQueSeLleva lecturas={diasLeidos(delUsuario)} lleva={lleva} />

        {guardado ? (
          <Superficie tinte="dorado" relleno="md">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}>
              <Icono nombre="memorial" color={colores.tintes.dorado.color} tamano={20} />
              <Texto
                nivel="boton"
                accessibilityLiveRegion="polite"
                style={{ flex: 1, color: colores.tintes.dorado.color }}
              >
                {t('planes.propio.fin.guardado')}
              </Texto>
            </View>
          </Superficie>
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
                    <Texto numberOfLines={RENGLONES}>{reflexion}</Texto>
                  )}
                </TarjetaPulsable>
              );
            })}
          </Seccion>
        )}

        <View style={{ gap: espaciado.sm }}>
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
            etiqueta={t('planes.propio.fin.otro')}
            deshabilitado={ocupado}
            onPress={alCrearOtro}
          />
          <BotonConPregunta
            etiqueta={t('planes.propio.ajustar.borrar')}
            pregunta={t('planes.propio.ajustar.borrarPregunta')}
            confirmar={t('planes.propio.ajustar.borrarConfirmar')}
            deshabilitado={ocupado}
            alConfirmar={alBorrar}
          />
        </View>
      </Desplazable>
    </PantallaBase>
  );
}
