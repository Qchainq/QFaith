// «Hoy el grupo lee…», arriba de un plan que viene de una lectura en grupo.
//
// `PantallaUnPlan` le deja el sitio y no sabe nada más: qué lee hoy el grupo, quién la ha
// leído y qué se puede hacer es cosa de esta pieza y de sus hooks.
//
// Lo que lee el grupo sale de lo que hay en el plan: se ve sin conexión y a la primera. Quién la
// ha leído llega después, si llega, y no se echa en falta.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Emblema } from '@shared/components/Emblema';
import { Icono } from '@shared/components/Icono';
import { Rotulo } from '@shared/components/Rotulo';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { mensajeDeFallo } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { useLecturasDelGrupo, useLoDeUnaLectura } from '../hooks/useLecturaEnGrupo';
import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import { useSaltarALectura, type PlanPorDentro } from '../hooks/usePlanes';
import { dondeVaElGrupo } from '../models/grupo';
import type { DelGrupo } from '../models/planPropio';
import { MiSitioEnElGrupo } from './HoyDelGrupo';

export interface PropsHoyElGrupoLee {
  readonly plan: PlanPorDentro;
  readonly grupo: DelGrupo;
  readonly hoy: string;
  /** Abre esa lectura del plan personal. */
  readonly alAbrirLectura: (numero: number) => void;
  /** La pantalla de la lectura en grupo. */
  readonly alAbrirGrupo: () => void;
}

export function HoyElGrupoLee({ plan, grupo, hoy, alAbrirGrupo }: PropsHoyElGrupoLee) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const frases = useFrasesDelGrupo(hoy);
  const saltar = useSaltarALectura();

  const { inscripcion, recorrido, delUsuario } = plan;
  const lecturas = inscripcion.propio?.lecturas ?? [];
  const donde = dondeVaElGrupo({ ...grupo, lecturas }, hoy);
  const grande = frases.enGrande(lecturas, donde);

  // Al mirarla se pone al día lo que haya cambiado quien la organiza: un descanso, o el final.
  const ficha = useLecturasDelGrupo().datos?.lecturas.find(({ id }) => id === grupo.id) ?? null;
  const cerrada = ficha?.cerrada === true;
  const deHoy = donde.clase === 'hoy' && !cerrada;
  const lo = useLoDeUnaLectura(deHoy ? ficha : null, deHoy ? donde.numero : 1);
  const hanLeido = (deHoy ? (lo.datos?.hanLeido ?? []) : []).filter(({ soyYo }) => !soyYo);

  const titulo = grande === null || cerrada ? t('planes.grupo.final.titulo') : grande.lectura;
  const rotulo = ficha === null ? t('planes.grupo.titulo') : frases.conQuien(ficha);
  return (
    <>
      <TarjetaPulsable
        etiqueta={`${titulo}. ${t('planes.grupo.hoy.ver')}`}
        separacion="sm"
        relleno="md"
        alPulsar={alAbrirGrupo}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.md - 2 }}>
          <Emblema icono="iglesia" tinte="oliva" />
          <View style={{ flex: 1, gap: 1 }}>
            <Rotulo texto={grande === null || cerrada ? rotulo : grande.cuando} />
            <Texto nivel="subtitulo" serif>
              {titulo}
            </Texto>
            {hanLeido.length === 0 ? null : (
              <Texto nivel="nota" tono="secundario">
                {t('planes.grupo.quienes.hoy', {
                  count: hanLeido.length,
                  nombres: frases.nombres(hanLeido),
                })}
              </Texto>
            )}
            {grande === null || grande.descanso === null || cerrada ? null : (
              <Texto nivel="nota" tono="secundario">
                {grande.descanso}
              </Texto>
            )}
          </View>
          <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
        </View>
      </TarjetaPulsable>
      {cerrada || inscripcion.estado !== 'active' ? null : (
        <MiSitioEnElGrupo
          lecturas={lecturas}
          donde={donde}
          mio={{
            actual: recorrido.actual,
            leidas: new Set(
              delUsuario.flatMap(({ numero, completadoEn }) =>
                completadoEn === null ? [] : [numero],
              ),
            ),
          }}
          trabajando={saltar.isPending}
          alIrConElGrupo={(numero) => saltar.mutate({ inscripcionId: inscripcion.id, numero })}
        />
      )}
      {saltar.isError ? (
        <Texto nivel="nota" tono="error" accessibilityLiveRegion="polite">
          {t(mensajeDeFallo(saltar.error, 'errores.cambio'))}
        </Texto>
      ) : null}
    </>
  );
}
