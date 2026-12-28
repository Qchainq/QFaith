// A quién se acompaña, quién acompaña, y cómo pedírselo a alguien.
import { useTranslation } from 'react-i18next';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Renglon } from '@shared/components/Renglon';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';

import type { Mentoria, Persona } from '../models/iglesia';
import type { AccionDeIglesia } from '../use-cases/gestionIglesia';

/** Elegir a quién pedírselo. */
export interface EleccionDeAcompanante {
  readonly iglesiaId: string;
  readonly abierta: boolean;
  readonly alAbrir: (abierta: boolean) => void;
  /** `undefined` mientras se pregunta quién hay. */
  readonly personas: readonly Persona[] | undefined;
  readonly sinCargar: CargaFallida | null;
}

export interface PropsAcompanamiento {
  readonly mentorias: readonly Mentoria[];
  readonly usuarioId: string;
  /** `null` si no se está en ninguna iglesia: no hay a quién pedírselo. */
  readonly eleccion: EleccionDeAcompanante | null;
  readonly trabajando: boolean;
  readonly alHacer: (accion: AccionDeIglesia) => void;
}

export function Acompanamiento({
  mentorias,
  usuarioId,
  eleccion,
  trabajando,
  alHacer,
}: PropsAcompanamiento) {
  const { t } = useTranslation();
  const conAlguien = new Set(
    mentorias.filter((una) => una.acompanadoId === usuarioId).map((una) => una.mentorId),
  );
  // Lo que otra persona ha pedido se contesta arriba, en las solicitudes.
  const visibles = mentorias.filter(
    (una) => una.estado === 'active' || una.acompanadoId === usuarioId,
  );
  const libres = eleccion?.personas?.filter((persona) => !conAlguien.has(persona.usuarioId));

  return (
    <Seccion titulo={t('iglesia.mentorias.titulo')} descripcion={t('iglesia.mentorias.aviso')}>
      {visibles.length === 0 ? (
        <Texto nivel="nota" tono="secundario">
          {t('iglesia.mentorias.sinMentorias')}
        </Texto>
      ) : (
        visibles.map((una) => {
          const soyMentor = una.mentorId === usuarioId;
          const terminar = (): void =>
            alHacer({ hacer: 'terminarAcompanamiento', mentoriaId: una.id });
          return (
            <Superficie key={una.id} relleno="md" separacion="xs">
              <Renglon
                icono="perfil"
                titulo={una.nombre ?? t('iglesia.sinNombre')}
                detalle={
                  una.estado === 'pending'
                    ? t('iglesia.mentorias.pedida')
                    : soyMentor
                      ? t('iglesia.mentorias.comoMentor')
                      : t('iglesia.mentorias.comoAcompanado')
                }
              />
              {una.estado === 'pending' ? (
                <Boton
                  variante="texto"
                  etiqueta={t('iglesia.retirarSolicitud')}
                  onPress={terminar}
                  deshabilitado={trabajando}
                />
              ) : (
                <BotonConPregunta
                  etiqueta={t('iglesia.mentorias.terminar')}
                  pregunta={t(
                    soyMentor
                      ? 'iglesia.mentorias.terminarComoMentor'
                      : 'iglesia.mentorias.terminarComoAcompanado',
                  )}
                  confirmar={t('iglesia.mentorias.terminarSi')}
                  alConfirmar={terminar}
                  deshabilitado={trabajando}
                />
              )}
            </Superficie>
          );
        })
      )}

      {eleccion === null ? null : !eleccion.abierta ? (
        <Boton
          variante="secundario"
          etiqueta={t('iglesia.mentorias.pedir')}
          onPress={() => eleccion.alAbrir(true)}
        />
      ) : (
        <>
          <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
            {eleccion.sinCargar !== null
              ? t('iglesia.mentorias.aQuien')
              : libres === undefined
                ? t('comun.cargando')
                : libres.length === 0
                  ? t('iglesia.mentorias.nadie')
                  : t('iglesia.mentorias.aQuien')}
          </Texto>
          <AvisoDeCarga carga={eleccion.sinCargar} />
          {libres === undefined || libres.length === 0 ? null : (
            <GrupoFilas>
              {libres.map((persona) => (
                <Fila
                  key={persona.usuarioId}
                  icono="perfil"
                  titulo={persona.nombre ?? t('iglesia.sinNombre')}
                  detalle={t(`iglesia.roles.${persona.rol}`)}
                  deshabilitada={trabajando}
                  alPulsar={() => {
                    eleccion.alAbrir(false);
                    alHacer({
                      hacer: 'pedirAcompanamiento',
                      iglesiaId: eleccion.iglesiaId,
                      mentorId: persona.usuarioId,
                    });
                  }}
                />
              ))}
            </GrupoFilas>
          )}
          <Boton
            variante="texto"
            etiqueta={t('comun.cancelar')}
            onPress={() => eleccion.alAbrir(false)}
          />
        </>
      )}
    </Seccion>
  );
}
