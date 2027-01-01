// Un día de un plan. Pantalla pura.
//
// El día se lee, se piensa, se escribe si a la persona le apetece y se acaba hablándolo con
// Dios. En ese orden y nada obligatorio: lo que se escribe es opcional y se dice, porque una
// caja de texto sin más parece un deber.
//
// El botón dice «marcar como leído», no «completar»: leer no es cumplir.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { CampoTexto } from '@shared/components/CampoTexto';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PunteoDorado } from '@shared/components/PunteoDorado';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { cabenTramos, Tramos } from '@shared/components/Tramos';
import { useIntento } from '@shared/errores/fallos';
import { tituloDeCapitulo, type Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { AlPieDelDia } from '../components/AlPieDelDia';
import { PasajesDelDia } from '../components/PasajesDelDia';
import { IDIOMAS_DE_LOS_PLANES } from '../contenido/planesDeLaCasa';
import { minutosDeLectura, tiempoEnFrase } from '../models/lectura';
import {
  posicionDelDia,
  type DiaCompletado,
  type DiaPlan,
  type FormularioDia,
} from '../models/plan';
import { preguntasDeSiempre } from '../use-cases/planDesdeLecturas';
import { porDondeVa } from '../use-cases/porDondeVa';
import { juntarLoEscrito, separarLoEscrito } from '../use-cases/respuestas';

export interface PropsPantallaDiaPlan {
  readonly numero: number;
  /** `null` si el plan no está en el teléfono: no se sabe de cuántos es. */
  readonly totalDias: number | null;
  /** `null` si ese día ya no está en el plan. */
  readonly dia: DiaPlan | null;
  readonly leido: DiaCompletado | null;
  /** Las que ya se han leído, por su número. */
  readonly leidas: ReadonlySet<number>;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioDia>;
  readonly alMarcarLeido: (reflexion: string) => Promise<void>;
  /** El día por el que se va ya no está en el plan. `null` si no es el caso. */
  readonly sinSuDia: {
    /** El siguiente que hay. `null`: no queda ninguno y el plan se termina. */
    readonly siguiente: number | null;
    readonly alSeguir: () => Promise<void>;
  } | null;
  /** Un capítulo suelto, según se lee. No acaba la lectura. */
  readonly alMarcarPasaje: (pasaje: string, leido: boolean) => Promise<void>;
  /** Deshacer haberla dado por leída. */
  readonly alDesmarcar: () => Promise<void>;
  /** Que el plan siga por esta. `null` si ya va por ella, o si no se puede. */
  readonly alSeguirDesdeAqui: (() => Promise<void>) | null;
  /** Corregir lo escrito en un día que ya se leyó. */
  readonly alReescribir: (reflexion: string) => Promise<void>;
  /** `null` cuando no hay a dónde ir. */
  readonly alAnterior: (() => void) | null;
  readonly alSiguiente: (() => void) | null;
  readonly alVolver: () => void;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
}

/**
 * Cada día es otro formulario: quien la monta la monta de nuevo al cambiar de día.
 * Compartida, la reflexión de uno se quedaba escrita en el siguiente.
 */
export function PantallaDiaPlan({
  numero,
  totalDias,
  dia,
  leido,
  leidas,
  aMedias,
  alMarcarLeido,
  alMarcarPasaje,
  alDesmarcar,
  alSeguirDesdeAqui,
  sinSuDia,
  alReescribir,
  alAnterior,
  alSiguiente,
  alVolver,
  alLeer,
}: PropsPantallaDiaPlan) {
  const { t, i18n } = useTranslation();
  const tema = useTema();
  const guardada = leido?.reflexion ?? '';
  /** De un plan a medida: se cuentan lecturas, y se sabe cuánto se tarda. */
  const lectura = dia?.lectura;
  // Las de siempre acaban en «¿Qué quieres recordar?». Lo que se contesta a esa es lo de aparte,
  // que es donde está lo escrito antes de que se pudieran contestar las otras.
  const todas = dia?.preguntas ?? [];
  const preguntas = lectura === undefined ? todas : todas.slice(0, -1);
  // Lo contestado en un idioma se reconoce al pasar al otro. Las de un plan de otros, no: solo
  // están en el suyo.
  const enOtrosIdiomas =
    lectura === undefined
      ? []
      : IDIOMAS_DE_LOS_PLANES.map((idioma) =>
          preguntasDeSiempre(i18n.getFixedT(idioma)).slice(0, -1),
        );
  const suyo = separarLoEscrito([preguntas, ...enOtrosIdiomas], guardada);
  const formulario = useFormulario<FormularioDia>({
    partida: { reflexion: suyo.aparte, respuestas: [...suyo.respuestas] },
    // Hasta en blanco se compara con lo que haya: el día se pudo leer también en
    // otro teléfono.
    esNuevo: false,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar, asentar } = formulario;
  const respuestas = preguntas.map((_, i) => valores.respuestas?.[i] ?? '');
  const escrito = juntarLoEscrito(preguntas, { respuestas, aparte: valores.reflexion });
  const { error, enMarcha, intentar } = useIntento(valores);

  const yaLeido = leido !== null && leido.completadoEn !== null;
  // El plan cambió y ese día ya no está, o lo que hay escrito no se abre.
  const sinCampo = dia === null || leido?.ilegible === true;
  const posicion = posicionDelDia(numero, totalDias);
  const donde =
    lectura !== undefined && totalDias !== null
      ? t('planes.propio.lectura.posicion', { numero, total: totalDias })
      : t(posicion.clave, posicion.valores);
  const cambiando = (accion: () => Promise<void>) => (): void =>
    void intentar(accion, 'errores.cambio');

  const guardar = () =>
    intentar(async () => {
      await (yaLeido ? alReescribir : alMarcarLeido)(sinCampo ? '' : escrito);
      // Releyendo no se sale del día: lo que se acaba de guardar pasa a ser lo que hay.
      if (!sinCampo) await asentar(valores);
    }, 'errores.guardar');

  /** El capítulo que toca, si queda alguno. En los de un plan publicado se lee aquí mismo. */
  const va =
    dia === null || yaLeido || alLeer === undefined ? null : porDondeVa(dia, leido?.hechos ?? []);
  /** Con algo escrito, lo que toca es guardarlo: la Biblia se abre desde arriba. */
  const porLeer = va === null || va.acabada || sinGuardar ? null : va;

  const seguir = () =>
    intentar(async () => {
      await sinSuDia?.alSeguir();
    }, 'errores.guardar');

  const boton = !yaLeido
    ? dia === null
      ? null
      : 'planes.propio.plan.marcar'
    : // Releer no pide nada. El botón sale cuando hay algo que guardar.
      sinGuardar && !sinCampo
      ? 'planes.guardarReflexion'
      : null;

  return (
    <PantallaBase
      titulo={dia !== null && dia.titulo.length > 0 ? dia.titulo : t('planes.titulo')}
      descripcion={[
        donde,
        ...(yaLeido
          ? [t(lectura === undefined ? 'planes.leido' : 'planes.propio.plan.leida')]
          : lectura === undefined
            ? []
            : [tiempoEnFrase(t, minutosDeLectura(lectura))]),
      ].join(' · ')}
      bajoElTitulo={
        totalDias === null || !cabenTramos(totalDias) ? undefined : (
          <Tramos etiqueta={donde} total={totalDias} hechos={leidas} actual={numero} />
        )
      }
      alVolver={alVolver}
      sinGuardar={sinGuardar && !sinCampo}
      alDescartar={() => void descartar()}
      fallo={error}
      sinPestanas
      sinArco
      cabeceraSeVa
      pie={
        sinSuDia !== null ? (
          <Boton
            etiqueta={
              sinSuDia.siguiente === null
                ? t('planes.terminarElPlan')
                : t('planes.seguirConElDia', { dia: sinSuDia.siguiente })
            }
            onPress={() => void seguir()}
            cargando={enMarcha}
          />
        ) : boton === null ? undefined : porLeer !== null && alLeer !== undefined ? (
          <View style={{ gap: tema.espaciado.xs }}>
            <Boton
              icono="lectura"
              etiqueta={t(
                porLeer.aMedias ? 'planes.enLaBiblia.seguir' : 'planes.propio.lectura.leer',
                {
                  capitulo: tituloDeCapitulo(t, porLeer.pasaje),
                },
              )}
              onPress={() => alLeer(porLeer.pasaje)}
            />
            <Boton
              variante="texto"
              compacto
              etiqueta={t(boton)}
              onPress={() => void guardar()}
              cargando={enMarcha}
            />
          </View>
        ) : (
          <Boton etiqueta={t(boton)} onPress={() => void guardar()} cargando={enMarcha} />
        )
      }
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} sinCampo={sinCampo ? escrito : undefined} />

        {dia === null ? (
          // El plan cambió y ese día ya no está. Lo que se escribió, sí.
          <>
            <ErrorDePantalla
              mensaje={t(
                sinSuDia !== null && sinSuDia.siguiente === null
                  ? 'planes.sinMasDias'
                  : 'planes.sinDia',
              )}
            />
            {guardada.length > 0 && (
              <Seccion titulo={t('planes.loQueEscribiste')}>
                <Texto>{guardada}</Texto>
              </Seccion>
            )}
          </>
        ) : (
          <>
            <PasajesDelDia
              dia={dia}
              detalle={t('planes.abrirEnLaBiblia')}
              hechos={new Set(leido?.hechos)}
              // Lo que hay apuntado y no se abre no se puede cambiar sin perderlo.
              alMarcar={
                yaLeido || leido?.ilegible === true
                  ? undefined
                  : (pasaje, hecho) => cambiando(() => alMarcarPasaje(pasaje, hecho))()
              }
              alLeer={alLeer}
            />

            {dia.contenido.length > 0 && (
              <Texto nivel="lectura" serif>
                {dia.contenido}
              </Texto>
            )}

            {leido?.ilegible !== true || preguntas.length === 0 ? null : (
              <Seccion titulo={t('planes.preguntas')}>
                {preguntas.map((pregunta) => (
                  <PunteoDorado key={pregunta}>
                    <Texto tono="secundario">{pregunta}</Texto>
                  </PunteoDorado>
                ))}
              </Seccion>
            )}

            {leido?.ilegible === true ? (
              // Sin campo: guardar aquí borraría lo que hay.
              <Aviso texto={t('planes.ilegible')} />
            ) : (
              // No se pide contestarlas, y se dice: una caja de texto sin más parece un deber.
              <Seccion titulo={t('planes.preguntas')} descripcion={t('planes.preguntasDetalle')}>
                {preguntas.map((pregunta, i) => (
                  <CampoTexto
                    key={pregunta}
                    etiqueta={pregunta}
                    value={respuestas[i] ?? ''}
                    onChangeText={(texto) =>
                      cambiar({
                        respuestas: respuestas.map((una, cual) => (cual === i ? texto : una)),
                      })
                    }
                    multiline
                    lineas={2}
                  />
                ))}
                <CampoTexto
                  etiqueta={
                    (lectura === undefined ? undefined : todas.at(-1)) ?? t('planes.reflexion')
                  }
                  value={valores.reflexion}
                  onChangeText={(reflexion) => cambiar({ reflexion })}
                  multiline
                  lineas={3}
                />
                <NotaPrivada alineada="inicio" texto={t('planes.soloTu')} />
              </Seccion>
            )}

            <Seccion titulo={t('planes.paraTerminar.titulo')}>
              <PunteoDorado>
                <Texto tono="secundario">{t('planes.paraTerminar.ora')}</Texto>
              </PunteoDorado>
              <PunteoDorado>
                <Texto tono="secundario">{t('planes.paraTerminar.vive')}</Texto>
              </PunteoDorado>
            </Seccion>
          </>
        )}

        <AlPieDelDia
          porLecturas={lectura !== undefined}
          ocupado={enMarcha}
          alSeguirDesdeAqui={alSeguirDesdeAqui === null ? null : cambiando(alSeguirDesdeAqui)}
          alDesmarcar={yaLeido && dia !== null ? cambiando(alDesmarcar) : null}
          alAnterior={alAnterior}
          alSiguiente={alSiguiente}
        />
      </Desplazable>
    </PantallaBase>
  );
}
