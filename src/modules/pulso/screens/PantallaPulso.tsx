// Pulso Espiritual. Pantalla pura.
//
// Tres cosas de esta pantalla son decisiones, no estética:
//
//   · **«Puedes saltarlo. No pasa nada.»** está desde el primer momento. Una
//     pregunta diaria que uno siente que debe contestar deja de ser una
//     pregunta y se convierte en una obligación.
//   · **Ningún estado se pinta como malo.** Todos son fichas iguales. Sin
//     colores de alarma, sin caras, sin orden de mejor a peor.
//   · **No hay racha ni historial de estados en portada.** Ver «llevas cuatro
//     días triste» no ayuda a nadie a estar mejor.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Emblema } from '@shared/components/Emblema';
import type { NombreIcono } from '@shared/components/Icono';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import {
  acompanamientoDe,
  ESTADOS_PULSO,
  type EstadoPulso,
  type FormularioPulso,
  type Pulso,
} from '../models/pulso';

export interface PropsPantallaPulso {
  /** Lo respondido el día que se mira. */
  readonly pulso: Pulso | null;
  /** El día, si no es hoy: lo que se dejó a medias anoche es de anoche. */
  readonly otroDia?: string | null;
  readonly cargando?: boolean;
  readonly guardando?: boolean;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioPulso>;
  readonly alResponder: (estado: EstadoPulso, nota: string) => Promise<void>;
  readonly alCambiar: () => void;
  /** Fuerza el editor aunque ya haya respuesta, al pulsar «cambiar». */
  readonly editando: boolean;
  /** Sin responder, al cambiar de idea. */
  readonly alDejarDeEditar?: () => void;
}

/** Las cuatro cosas que se preparan, en el orden en que se leen. */
const PARTES: readonly {
  readonly parte: 'lectura' | 'reflexion' | 'oracion' | 'accion';
  readonly clave: 'claveLectura' | 'claveReflexion' | 'claveOracion' | 'claveAccion';
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
}[] = [
  { parte: 'lectura', clave: 'claveLectura', icono: 'lectura', tinte: 'acento' },
  { parte: 'reflexion', clave: 'claveReflexion', icono: 'reflexion', tinte: 'dorado' },
  { parte: 'oracion', clave: 'claveOracion', icono: 'oracion', tinte: 'acento' },
  { parte: 'accion', clave: 'claveAccion', icono: 'accion', tinte: 'oliva' },
];

export function PantallaPulso({
  pulso,
  otroDia = null,
  cargando = false,
  guardando = false,
  aMedias,
  alResponder,
  alCambiar,
  editando,
  alDejarDeEditar,
}: PropsPantallaPulso) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();

  if (cargando) {
    return <PantallaBase titulo={t('pulso.titulo')} mensajeCargando={t('pulso.cargando')} />;
  }

  // Ya respondió y no ha pedido cambiarlo: se muestra el acompañamiento.
  if (pulso !== null && !editando) {
    const acompanamiento = acompanamientoDe(pulso.estado);

    return (
      <PantallaBase titulo={t('pulso.titulo')}>
        <Desplazable separacion="lg">
          <View>
            {otroDia === null ? null : (
              <Texto nivel="nota" tono="tenue">
                {legible(otroDia)}
              </Texto>
            )}
            <Texto nivel="nota" tono="secundario">
              {t(otroDia === null ? 'pulso.hoyRespondiste' : 'pulso.eseDiaRespondiste')}
            </Texto>
            <Texto nivel="tituloPrincipal" espiritual>
              {t(`pulso.estados.${pulso.estado}`)}
            </Texto>
          </View>

          <Superficie separacion="lg">
            {PARTES.map(({ parte, clave, icono, tinte }) => (
              <View key={parte} style={{ flexDirection: 'row', gap: tema.espaciado.md }}>
                <Emblema icono={icono} tinte={tinte} tamano="pequeno" />
                <View style={{ flex: 1 }}>
                  <Texto nivel="etiqueta" tono="tenue">
                    {t(`pulso.etiquetas.${parte}`)}
                  </Texto>
                  <Texto nivel="texto">{t(acompanamiento[clave])}</Texto>
                </View>
              </View>
            ))}
          </Superficie>

          {/* Sugerencia tranquila, sin alarma y sin diagnóstico. No es Modo
              Crisis: eso lo decide el servicio de IA sobre lo que alguien
              escribe, no sobre un botón que pulsó. */}
          {acompanamiento.sugerirHablarConAlguien ? (
            <Texto nivel="nota" tono="secundario">
              {t('pulso.hablarConAlguien')}
            </Texto>
          ) : null}

          <Boton variante="secundario" etiqueta={t('pulso.cambiar')} onPress={alCambiar} />

          <Texto nivel="nota" tono="tenue">
            {t('pulso.privacidad')}
          </Texto>
        </Desplazable>
      </PantallaBase>
    );
  }

  return (
    <EditorPulso
      pulso={pulso}
      otroDia={otroDia}
      guardando={guardando}
      aMedias={aMedias}
      alResponder={alResponder}
      {...(pulso === null || alDejarDeEditar === undefined ? {} : { alDejarDeEditar })}
    />
  );
}

