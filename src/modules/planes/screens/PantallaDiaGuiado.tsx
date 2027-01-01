// Un día de un plan guiado: Lee, Reflexiona, Ora y Haz. Pantalla pura.
//
// Las cuatro partes siempre en el mismo orden y ninguna obligatoria. Quien hoy no tiene más que
// tres minutos hace lo esencial, y le vale igual: el día queda leído. Quien quiera más, lo tiene
// debajo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAyudaAntes } from '@modules/acompanamiento/components/AyudaAntes';
import { FilasDePasajes } from '@modules/biblia/components/FilasDePasajes';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Segmentos } from '@shared/components/Segmentos';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { Tramos } from '@shared/components/Tramos';
import { useIntento } from '@shared/errores/fallos';
import type { Referencia } from '@shared/services/contenido/referencia';

import { AlPieDelDia } from '../components/AlPieDelDia';
import { HacerHoy } from '../components/guiado/HacerHoy';
import { LoQueTePropusiste } from '../components/guiado/LoQueTePropusiste';
import { ObjetivoDeLaSemana } from '../components/guiado/ObjetivoDeLaSemana';
import { PasoDelDia } from '../components/guiado/PasoDelDia';
import { RepasoDeLaSemana } from '../components/guiado/RepasoDeLaSemana';
import { PasajesDelDia } from '../components/PasajesDelDia';
import {
  MINUTOS_DE_LO_ESENCIAL,
  type MinutosDeUnDia,
  type Practica,
  type SitioDeLaAccion,
} from '../models/guia';
import {
  comoReferencia,
  posicionDelDia,
  type DiaCompletado,
  type FormularioDia,
} from '../models/plan';
import {
  loEscritoEn,
  seMiraLaSemana,
  type DiaConGuia,
  type LoPropuesto,
  type SemanaPorDentro,
} from '../use-cases/loGuiado';
import { juntarLoEscrito } from '../use-cases/respuestas';

export interface PropsPantallaDiaGuiado {
  readonly dia: DiaConGuia;
  readonly totalDias: number;
  readonly minutos: MinutosDeUnDia;
  /** La semana del plan en la que cae. */
  readonly semana: SemanaPorDentro;
  readonly leido: DiaCompletado | null;
  /** De otro día, y sin decir cómo fue. `null` si no hay nada que preguntar. */
  readonly propuesto: LoPropuesto | null;
  /** Se vuelve después de unos días: se da la bienvenida, y no se cuentan. */
  readonly vuelve: boolean;
  readonly aMedias?: AMedias<FormularioDia>;
  readonly alTerminar: (reflexion: string) => Promise<void>;
  /** Corregir lo escrito en un día ya leído. */
  readonly alReescribir: (reflexion: string) => Promise<void>;
  readonly alMarcarPasaje: (pasaje: string, leido: boolean) => Promise<void>;
  /** Qué pasó con la acción de un día, este u otro. Sin ello, la vuelta solo se relee. */
  readonly alPonerPractica?:
    ((numero: number, practica: Practica | null) => Promise<void>) | undefined;
  readonly alMarcarObjetivo: (semana: number, cumplido: boolean) => Promise<void>;
  readonly alDesmarcar: () => Promise<void>;
  readonly alSeguirDesdeAqui: (() => Promise<void>) | null;
  readonly alAnterior: (() => void) | null;
  readonly alSiguiente: (() => void) | null;
  readonly alVolver: () => void;
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  /** Lleva la acción a la agenda, como una tarea. */
  readonly alApuntar?: (() => void) | undefined;
  readonly alAbrirSitio?: ((sitio: SitioDeLaAccion) => void) | undefined;
}

type Cuanto = 'completo' | 'esencial';

