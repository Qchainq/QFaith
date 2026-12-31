// Un plan que se ha leído entero. Pantalla pura.
//
// Tranquila: qué se leyó, de cuándo a cuándo y lo que se escribió por el camino. No dice cuánto
// se tardó, ni pide nada a cambio.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { ALTO_DE_SENDERO } from '@shared/components/dibujos/Sendero';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { BorrarElPlan } from '../components/BorrarElPlan';
import { CaminoDelPlan } from '../components/CaminoDelPlan';
import { LoQueSeLleva } from '../components/LoQueSeLleva';
import type { PlanPorDentro } from '../hooks/usePlanes';
import { nombreDeLectura, tituloDePlan } from '../models/nombreDeLectura';
import { diasLeidos } from '../models/plan';
import { alTerminar } from '../use-cases/recorrido';

/** Lo que cabe leer de lo escrito sin abrirlo. */
const RENGLONES = 4;

/** Lo que deja el sol para el título, en un teléfono de los estrechos. */
const LIBRE = 244;

export interface PropsPantallaPlanTerminado {
  readonly plan: PlanPorDentro;
  /** `false` si ya se está leyendo otra vez, o si ya no queda nada que leer. */
  readonly sePuedeRepetir: boolean;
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
  /** Con este plan se participa en una lectura en grupo. */
  readonly delGrupo?: boolean;
  /** Con `true`, saliendo antes de la lectura en grupo. */
  readonly alBorrar: (saliendo: boolean) => void;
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

  return (
    <PantallaBase
      // El nombre, debajo: puede ser largo, y aquí caería sobre el sol y el camino.
      titulo={t('planes.posicion.completado')}
      alVolver={alVolver}
      fallo={fallo}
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

        <LoQueSeLleva lecturas={diasLeidos(delUsuario)} lleva={lleva} />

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
                    <Texto numberOfLines={RENGLONES}>{reflexion}</Texto>
                  )}
                </TarjetaPulsable>
              );
            })}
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
            etiqueta={t('planes.propio.fin.otro')}
            deshabilitado={ocupado}
            onPress={alCrearOtro}
          />
          <BorrarElPlan delGrupo={delGrupo} deshabilitado={ocupado} alBorrar={alBorrar} />
        </Tramo>
      </Desplazable>
    </PantallaBase>
  );
}