interface PropsEditorPulso {
  /** Lo que ya respondió, si lo está cambiando. */
  readonly pulso: Pulso | null;
  readonly otroDia: string | null;
  readonly guardando: boolean;
  readonly aMedias: AMedias<FormularioPulso> | undefined;
  readonly alResponder: (estado: EstadoPulso, nota: string) => Promise<void>;
  readonly alDejarDeEditar?: () => void;
}

/**
 * Aparte para empezar cada vez con lo guardado: en blanco, corregir el estado se
 * llevaría por delante la nota sin decirlo.
 */
function EditorPulso({
  pulso,
  otroDia,
  guardando,
  aMedias,
  alResponder,
  alDejarDeEditar,
}: PropsEditorPulso) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();

  const formulario = useFormulario<FormularioPulso>({
    partida: { estado: pulso?.estado ?? null, nota: pulso?.nota ?? '' },
    // Hasta en blanco se compara con lo que haya: hoy se pudo responder también en
    // otro teléfono.
    esNuevo: false,
    // Solo cuenta la nota. Preguntar por haber tocado un estado, o invitar luego a
    // terminarlo, sería insistir, y esto se puede saltar.
    loQueCuenta: ({ nota }) => nota,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { estado, nota } = valores;
  const { error, intentar } = useIntento();
  // Sin campo: en blanco parecería que no se escribió nada.
  const sinCampo = pulso?.ilegible === true;

  const guardar = (elegido: EstadoPulso) =>
    intentar(async () => {
      await alResponder(elegido, sinCampo ? '' : nota);
      if (!sinCampo) await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t('pulso.titulo')}
      // Quien venía de ver su respuesta vuelve a ella, no a la portada.
      {...(alDejarDeEditar === undefined ? {} : { alVolver: alDejarDeEditar })}
      sinGuardar={sinGuardar && !sinCampo}
      alDescartar={() => void descartar()}
      fallo={error}
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} sinCampo={sinCampo ? nota : undefined} />
        <View style={{ gap: tema.espaciado.xs }}>
          {otroDia === null ? null : (
            <Texto nivel="nota" tono="tenue">
              {legible(otroDia)}
            </Texto>
          )}
          <Texto nivel="tituloPrincipal" espiritual>
            {t(otroDia === null ? 'pulso.pregunta' : 'pulso.preguntaDeOtroDia')}
          </Texto>
          {/* Lo primero que se lee después de la pregunta. */}
          <Texto nivel="texto" tono="secundario">
            {t('pulso.opcional')}
          </Texto>
        </View>

        {/* Todas iguales: ninguna es mejor ni peor que otra. */}
        <Opciones<EstadoPulso | null>
          opciones={ESTADOS_PULSO.map((valor) => ({
            valor,
            etiqueta: t(`pulso.estados.${valor}`),
          }))}
          valor={estado}
          alElegir={(elegido) => cambiar({ estado: elegido })}
        />

        {sinCampo ? (
          <Aviso texto={t('pulso.ilegible')} />
        ) : (
          <CampoTexto
            etiqueta={t('pulso.campoNota')}
            value={nota}
            onChangeText={(escrito) => cambiar({ nota: escrito })}
            multiline
            numberOfLines={4}
          />
        )}

        <Boton
          etiqueta={guardando ? t('pulso.guardando') : t('pulso.guardar')}
          onPress={() => {
            if (estado !== null) void guardar(estado);
          }}
          cargando={guardando}
          deshabilitado={estado === null}
        />

        <Texto nivel="nota" tono="tenue">
          {t('pulso.privacidad')}
        </Texto>
      </Desplazable>
    </PantallaBase>
  );
}
