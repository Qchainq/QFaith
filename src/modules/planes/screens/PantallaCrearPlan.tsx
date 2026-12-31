// «Crear mi plan»: qué se quiere leer, en cuánto tiempo, y así queda. Pantalla pura.
//
// Cuatro toques, contando el de abrirla: con lo primero que se elige ya hay un plan entero, y
// los otros dos pasos solo enseñan lo que ha salido por si se quiere cambiar. Volver al paso de
// antes no pierde nada, y dejarlo a medias tampoco: es un formulario con su borrador.
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { Tramos } from '@shared/components/Tramos';
import { useIntento } from '@shared/errores/fallos';
import { leerHora } from '@shared/services/notificaciones/programacion';
import { esLetraGrande } from '@shared/theme/dimensiones';

import { LibrosParaLeer } from '../components/LibrosParaLeer';
import { ResumenDelPlan } from '../components/ResumenDelPlan';
import { TiempoDelPlan } from '../components/TiempoDelPlan';
import { VistaDelPlan } from '../components/VistaDelPlan';
import { QUE_LEER, type PlanPropio, type QueLeer } from '../models/planPropio';
import { contarCapitulos } from '../models/reparto';
import {
  eleccionDe,
  elLunesQueViene,
  formularioPlanEnBlanco,
  planEnProyecto,
  type FormularioPlan,
} from '../use-cases/crearPlan';

const ICONO: Readonly<Record<QueLeer, NombreIcono>> = {
  biblia: 'biblia',
  nuevo: 'cruz',
  antiguo: 'tablas',
  evangelios: 'luz',
  salmosYProverbios: 'oracion',
  libros: 'biblioteca',
};

/** Elegir libros es parte del primero: no hace el camino más largo para quien no pasa por ahí. */
type Paso = 'que' | 'libros' | 'tiempo' | 'resumen';
const PASO = { que: 1, libros: 1, tiempo: 2, resumen: 3 } as const;
const PASOS = 3;

/** Por dónde se iba, al recuperar lo que se dejó a medias. */
function pasoDe(formulario: FormularioPlan): Paso {
  if (formulario.tipo === null) return 'que';
  if (eleccionDe(formulario) === null) return 'libros';
  return formulario.plazo === null ? 'tiempo' : 'resumen';
}

export interface PropsPantallaCrearPlan {
  readonly hoy: string;
  readonly aMedias?: AMedias<FormularioPlan>;
  readonly avisos: AvisosDelFormulario;
  /** Si es para leerlo con más gente: con quién, junto a cómo queda, y cómo se llama todo. */
  readonly paraElGrupo?: {
    readonly titulo: string;
    readonly conQuien: ReactNode;
    readonly etiqueta: string;
    /** Hacer juntos uno de los planes guiados, en vez de elegir qué leer. */
    readonly alPlanGuiado: () => void;
  };
  readonly alEmpezar: (plan: PlanPropio) => Promise<void>;
  readonly alVolver: () => void;
}

