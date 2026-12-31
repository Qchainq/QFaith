// Un día de un plan. Pantalla pura.
//
// El día se lee, se piensa y, si a la persona le apetece, se escribe. Las tres cosas en
// ese orden y ninguna obligatoria: lo que se escribe es opcional y se dice, porque una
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
import { BotonDeSalida } from '@shared/components/BotonDeSalida';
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

import { PasajesDelDia } from '../components/PasajesDelDia';
import { minutosDeLectura, tiempoEnFrase } from '../models/lectura';
import {
  posicionDelDia,
  type DiaCompletado,
  type DiaPlan,
  type FormularioDia,
} from '../models/plan';
import { porDondeVa } from '../use-cases/porDondeVa';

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
  const { t } = useTranslation();
  const tema = useTema();
  const guardada = leido?.reflexion ?? '';
  const formulario = useFormulario<FormularioDia>({
    partida: { reflexion: guardada },
    // Hasta en blanco se compara con lo que haya: el día se pudo leer también en
    // otro teléfono.
    esNuevo: false,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar, asentar } = formulario;
  const { reflexion } = valores;
  const { error, enMarcha, intentar } = useIntento(valores);

  const yaLeido = leido !== null && leido.completadoEn !== null;
  // El plan cambió y ese día ya no está, o lo que hay escrito no se abre.
  const sinCampo = dia === null || leido?.ilegible === true;
  const posicion = posicionDelDia(numero, totalDias);
  /** De un plan a medida: se cuentan lecturas, y se sabe cuánto se tarda. */
  const lectura = dia?.lectura;
  const donde =
    lectura !== undefined && totalDias !== null
      ? t('planes.propio.lectura.posicion', { numero, total: totalDias })
      : t(posicion.clave, posicion.valores);
  // Las de siempre acaban en «¿Qué quieres recordar?», que es lo que se escribe debajo.
  const todas = dia?.preguntas ?? [];
  const paraContestar = lectura === undefined ? undefined : todas.at(-1);
  // Leída desde la Biblia no se ha escrito nada: se sigue preguntando, y no se dice «lo que
  // escribiste». Sin nada por guardar, lo que hay en el campo es lo guardado.
  const conAlgoEscrito = yaLeido && (sinGuardar ? guardada : reflexion) !== '';
  const preguntas = lectura === undefined ? todas : todas.slice(0, -1);
  const cambiando = (accion: () => Promise<void>) => (): void =>
    void intentar(accion, 'errores.cambio');

  const guardar = () =>
    intentar(async () => {
      await (yaLeido ? alReescribir : alMarcarLeido)(sinCampo ? '' : reflexion);
      // Releyendo no se sale del día: lo que se acaba de guardar pasa a ser lo que hay.
      if (!sinCampo) await asentar({ reflexion });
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
        <AvisoDeBorrador formulario={formulario} sinCampo={sinCampo ? reflexion : undefined} />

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

            {preguntas.length > 0 && (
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
              <View style={{ gap: tema.espaciado.md }}>
                <CampoTexto
                  etiqueta={
                    conAlgoEscrito
                      ? t('planes.loQueEscribiste')
                      : (paraContestar ?? t('planes.reflexion'))
                  }
                  opcional={!conAlgoEscrito}
                  value={reflexion}
                  onChangeText={(escrito) => cambiar({ reflexion: escrito })}
                  multiline
                  lineas={5}
                />
                <NotaPrivada alineada="inicio" texto={t('planes.soloTu')} />
              </View>
            )}
          </>
        )}

        {alSeguirDesdeAqui === null ? null : (
          <View style={{ gap: tema.espaciado.sm }}>
            <Boton
              variante="secundario"
              icono="bandera"
              etiqueta={t('planes.propio.lectura.seguirAqui')}
              deshabilitado={enMarcha}
              onPress={cambiando(alSeguirDesdeAqui)}
            />
            <Texto nivel="nota" tono="secundario">
              {t('planes.propio.lectura.seguirAquiDetalle')}
            </Texto>
          </View>
        )}

        {yaLeido && dia !== null ? (
          <Boton
            variante="texto"
            etiqueta={t('planes.propio.lectura.quitarMarca')}
            deshabilitado={enMarcha}
            onPress={cambiando(alDesmarcar)}
          />
        ) : null}

        {alAnterior === null && alSiguiente === null ? null : (
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: tema.espaciado.sm,
            }}
          >
            {alAnterior === null ? (
              <View />
            ) : (
              <BotonDeSalida
                variante="secundario"
                compacto
                icono="volver"
                etiqueta={t(
                  lectura === undefined ? 'planes.diaAnterior' : 'planes.propio.lectura.anterior',
                )}
                onPress={alAnterior}
              />
            )}
            {alSiguiente === null ? null : (
              <BotonDeSalida
                variante="secundario"
                compacto
                iconoFinal="seguir"
                etiqueta={t(
                  lectura === undefined ? 'planes.diaSiguiente' : 'planes.propio.lectura.siguiente',
                )}
                onPress={alSiguiente}
              />
            )}
          </View>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
