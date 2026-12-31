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
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import type { Animo } from '@shared/services/supabase/repositorioLecturaEnGrupo';
import { useTema } from '@shared/theme/ProveedorTema';

import {
  useAvanceAlDia,
  useCambiarAnimo,
  useDecirDelObjetivo,
  useElegirRitmo,
  useLecturasDelGrupo,
  useLoDeUnaLectura,
} from '../hooks/useLecturaEnGrupo';
import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import type { PlanPorDentro } from '../hooks/usePlanes';
import { comoAcabo, diaDeMirarla, dondeVaElGrupo, llegaronA } from '../models/grupo';
import { animoConocido } from '../models/loDelGrupo';
import type { DelGrupo } from '../models/planPropio';
import { semanaDelGrupo, semanaDeLaLectura } from '../use-cases/guiaDelGrupo';
import { MiSitioEnElGrupo } from './HoyDelGrupo';
import { ObjetivoDelGrupo } from './ObjetivoDelGrupo';
import { ElegirAnimo } from './QuienLaHaLeido';

export interface PropsHoyElGrupoLee {
  readonly plan: PlanPorDentro;
  readonly grupo: DelGrupo;
  readonly hoy: string;
  /** La pantalla de la lectura en grupo. */
  readonly alAbrirGrupo: () => void;
}

export function HoyElGrupoLee({ plan, grupo, hoy, alAbrirGrupo }: PropsHoyElGrupoLee) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const frases = useFrasesDelGrupo(hoy);
  const ritmo = useElegirRitmo();
  const animar = useCambiarAnimo();
  const decir = useDecirDelObjetivo();
  // Aquí se marca y se deja un ánimo: llega al grupo ahora, y no cuando toque la copia.
  useAvanceAlDia();

  const { inscripcion, recorrido, delUsuario } = plan;
  const { id: inscripcionId, estado } = inscripcion;
  const lecturas = inscripcion.propio?.lecturas ?? [];
  const donde = dondeVaElGrupo({ ...grupo, lecturas }, hoy);
  const leen = { lecturas, guia: inscripcion.propio?.guia ?? null };
  const grande = frases.enGrande(leen, donde);

  // Al mirarla se pone al día lo que haya cambiado quien la organiza: un descanso, o el final.
  const ficha = useLecturasDelGrupo().datos?.lecturas.find(({ id }) => id === grupo.id) ?? null;
  const cerrada = ficha?.cerrada === true;
  const deHoy = donde.clase === 'hoy' && !cerrada;
  const lo = useLoDeUnaLectura(deHoy ? ficha : null, deHoy ? donde.numero : 1);
  const hanLeido = (deHoy ? (lo.datos?.hanLeido ?? []) : []).filter(({ soyYo }) => !soyYo);

  // Quien la marca aquí deja aquí su ánimo, sin tener que ir a buscar dónde. Sale de lo que hay en
  // el plan: también sin conexión.
  const laDeHoy = deHoy ? delUsuario.find(({ numero }) => numero === donde.numero) : undefined;
  const leida = laDeHoy?.completadoEn ?? null;
  const alElegirAnimo =
    leida === null || !grupo.comparto || estado !== 'active'
      ? null
      : (animo: Animo | null): void =>
          animar.mutate({
            lecturaId: grupo.id,
            inscripcionId,
            numero: laDeHoy?.numero ?? 1,
            leida: diaDe(leida),
            animo,
          });

  const acabo = ficha === null ? donde : dondeVaElGrupo(ficha, diaDeMirarla(ficha, hoy));
  const titulo =
    grande === null || cerrada
      ? t(`planes.grupo.final.${comoAcabo(lecturas, acabo)}.titulo`)
      : grande.lectura;
  const conQuien = ficha === null ? t('planes.grupo.titulo') : frases.conQuien(ficha);
  const rotulo = grande === null || cerrada ? conQuien : grande.cuando;
  const quienes =
    hanLeido.length === 0
      ? null
      : t('planes.grupo.quienes.hoy', {
          count: hanLeido.length,
          nombres: frases.nombres(hanLeido),
        });
  // En uno guiado ya sale con su semana, más abajo.
  const semana =
    ficha === null || cerrada || ficha.guia !== null || donde.clase === 'porEmpezar'
      ? null
      : semanaDelGrupo(
          ficha,
          semanaDeLaLectura(ficha, Math.max(1, llegaronA(donde))),
          i18n.language,
        );
  const descanso = cerrada ? null : (grande?.descanso ?? null);
  const fallo = falloDeLoUltimo(
    [ritmo, 'errores.cambio'],
    [animar, 'errores.cambio'],
    [decir, 'errores.cambio'],
  );
  return (
    <>
      <TarjetaPulsable
        // Quien no la ve oye lo mismo que está escrito: qué toca, y quién la ha leído ya.
        etiqueta={[`${rotulo}: ${titulo}`, quienes, descanso, t('planes.grupo.hoy.ver')]
          .flatMap((algo) => (algo === null ? [] : [algo.replace(/\.$/, '')]))
          .join('. ')}
        separacion="sm"
        relleno="md"
        alPulsar={alAbrirGrupo}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.md - 2 }}>
          <Emblema icono="iglesia" tinte="oliva" />
          <View style={{ flex: 1, gap: 1 }}>
            <Rotulo texto={rotulo} />
            <Texto nivel="subtitulo" serif>
              {titulo}
            </Texto>
            {[quienes, descanso].map((algo) =>
              algo === null ? null : (
                <Texto key={algo} nivel="nota" tono="secundario">
                  {algo}
                </Texto>
              ),
            )}
          </View>
          <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
        </View>
      </TarjetaPulsable>
      {alElegirAnimo === null ? null : (
        <ElegirAnimo
          elegido={animoConocido(laDeHoy?.animo)}
          trabajando={animar.isPending}
          alElegir={alElegirAnimo}
        />
      )}
      {/* Quien va a su ritmo ya lo ha dicho, y aquí está su lectura. Cómo volver, en el grupo. */}
      {cerrada || estado !== 'active' || grupo.aMiRitmo === true ? null : (
        <MiSitioEnElGrupo
          leen={leen}
          donde={donde}
          hoy={hoy}
          mio={{
            actual: recorrido.actual,
            leidas: new Set(
              delUsuario.flatMap(({ numero, completadoEn }) =>
                completadoEn === null ? [] : [numero],
              ),
            ),
          }}
          trabajando={ritmo.isPending}
          alIrConElGrupo={(conElGrupo) => ritmo.mutate({ inscripcionId, conElGrupo })}
          alSeguirAMiRitmo={() => ritmo.mutate({ inscripcionId, conElGrupo: null })}
        />
      )}
      {semana === null || estado !== 'active' ? null : (
        <ObjetivoDelGrupo
          semana={semana}
          hoy={hoy}
          mio={{
            cumplido: (inscripcion.objetivos ?? []).includes(semana.cual),
            comparto: grupo.comparto,
            alMarcar: (cumplido) => {
              if (decir.isPending) return;
              decir.mutate({
                inscripcionId,
                semana: semana.cual,
                cumplido,
                loVeEl: grupo.comparto ? grupo.id : null,
              });
            },
          }}
          hanCumplido={deHoy ? (lo.datos?.hanCumplido ?? []) : []}
        />
      )}
      {fallo === null ? null : (
        <Texto nivel="nota" tono="error" accessibilityLiveRegion="polite">
          {t(fallo)}
        </Texto>
      )}
    </>
  );
}
