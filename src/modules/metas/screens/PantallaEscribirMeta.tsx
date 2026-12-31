// Poner una meta, o cambiarla: qué, cuánto y cada cuánto, y por qué se quiere.
//
// Lo elegido se lee arriba, dicho entero, y cambia al tocar cualquier cosa: es la forma de
// saber qué se está poniendo sin repasar los campos.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Aviso } from '@shared/components/Aviso';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Contador } from '@shared/components/Contador';
import { Desplazable } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Rotulo } from '@shared/components/Rotulo';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { Anillo } from '../components/Anillo';
import { ASPECTO_DE_META } from '../components/aspecto';
import { ElegirDeCual } from '../components/ElegirDeCual';
import type { ClaseConOrigen, LoQueSeElige } from '../hooks/useLoQueSeElige';
import { IDEAS_DE_META, type IdeaDeMeta } from '../models/ideas';
import {
  alElegir,
  alElegirDeCual,
  CLASES_DE_META,
  CUANTO_COMO_MUCHO,
  formularioDe,
  sinNadaPuesto,
  VENTANAS_DE,
  type BorradorMeta,
  type ClaseDeMeta,
  type FormularioMeta,
  type Meta,
} from '../models/meta';
import { fraseEntera } from '../use-cases/frases';

export interface PropsPantallaEscribirMeta {
  /** La que se cambia. Sin ella, es nueva. */
  readonly meta?: Meta;
  /** Con la que se empieza, si se ha tocado una sugerencia. */
  readonly sugerida?: ClaseDeMeta | null;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioMeta>;
  /** Si no cabe otra en marcha, se dice al entrar y no al guardar. */
  readonly cabeOtra?: boolean;
  readonly loQueSeElige: Readonly<Record<ClaseConOrigen, LoQueSeElige>>;
  readonly alGuardar: (borrador: BorradorMeta) => Promise<void>;
  readonly alCancelar: () => void;
  /** Al módulo de lo que se quiere elegir, si aún no hay nada allí. */
  readonly alIr: (clase: ClaseConOrigen) => void;
}

const LADO = 112;

const tieneOrigen = (clase: ClaseDeMeta): clase is ClaseConOrigen =>
  clase === 'habito' || clase === 'plan' || clase === 'predicacion';

