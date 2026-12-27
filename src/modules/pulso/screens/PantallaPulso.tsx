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
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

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
import { useHayCambios } from '@shared/navigation/salida';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import { acompanamientoDe, ESTADOS_PULSO, type EstadoPulso, type Pulso } from '../models/pulso';

export interface PropsPantallaPulso {
  readonly pulsoDeHoy: Pulso | null;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly cargando?: boolean;
  readonly guardando?: boolean;
  readonly alResponder: (estado: EstadoPulso, nota: string) => void;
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
  pulsoDeHoy,
  cargando = false,
  fallo = null,
  guardando = false,
  alResponder,
  alCambiar,
  editando,
  alDejarDeEditar,
}: PropsPantallaPulso) {
  const { t } = useTranslation();
  const tema = useTema();

  if (cargando) {
    return <PantallaBase titulo={t('pulso.titulo')} mensajeCargando={t('pulso.cargando')} />;
  }

  // Ya respondió y no ha pedido cambiarlo: se muestra el acompañamiento.
  if (pulsoDeHoy !== null && !editando) {
    const acompanamiento = acompanamientoDe(pulsoDeHoy.estado);

    return (
      <PantallaBase titulo={t('pulso.titulo')}>
        <Desplazable separacion="lg">
          <View>
            <Texto nivel="nota" tono="secundario">
              {t('pulso.hoyRespondiste')}
            </Texto>
            <Texto nivel="tituloPrincipal" espiritual>
              {t(`pulso.estados.${pulsoDeHoy.estado}`)}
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
      pulso={pulsoDeHoy}
      fallo={fallo}
      guardando={guardando}
      alResponder={alResponder}
      {...(pulsoDeHoy === null || alDejarDeEditar === undefined ? {} : { alDejarDeEditar })}
    />
  );
}

interface PropsEditorPulso {
  /** Lo que ya respondió hoy, si lo está cambiando. */
  readonly pulso: Pulso | null;
  readonly fallo: string | null;
  readonly guardando: boolean;
  readonly alResponder: (estado: EstadoPulso, nota: string) => void;
  readonly alDejarDeEditar?: () => void;
}

/**
 * Aparte para empezar cada vez con lo guardado: en blanco, corregir el estado se
 * llevaría por delante la nota sin decirlo.
 */
function EditorPulso({ pulso, fallo, guardando, alResponder, alDejarDeEditar }: PropsEditorPulso) {
  const { t } = useTranslation();
  const tema = useTema();

  const [elegido, setElegido] = useState<EstadoPulso | null>(pulso?.estado ?? null);
  const [nota, setNota] = useState(pulso?.nota ?? '');
  // Solo cuenta la nota. Preguntar por haber tocado un estado sería insistir, y
  // esto se puede saltar.
  const sinGuardar = useHayCambios({ nota });

  return (
    <PantallaBase
      titulo={t('pulso.titulo')}
      // Quien venía de ver su respuesta vuelve a ella, no a la portada.
      {...(alDejarDeEditar === undefined ? {} : { alVolver: alDejarDeEditar })}
      sinGuardar={sinGuardar}
      fallo={fallo}
    >
      <Desplazable separacion="lg">
        <View style={{ gap: tema.espaciado.xs }}>
          <Texto nivel="tituloPrincipal" espiritual>
            {t('pulso.pregunta')}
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
          valor={elegido}
          alElegir={setElegido}
        />

        {pulso?.ilegible === true ? (
          // Sin campo: en blanco parecería que no se escribió nada.
          <Aviso texto={t('pulso.ilegible')} />
        ) : (
          <CampoTexto
            etiqueta={t('pulso.campoNota')}
            value={nota}
            onChangeText={setNota}
            multiline
            numberOfLines={4}
          />
        )}

        <Boton
          etiqueta={guardando ? t('pulso.guardando') : t('pulso.guardar')}
          onPress={() => {
            if (elegido !== null) alResponder(elegido, nota);
          }}
          cargando={guardando}
          deshabilitado={elegido === null}
        />

        <Texto nivel="nota" tono="tenue">
          {t('pulso.privacidad')}
        </Texto>
      </Desplazable>
    </PantallaBase>
  );
}