/** Cada día es otro formulario: quien la monta la monta de nuevo al cambiar de día. */
export function PantallaDiaGuiado({
  dia,
  totalDias,
  minutos,
  semana,
  leido,
  propuesto,
  vuelve,
  aMedias,
  alTerminar,
  alReescribir,
  alMarcarPasaje,
  alPonerPractica,
  alMarcarObjetivo,
  alDesmarcar,
  alSeguirDesdeAqui,
  alAnterior,
  alSiguiente,
  alVolver,
  alLeer,
  alApuntar,
  alAbrirSitio,
}: PropsPantallaDiaGuiado) {
  const { t } = useTranslation();
  const { numero, guia, preguntas } = dia;
  const yaLeido = leido !== null && leido.completadoEn !== null;
  const ilegible = leido?.ilegible === true;

  const { aparte, respuestas: contestadas } = loEscritoEn(dia, leido?.reflexion ?? '');
  const formulario = useFormulario<FormularioDia>({
    partida: { reflexion: aparte, respuestas: [...contestadas] },
    esNuevo: false,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar, asentar } = formulario;
  const respuestas = preguntas.map((_, i) => valores.respuestas?.[i] ?? '');
  const escrito = juntarLoEscrito(preguntas, { respuestas, aparte: valores.reflexion });
  const { error, enMarcha, intentar } = useIntento(valores);

  const [cuanto, setCuanto] = useState<Cuanto>('completo');
  // Lo que había al entrar: contestarlo, o leer el día, no lo quita de delante de golpe.
  const [alLlegar] = useState({ propuesto, vuelve });
  const [conAparte, setConAparte] = useState(valores.reflexion !== '');

  // El repaso es mirar la semana entera: de eso no hay versión corta.
  const seElige = !yaLeido && !guia.esRepaso;
  const esencial = seElige && cuanto === 'esencial';
  const etiqueta = t(yaLeido ? 'planes.guardarReflexion' : 'planes.guiado.terminar');
  const ayuda = useAyudaAntes(escrito, etiqueta, guia.cuidado !== null);

  const guardar = (): void =>
    void intentar(async () => {
      await (yaLeido ? alReescribir : alTerminar)(ilegible ? '' : escrito);
      if (!ilegible) await asentar(valores);
    }, 'errores.guardar');
  const cambiando = (accion: () => Promise<void>): Promise<boolean> =>
    intentar(accion, 'errores.cambio');

  const posicion = posicionDelDia(numero, totalDias);
  const desde = semana.dias[0]?.numero ?? numero;
  const deLaSemana = t('planes.guiado.semana', { cual: semana.cual, titulo: semana.titulo });
  const miraLaSemana = guia.esRepaso || (!esencial && seMiraLaSemana(dia, semana));
  const laSemana = !miraLaSemana ? null : (
    <>
      <RepasoDeLaSemana semana={semana} sin={numero} />
      <ObjetivoDeLaSemana
        semana={semana}
        alMarcar={(cumplido) => void cambiando(() => alMarcarObjetivo(semana.cual, cumplido))}
      />
    </>
  );
  const porContestar = preguntas.flatMap((pregunta, i) =>
    esencial && respuestas[i] === '' ? [] : [{ pregunta, i }],
  );

  return (
    <PantallaBase
      titulo={dia.titulo}
      descripcion={[
        t(posicion.clave, posicion.valores),
        yaLeido
          ? t('planes.leido')
          : t('planes.propio.lectura.minutos', {
              count: esencial ? MINUTOS_DE_LO_ESENCIAL : minutos,
            }),
      ].join(' · ')}
      bajoElTitulo={
        <Tramos
          etiqueta={deLaSemana}
          total={semana.dias.length}
          hechos={
            new Set(semana.dias.filter((uno) => uno.leido).map((uno) => uno.numero - desde + 1))
          }
          actual={numero - desde + 1}
        />
      }
      alVolver={alVolver}
      sinGuardar={sinGuardar && !ilegible}
      alDescartar={() => void descartar()}
      fallo={error}
      sinPestanas
      sinArco
      cabeceraSeVa
      pie={
        ayuda.hoja ??
        (!yaLeido || (sinGuardar && !ilegible) ? (
          <Boton etiqueta={etiqueta} onPress={guardar} cargando={enMarcha} />
        ) : undefined)
      }
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} sinCampo={ilegible ? escrito : undefined} />

        {alLlegar.vuelve && !yaLeido ? (
          <Aviso
            icono="amanecer"
            tinte="dorado"
            titulo={t('planes.guiado.vuelve.titulo')}
            texto={t(seElige ? 'planes.guiado.vuelve.texto' : 'planes.guiado.vuelve.repaso')}
          />
        ) : null}

        {alLlegar.propuesto === null || alPonerPractica === undefined ? null : (
          <LoQueTePropusiste
            propuesto={alLlegar.propuesto}
            ocupado={enMarcha}
            alContestar={(practica) =>
              cambiando(() => alPonerPractica(alLlegar.propuesto?.numero ?? numero, practica))
            }
          />
        )}

        {seElige ? (
          <Segmentos
            nombre={t('planes.guiado.cuanto.nombre')}
            opciones={[
              {
                valor: 'completo',
                etiqueta: t('planes.guiado.cuanto.completo', { count: minutos }),
              },
              {
                valor: 'esencial',
                etiqueta: t('planes.guiado.cuanto.esencial', { count: MINUTOS_DE_LO_ESENCIAL }),
              },
            ]}
            valor={cuanto}
            alElegir={setCuanto}
          />
        ) : null}

        <PasoDelDia parte="lee">
          {esencial ? (
            <FilasDePasajes
              pasajes={[comoReferencia(guia.corto)]}
              detalle={t('planes.abrirEnLaBiblia')}
              alLeer={alLeer}
            />
          ) : (
            <PasajesDelDia
              dia={dia}
              detalle={t('planes.abrirEnLaBiblia')}
              hechos={new Set(leido?.hechos)}
              // Lo que hay apuntado y no se abre no se puede cambiar sin perderlo.
              alMarcar={
                yaLeido || ilegible
                  ? undefined
                  : (pasaje, hecho) => void cambiando(() => alMarcarPasaje(pasaje, hecho))
              }
              alLeer={alLeer}
            />
          )}
        </PasoDelDia>

        {guia.esRepaso ? laSemana : null}

        <PasoDelDia parte="reflexiona">
          <Texto nivel="lectura" serif>
            {dia.contenido}
          </Texto>
          {ilegible ? (
            // Sin campos: guardar aquí borraría lo que hay.
            <Aviso texto={t('planes.ilegible')} />
          ) : porContestar.length === 0 ? null : (
            <>
              {porContestar.map(({ pregunta, i }) => (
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
                  lineas={3}
                />
              ))}
              <NotaPrivada alineada="inicio" texto={t('planes.soloTu')} />
            </>
          )}
          {ayuda.tarjeta}
        </PasoDelDia>

        <PasoDelDia parte="ora">
          <Superficie tinte="arcilla">
            <Texto nivel="lectura" serif>
              {guia.oracion}
            </Texto>
          </Superficie>
        </PasoDelDia>

        <PasoDelDia parte="haz">
          <Superficie>
            <HacerHoy
              guia={guia}
              practica={leido?.practica ?? null}
              ocupado={enMarcha}
              alPoner={
                alPonerPractica === undefined || ilegible
                  ? undefined
                  : (practica) => void cambiando(() => alPonerPractica(numero, practica))
              }
              alApuntar={alApuntar}
              alAbrirSitio={alAbrirSitio}
            />
          </Superficie>
          {/* Se dice una vez. Repetido cada día sería ruido. */}
          {numero === 1 && !yaLeido ? (
            <Texto nivel="nota" tono="secundario">
              {t('planes.guiado.aparte')}
            </Texto>
          ) : null}
        </PasoDelDia>

        {/* Los que no traen un día para mirar la semana la miran al acabar la última lectura. */}
        {guia.esRepaso ? null : laSemana}

        {ilegible ? null : conAparte ? (
          <Tramo seTrae={valores.reflexion === ''}>
            <CampoTexto
              etiqueta={t('planes.reflexion')}
              opcional
              value={valores.reflexion}
              onChangeText={(reflexion) => cambiar({ reflexion })}
              multiline
              lineas={3}
            />
          </Tramo>
        ) : (
          <Boton
            variante="texto"
            compacto
            icono="editar"
            etiqueta={t('planes.guiado.recordarAlgo')}
            onPress={() => setConAparte(true)}
          />
        )}

        {esencial || guia.hondo.length === 0 ? null : (
          <Seccion titulo={t('planes.guiado.hondo')} descripcion={t('planes.guiado.hondoDetalle')}>
            <FilasDePasajes pasajes={guia.hondo.map(comoReferencia)} alLeer={alLeer} />
          </Seccion>
        )}

        <AlPieDelDia
          porLecturas={false}
          ocupado={enMarcha}
          alSeguirDesdeAqui={
            alSeguirDesdeAqui === null ? null : () => void cambiando(alSeguirDesdeAqui)
          }
          alDesmarcar={yaLeido ? () => void cambiando(alDesmarcar) : null}
          alAnterior={alAnterior}
          alSiguiente={alSiguiente}
        />
      </Desplazable>
    </PantallaBase>
  );
}