export function PantallaEscribirMeta({
  meta,
  sugerida = null,
  aMedias,
  cabeOtra = true,
  loQueSeElige,
  alGuardar,
  alCancelar,
  alIr,
}: PropsPantallaEscribirMeta) {
  const { t } = useTranslation();
  const esNueva = meta === undefined;
  const formulario = useFormulario<FormularioMeta>({
    // La sugerencia es con lo que se empieza: cerrarla sin tocar nada no pierde nada.
    partida:
      esNueva && sugerida !== null
        ? alElegir(formularioDe(), { clase: sugerida })
        : formularioDe(meta),
    esNuevo: esNueva,
    // Tocar una clase para ver cómo queda, y cerrar, no es dejar algo a medias.
    loQueCuenta: (todo) => (esNueva && sinNadaPuesto(todo) ? null : todo),
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { clase } = valores;
  const { error, enMarcha, intentar } = useIntento(valores);
  // Al volver a la lista de clases no se pierde lo que ya se había puesto.
  const [cambiandoDeClase, setCambiandoDeClase] = useState(false);
  const eligiendo = clase === null || cambiandoDeClase;

  const guardar = () =>
    intentar(async () => {
      await alGuardar({ ...(esNueva ? {} : { id: meta.id }), ...valores });
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t(esNueva ? 'metas.escribir.nueva' : 'metas.escribir.cambiar')}
      alVolver={alCancelar}
      forma="formulario"
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={
        eligiendo
          ? undefined
          : {
              etiqueta: t('metas.escribir.guardar'),
              alPulsar: () => void guardar(),
              cargando: enMarcha,
            }
      }
    >
      {/* Cada paso empieza por arriba: el segundo no hereda lo que se bajó en el primero. */}
      <Desplazable key={eligiendo ? 'clase' : 'detalle'} separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        {cabeOtra ? null : <Aviso texto={t('metas.errores.yaHayCinco')} />}
        {eligiendo ? (
          <ElegirClase
            valor={clase}
            alElegir={(elegida) => {
              cambiar(alElegir(valores, { clase: elegida }));
              setCambiandoDeClase(false);
            }}
          />
        ) : (
          <Detalle
            clase={clase}
            valores={valores}
            cambiar={cambiar}
            loQueSeElige={loQueSeElige}
            alIr={alIr}
            // Lo apuntado en una no vale para otra: al cambiarla, es la que es.
            {...(esNueva ? { alCambiarDeClase: () => setCambiandoDeClase(true) } : {})}
          />
        )}
        <NotaPrivada texto={t('metas.escribir.privada')} />
      </Desplazable>
    </PantallaBase>
  );
}

function ElegirClase({
  valor,
  alElegir: elegir,
}: {
  readonly valor: ClaseDeMeta | null;
  readonly alElegir: (clase: ClaseDeMeta) => void;
}) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <View style={{ gap: espaciado.md }}>
      <Texto nivel="tituloSecundario" serif accessibilityRole="header">
        {t('metas.invita.titulo')}
      </Texto>
      <GrupoFilas>
        {CLASES_DE_META.map((clase) => {
          const { icono, tono } = ASPECTO_DE_META[clase];
          return (
            <Fila
              key={clase}
              icono={icono}
              tinte={tono}
              titulo={t(`metas.clases.${clase}`)}
              detalle={t(`metas.comoSeCuenta.${clase}`)}
              {...(valor === null ? {} : { elegida: valor === clase })}
              alPulsar={() => elegir(clase)}
            />
          );
        })}
      </GrupoFilas>
    </View>
  );
}

function Detalle({
  clase,
  valores,
  cambiar,
  loQueSeElige,
  alIr,
  alCambiarDeClase,
}: {
  readonly clase: ClaseDeMeta;
  readonly valores: FormularioMeta;
  readonly cambiar: (cambio: Partial<FormularioMeta>) => void;
  readonly loQueSeElige: PropsPantallaEscribirMeta['loQueSeElige'];
  readonly alIr: PropsPantallaEscribirMeta['alIr'];
  readonly alCambiarDeClase?: () => void;
}) {
  const { t } = useTranslation();
  const { titulo, de, cuanto, ventana, hasta, porque } = valores;
  const ventanas = VENTANAS_DE[clase];
  // Las que acaban solas ya tienen su cuánto: las lecturas del plan, los pasos.
  const seEligeCuanto = clase !== 'plan' && clase !== 'predicacion';
  const enVeces = clase === 'personas' || ventana === 'total';
  const deIdea = ({ clave, ...resto }: IdeaDeMeta) => ({
    titulo: t(`metas.ideas.${clave}`),
    ...resto,
  });

  return (
    <>
      <VistaPrevia
        clase={clase}
        valores={valores}
        {...(alCambiarDeClase === undefined ? {} : { alCambiarDeClase })}
      />
      {clase === 'propia' ? (
        <CampoTexto
          etiqueta={t('metas.escribir.queEs')}
          value={titulo}
          onChangeText={(escrito) => cambiar({ titulo: escrito })}
          autoCapitalize="sentences"
        />
      ) : null}
      {clase === 'propia' && titulo.trim() === '' ? (
        <Ideas alElegir={(una) => cambiar(deIdea(una))} />
      ) : null}
      {tieneOrigen(clase) ? (
        <ElegirDeCual
          clase={clase}
          loQueHay={loQueSeElige[clase]}
          valor={de?.id ?? null}
          alElegir={(opcion) => cambiar(alElegirDeCual(valores, opcion))}
          alIr={() => alIr(clase)}
        />
      ) : null}
      {seEligeCuanto ? (
        <Contador
          titulo={t(
            enVeces
              ? 'metas.escribir.cuantasVeces'
              : // Si no se elige cada cuánto, hay que decirlo aquí.
                ventanas.length === 1
                ? 'metas.escribir.cuantosPorSemana'
                : 'metas.escribir.cuantosDias',
          )}
          valor={cuanto}
          maximo={CUANTO_COMO_MUCHO[ventana]}
          alCambiar={(cuantos) => cambiar({ cuanto: cuantos })}
        />
      ) : null}
      {ventanas.length === 1 ? null : (
        <Opciones
          titulo={t('metas.escribir.cadaCuanto')}
          opciones={ventanas.map((una) => ({
            valor: una,
            etiqueta: t(`metas.escribir.ventanas.${una}`),
          }))}
          valor={ventana}
          alElegir={(elegida) => cambiar(alElegir(valores, { ventana: elegida }))}
        />
      )}
      {seEligeCuanto ? (
        <Texto nivel="nota" tono="secundario">
          {t(`metas.escribir.comoVa.${ventana}`)}
        </Texto>
      ) : null}
      {clase === 'propia' && ventana === 'total' ? (
        <CampoFecha
          etiqueta={t('metas.escribir.paraQueDia')}
          opcional
          cuando="porVenir"
          valor={hasta ?? ''}
          alCambiar={(dia) => cambiar({ hasta: dia === '' ? null : dia })}
        />
      ) : null}
      <CampoTexto
        etiqueta={t('metas.escribir.porque')}
        opcional
        ayuda={t('metas.escribir.porqueAyuda')}
        value={porque}
        onChangeText={(escrito) => cambiar({ porque: escrito })}
        multiline
        lineas={2}
        autoCapitalize="sentences"
      />
    </>
  );
}

