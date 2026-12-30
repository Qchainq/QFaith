// Una por dentro, para ir preparándola: cuándo es, qué falta y lo que se va a decir.
//
// Los pasos se marcan y se corrigen aquí mismo, y se guardan solos.
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { diasEntre } from '@modules/agenda/models/repeticion';
import { FilasDePasajes } from '@modules/biblia/components/FilasDePasajes';
import { Aviso } from '@shared/components/Aviso';
import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { HojaInferior } from '@shared/components/HojaInferior';
import { ListaPorMarcar } from '@shared/components/ListaPorMarcar';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import { antelacionLegible } from '@shared/services/contenido/agenda';
import type { Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { useCuando } from '../components/cuando';
import { useLoQueFalta } from '../components/loQueFalta';
import { TextoDelBosquejo } from '../components/TextoDelBosquejo';
import { usePasosQueSeGuardan } from '../hooks/usePasosQueSeGuardan';
import type { Predicacion } from '../models/predicacion';
import { yaSeDio } from '../use-cases/gestionPredicaciones';
import type { CambioDePasos, Pasos } from '../use-cases/pasos';

/** Más lejos, contar los días no ayuda: ya se ve la fecha. */
const SE_CUENTAN = 30;

export interface PropsPantallaPreparar {
  readonly predicacion: Predicacion;
  readonly ahora: Date;
  /** Se acaba de sacar de otra: se dice, porque se parecen mucho. */
  readonly recienSacada?: boolean;
  /** Mientras se copia o se elimina. */
  readonly trabajando?: boolean;
  readonly alGuardarPasos: (cambio: CambioDePasos) => Promise<Pasos>;
  /** Al abrirse y cada vez que cambia si hay algo que se perdería al salir. */
  readonly alTocar?: (sinGuardar: boolean) => void;
  readonly alEditar: () => void;
  readonly alLeerBosquejo: () => void;
  readonly alUsarOtraVez: () => Promise<void>;
  readonly alEliminar: () => Promise<void>;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaPreparar({
  predicacion,
  ahora,
  recienSacada = false,
  trabajando = false,
  alGuardarPasos,
  alTocar,
  alEditar,
  alLeerBosquejo,
  alUsarOtraVez,
  alEliminar,
  alLeer,
  alVolver,
}: PropsPantallaPreparar) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { titulo, clase, fecha, lugar, pasajes, aviso, idea, bosquejo } = predicacion;
  const hoy = diaDe(ahora.toISOString());
  const cuando = useCuando(hoy)(predicacion);
  const dada = yaSeDio(predicacion, ahora);
  const { error, intentar } = useIntento();
  const [eliminando, setEliminando] = useState(false);

  const enPantalla = usePasosQueSeGuardan(predicacion.pasos, alGuardarPasos);
  const { pasos, sinGuardar, asentar } = enPantalla;
  const loQueFalta = useLoQueFalta()(pasos.filter(({ texto }) => texto.trim() !== ''));
  useEffect(() => alTocar?.(sinGuardar), [alTocar, sinGuardar]);

  // Tocar dos veces mientras se guarda no puede abrir lo mismo dos veces.
  const yendose = useRef(false);
  /** Lo que se estuviera escribiendo en un paso se guarda antes de irse a otro sitio. */
  const trasLosPasos = (seguir: () => void): void => {
    if (yendose.current) return;
    yendose.current = true;
    void asentar().then((aSalvo) => {
      yendose.current = false;
      if (aSalvo) seguir();
    });
  };

  const faltan = fecha === null || dada ? 0 : diasEntre(hoy, fecha);
  const cuantoFalta = dada
    ? t('predicaciones.yaLaDiste')
    : faltan > 1 && faltan <= SE_CUENTAN
      ? t('predicaciones.dentroDe', { count: faltan })
      : null;
  const escribir = (nombre: string) => ({
    icono: 'editar' as const,
    etiqueta: t('predicaciones.escribir'),
    nombre,
    alPulsar: () => trasLosPasos(alEditar),
  });
  const usarOtraVez = (): void =>
    trasLosPasos(() => {
      if (!trabajando) void intentar(alUsarOtraVez, 'errores.cambio');
    });

  return (
    <PantallaBase
      titulo={titulo}
      descripcion={t(`predicaciones.clases.${clase}`)}
      alVolver={() => trasLosPasos(alVolver)}
      volverInactivo={trabajando}
      sinGuardar={sinGuardar}
      alDescartar={enPantalla.descartar}
      fallo={enPantalla.error ?? error}
      botones={[
        // Al ir a darla se abre de un toque, sin buscarlo más abajo.
        ...(bosquejo === ''
          ? []
          : [
              {
                icono: 'lectura' as const,
                etiqueta: t('predicaciones.bosquejo.leerSolo'),
                alPulsar: () => trasLosPasos(alLeerBosquejo),
              },
            ]),
        {
          icono: 'editar',
          etiqueta: t('predicaciones.editar'),
          alPulsar: () => trasLosPasos(alEditar),
          inactivo: trabajando,
        },
      ]}
      menu={[
        {
          icono: 'repetir',
          etiqueta: t('predicaciones.otraVez.accion'),
          alPulsar: usarOtraVez,
        },
        {
          icono: 'papelera',
          etiqueta: t('predicaciones.eliminar.accion'),
          destructivo: true,
          alPulsar: () => setEliminando(true),
        },
      ]}
      sinPestanas={eliminando}
      pie={
        eliminando ? (
          <HojaInferior
            titulo={t('predicaciones.eliminar.pregunta')}
            alCerrar={() => {
              if (!trabajando) setEliminando(false);
            }}
          >
            <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
              {t('predicaciones.eliminar.ayuda')}
            </Texto>
            <Boton
              variante="secundario"
              destructivo
              etiqueta={t('predicaciones.eliminar.accion')}
              cargando={trabajando}
              onPress={() =>
                void intentar(alEliminar, 'errores.eliminar').then((bien) => {
                  // La hoja taparía el aviso.
                  if (!bien) setEliminando(false);
                })
              }
            />
          </HojaInferior>
        ) : undefined
      }
    >
      <Desplazable separacion="ml">
        {recienSacada ? <Aviso clase="hecho" texto={t('predicaciones.otraVez.hecha')} /> : null}

        <GrupoFilas>
          <Fila
            icono="calendario"
            titulo={cuando ?? t('predicaciones.grupos.sinFecha')}
            {...(cuantoFalta === null ? {} : { detalle: cuantoFalta })}
          />
          {lugar === '' ? null : <Fila icono="lugar" titulo={lugar} />}
          {aviso === null || dada ? null : (
            <Fila
              icono="notificaciones"
              titulo={t('agenda.escribir.avisoDe', { cuando: antelacionLegible(t, aviso) })}
            />
          )}
        </GrupoFilas>

        {dada ? (
          <Boton
            variante="secundario"
            icono="repetir"
            etiqueta={t('predicaciones.otraVez.accion')}
            deshabilitado={trabajando}
            onPress={usarOtraVez}
          />
        ) : null}

        {pasajes.length === 0 ? null : (
          <Seccion titulo={t('predicaciones.pasajes')}>
            <FilasDePasajes pasajes={pasajes} alLeer={alLeer} />
          </Seccion>
        )}

        <Seccion titulo={t('predicaciones.pasos.titulo')}>
          <Superficie separacion="sm" relleno="md">
            {loQueFalta === null ? null : (
              <View style={{ gap: espaciado.sm }}>
                <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
                  {loQueFalta.texto}
                </Texto>
                <BarraDeProgreso
                  etiqueta={t('predicaciones.pasos.deCual', { titulo })}
                  parte={loQueFalta.parte}
                />
              </View>
            )}
            <ListaPorMarcar
              pasos={pasos}
              alCambiar={enPantalla.alCambiar}
              alTerminar={() => void asentar()}
              campo={t('predicaciones.pasos.uno')}
              anadir={t('predicaciones.pasos.anadir')}
              quitar={(texto) => t('predicaciones.pasos.quitar', { texto })}
              noCabe={t('predicaciones.pasos.noCabe')}
            />
            {sinGuardar ? (
              <Boton
                variante="texto"
                etiqueta={t('comun.reintentar')}
                onPress={() => void asentar()}
              />
            ) : null}
          </Superficie>
        </Seccion>

        <Seccion
          titulo={t('predicaciones.idea.titulo')}
          {...(idea === '' ? { accion: escribir(t('predicaciones.idea.escribir')) } : {})}
        >
          {idea === '' ? (
            <CajaPunteada texto={t('predicaciones.idea.ayuda')} />
          ) : (
            <Superficie>
              <Texto nivel="lectura" serif selectable>
                {idea}
              </Texto>
            </Superficie>
          )}
        </Seccion>

        <Seccion
          titulo={t('predicaciones.bosquejo.titulo')}
          accion={
            bosquejo === ''
              ? escribir(t('predicaciones.bosquejo.escribir'))
              : {
                  icono: 'lectura',
                  etiqueta: t('predicaciones.bosquejo.leer'),
                  nombre: t('predicaciones.bosquejo.leerSolo'),
                  alPulsar: () => trasLosPasos(alLeerBosquejo),
                }
          }
        >
          {bosquejo === '' ? (
            <CajaPunteada texto={t('predicaciones.bosquejo.ayuda')} />
          ) : (
            <Superficie>
              <TextoDelBosquejo bosquejo={bosquejo} />
            </Superficie>
          )}
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}