export function PantallaCrearPlan({
  hoy,
  aMedias,
  avisos,
  paraElGrupo,
  alEmpezar,
  alVolver,
}: PropsPantallaCrearPlan) {
  const { t, i18n } = useTranslation();
  const grande = esLetraGrande(useWindowDimensions().fontScale);
  const enGrupo = paraElGrupo !== undefined;
  const context = enGrupo ? 'grupo' : '';
  const formulario = useFormulario<FormularioPlan>({
    partida: formularioPlanEnBlanco(hoy, enGrupo ? elLunesQueViene(hoy) : hoy),
    esNuevo: true,
    // Una tarjeta tocada para mirar no es algo a medias: no merece ni pregunta ni copia.
    loQueCuenta: ({ tipo: _tipo, ...loDemas }) => loDemas,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const [paso, setPaso] = useState<Paso>(() => pasoDe(valores));
  const { error, enMarcha, intentar } = useIntento(valores);

  const eleccion = useMemo(
    () => eleccionDe({ tipo: valores.tipo, libros: valores.libros }),
    [valores.tipo, valores.libros],
  );
  const proyecto = useMemo(
    () => planEnProyecto(t, i18n.language, valores, hoy),
    [t, i18n.language, valores, hoy],
  );
  const empieza = valores.empieza < hoy ? hoy : valores.empieza;
  const aviso = valores.aviso === null ? null : leerHora(valores.aviso);

  const elegir = (tipo: QueLeer): void => {
    // Un tiempo pensado para otra cosa no vale para esta: «30 días» de los Evangelios serían
    // cuarenta capítulos al día de toda la Biblia.
    if (tipo !== valores.tipo) cambiar({ tipo, plazo: null });
    setPaso(tipo === 'libros' ? 'libros' : 'tiempo');
  };
  const atras: Readonly<Record<Paso, () => void>> = {
    que: alVolver,
    libros: () => setPaso('que'),
    tiempo: () => setPaso(valores.tipo === 'libros' ? 'libros' : 'que'),
    resumen: () => setPaso('tiempo'),
  };

  const empezar = () =>
    intentar(async () => {
      if (proyecto === null) return;
      await alEmpezar({ ...proyecto.plan, aviso });
      await descartar();
    }, 'errores.guardar');

  const titulo = {
    que: t('planes.propio.crear.que', { context }),
    libros: t('planes.propio.crear.queLibros'),
    tiempo: t('planes.propio.crear.tiempo'),
    resumen: paraElGrupo?.titulo ?? t('planes.propio.crear.asiQueda'),
  }[paso];
  const enQuePaso = t('planes.propio.crear.paso', { paso: PASO[paso], total: PASOS });
  const loQueFalta =
    paso === 'libros'
      ? eleccion === null
        ? t('planes.propio.crear.ningunLibro', { context })
        : null
      : proyecto === null
        ? t(
            valores.dias.length === 0
              ? 'planes.propio.crear.sinDias'
              : 'planes.propio.crear.fechaImposible',
          )
        : paso === 'resumen' && valores.aviso !== null && aviso === null
          ? t('recordatorio.errores.hora')
          : null;

  const vista =
    paso === 'tiempo' && proyecto !== null ? (
      <VistaDelPlan
        propuesta={proyecto.propuesta}
        dias={valores.dias}
        hoy={hoy}
        enGrupo={enGrupo}
      />
    ) : null;

  const queLeer = (
    <GrupoFilas>
      {QUE_LEER.map((tipo) => (
        <Fila
          key={tipo}
          icono={ICONO[tipo]}
          tinte="oliva"
          titulo={t(
            tipo === 'libros' ? 'planes.propio.crear.elegirLibros' : `planes.queLeer.${tipo}`,
          )}
          detalle={t(`planes.propio.crear.detalle.${tipo}`)}
          alPulsar={() => elegir(tipo)}
        />
      ))}
    </GrupoFilas>
  );

  return (
    <PantallaBase
      titulo={titulo}
      forma="clara"
      descripcion={enQuePaso}
      // Con la letra grande, entre el título y lo de abajo no quedaba dónde elegir.
      cabeceraSeVa={grande}
      bajoElTitulo={
        <Tramos etiqueta={enQuePaso} total={PASOS} hechos={PASO[paso] - 1} actual={PASO[paso]} />
      }
      seCierra={paso === 'que'}
      sinPestanas
      alVolver={atras[paso]}
      // Solo se sale de verdad desde el primero. De los demás se vuelve al de antes.
      sinGuardar={paso === 'que' && sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      pie={
        paso === 'que' ? undefined : (
          <>
            {loQueFalta !== null ? (
              <Texto
                nivel="nota"
                tono="secundario"
                accessibilityLiveRegion="polite"
                style={{ textAlign: 'center' }}
              >
                {loQueFalta}
              </Texto>
            ) : paso === 'libros' ? (
              <Texto nivel="boton" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
                {[
                  t('biblia.cuantosLibros', { count: eleccion?.libros.length ?? 0 }),
                  t('planes.propio.crear.capitulos', {
                    count: contarCapitulos(eleccion?.libros ?? []),
                  }),
                ].join(' · ')}
              </Texto>
            ) : grande ? null : (
              vista
            )}
            <Boton
              etiqueta={
                paso !== 'resumen'
                  ? t('planes.propio.crear.continuar')
                  : (paraElGrupo?.etiqueta ?? t('planes.propio.crear.empezar'))
              }
              deshabilitado={loQueFalta !== null}
              cargando={enMarcha}
              onPress={() => {
                if (paso === 'resumen') void empezar();
                else setPaso(paso === 'libros' ? 'tiempo' : 'resumen');
              }}
            />
          </>
        )
      }
    >
      {/* Con la clave: cada paso empieza por arriba. */}
      <Desplazable key={paso} separacion="lg">
        {/* Aquí casi todo se elige: «lo que estabas escribiendo» no sería verdad. */}
        <AvisoDeBorrador formulario={formulario} recuperado={t('planes.propio.crear.seguimos')} />
        {paso === 'que' ? (
          paraElGrupo === undefined ? (
            queLeer
          ) : (
            <>
              <GrupoFilas>
                <Fila
                  icono="brote"
                  tinte="dorado"
                  titulo={t('planes.grupo.proponer.guiado')}
                  detalle={t('planes.grupo.proponer.guiadoDetalle')}
                  alPulsar={paraElGrupo.alPlanGuiado}
                />
              </GrupoFilas>
              <Seccion titulo={t('planes.grupo.proponer.oLoQueQuieran')}>{queLeer}</Seccion>
            </>
          )
        ) : paso === 'libros' ? (
          <LibrosParaLeer
            elegidos={valores.libros}
            alElegir={(libros) => cambiar({ libros, plazo: null })}
          />
        ) : paso === 'tiempo' && eleccion !== null ? (
          <>
            <TiempoDelPlan
              // Otra cosa que leer, otros tiempos: lo que se tenía abierto era de la de antes.
              key={eleccion.libros.join()}
              eleccion={eleccion}
              plazo={valores.plazo}
              orden={valores.orden}
              dias={valores.dias}
              empieza={empieza}
              hoy={hoy}
              proyecto={proyecto}
              enGrupo={enGrupo}
              alElegir={(plazo) => cambiar({ plazo })}
              alElegirDias={(dias) => cambiar({ dias })}
            />
            {grande ? vista : null}
          </>
        ) : (
          <>
            {paraElGrupo?.conQuien}
            <ResumenDelPlan
              valores={valores}
              cambiar={cambiar}
              proyecto={proyecto}
              hoy={hoy}
              avisos={avisos}
              enGrupo={enGrupo}
            />
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