/** Lo que se está poniendo, dicho entero. El anillo ya está partido en lo que se quiere. */
function VistaPrevia({
  clase,
  valores,
  alCambiarDeClase,
}: {
  readonly clase: ClaseDeMeta;
  readonly valores: FormularioMeta;
  readonly alCambiarDeClase?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { height } = useWindowDimensions();
  const { icono, tono } = ASPECTO_DE_META[clase];
  const conNombre =
    clase === 'propia' && valores.titulo.trim() === ''
      ? { ...valores, titulo: t('metas.escribir.algoTuyo') }
      : valores;
  return (
    <View style={{ alignItems: 'center', gap: espaciado.sm }}>
      <Anillo
        // En un teléfono bajo, lo que importa es lo de debajo.
        lado={height < 620 ? LADO - 24 : LADO}
        hecho={0}
        cuanto={valores.cuanto}
        llego={false}
        tono={tono}
        icono={icono}
      />
      <Texto
        nivel="tituloSecundario"
        serif
        // Quien no la ve oye cómo queda al cambiar algo.
        accessibilityLiveRegion="polite"
        // Que no se quede una palabra sola en el segundo renglón.
        textBreakStrategy="balanced"
        lineBreakStrategyIOS="push-out"
        style={{ textAlign: 'center' }}
      >
        {fraseEntera(t, i18n.language, conNombre)}
      </Texto>
      <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
        {t(`metas.comoSeCuenta.${clase}`)}
      </Texto>
      {alCambiarDeClase === undefined ? null : (
        <Ficha accion etiqueta={t('metas.escribir.otraClase')} alPulsar={alCambiarDeClase} />
      )}
    </View>
  );
}

function Ideas({ alElegir: elegir }: { readonly alElegir: (idea: IdeaDeMeta) => void }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={t('metas.ideas.titulo')} />
      <Fichas>
        {IDEAS_DE_META.map((idea) => (
          <Ficha
            key={idea.clave}
            accion
            etiqueta={t(`metas.ideas.${idea.clave}`)}
            alPulsar={() => elegir(idea)}
          />
        ))}
      </Fichas>
    </View>
  );
}
