// La semana, ya en su sitio. Se dice lo que ha quedado, con Dios y los suyos primero, y se deja
// ir: ni aplausos ni una lista de todo lo que hay por hacer.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { Ilustracion } from '@shared/components/Ilustracion';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { diaDeLaSemanaDe } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import type { DeDondeSale, Plan, Propuesta } from '../../use-cases/organizar/planificar';
import { useEstosDias, useRangoDeLaSemana } from './comun';

export interface PropsCierre {
  readonly lunes: string;
  readonly plan: Plan;
  readonly alVerAgenda: () => void;
  readonly alCerrar: () => void;
  readonly alDeshacer: () => Promise<void>;
}

/** Tantas personas se nombran; del resto se dice cuántas. */
const NOMBRES = 3;

interface Resumen {
  readonly clave: string;
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
  readonly titulo: string;
  readonly detalle?: string;
}

export function Cierre({ lunes, plan, alVerAgenda, alCerrar, alDeshacer }: PropsCierre) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const rango = useRangoDeLaSemana();
  const estosDias = useEstosDias();
  const legible = useHoraLegible();
  const { error, enMarcha, intentar } = useIntento();

  const de = (cual: DeDondeSale): readonly Propuesta[] =>
    plan.propuestas.filter((una) => una.de === cual);
  const susDias = (suyas: readonly Propuesta[]): string =>
    estosDias([...new Set(suyas.flatMap(({ dias }) => dias.map(diaDeLaSemanaDe)))]);
  const contar = (cual: string, cuantas: number): string =>
    t(`agenda.organizar.semana.cierre.${cual}`, { count: cuantas });

  const conDios = de('dios').map((una): Resumen => {
    const { hora, titulo, bloque } = una.borrador;
    const dias = susDias([una]);
    return {
      clave: una.clave,
      icono: bloque === 'estudio' ? 'biblia' : 'oracion',
      tinte: 'oliva',
      titulo,
      detalle: hora === null ? dias : `${dias}, ${legible(hora)}`,
    };
  });
  const familia = de('familia');
  const personas = [...new Set(de('persona').flatMap(({ borrador }) => borrador.personas))];
  const ensenanzas = [...new Set(de('ensenanza').map(({ borrador }) => borrador.titulo))];
  // El rato apartado para hacerlas no es otra cosa que hacer.
  const tareas = plan.propuestas.filter(
    ({ de: cual, borrador }) => cual === 'pendiente' && borrador.clase === 'tarea',
  );
  const compromisos = de('compromiso');
  const enumerados =
    personas.length <= NOMBRES + 1
      ? personas
      : [
          ...personas.slice(0, NOMBRES),
          t('agenda.organizar.semana.masPersonas', { count: personas.length - NOMBRES }),
        ];

  const lineas: readonly Resumen[] = [
    ...conDios,
    ...(familia.length === 0
      ? []
      : [
          {
            clave: 'familia',
            icono: 'inicio' as const,
            tinte: 'arcilla' as const,
            titulo: familia[0]?.borrador.titulo ?? '',
            detalle: susDias(familia),
          },
        ]),
    ...(personas.length === 0
      ? []
      : [
          {
            clave: 'personas',
            icono: 'persona' as const,
            tinte: 'marino' as const,
            titulo: enumerar(enumerados, i18n.language),
            detalle: contar('personas', personas.length),
          },
        ]),
    ...ensenanzas.map((titulo) => {
      const suyos = de('ensenanza').filter(({ borrador }) => borrador.titulo === titulo);
      return {
        clave: titulo,
        icono: 'predicacion' as const,
        tinte: 'azul' as const,
        titulo,
        detalle: susDias(suyos),
      };
    }),
    ...(compromisos.length === 0
      ? []
      : [
          {
            clave: 'compromisos',
            icono: 'calendario' as const,
            tinte: 'azul' as const,
            // Pocos se nombran; muchos se cuentan, que ya se han visto.
            ...(compromisos.length > NOMBRES
              ? { titulo: contar('compromisos', compromisos.length) }
              : {
                  titulo: enumerar(
                    compromisos.map(({ borrador }) => borrador.titulo),
                    i18n.language,
                  ),
                  detalle: susDias(compromisos),
                }),
          },
        ]),
    ...(tareas.length === 0
      ? []
      : [
          {
            clave: 'tareas',
            icono: 'tarea' as const,
            tinte: 'dorado' as const,
            titulo: contar('tareas', tareas.length),
          },
        ]),
  ];

  return (
    <PantallaBase
      titulo={t('agenda.organizar.semana.cierre.titulo')}
      descripcion={rango(lunes)}
      forma="clara"
      seCierra
      sinPestanas
      cabeceraSeVa
      volverInactivo={enMarcha}
      alVolver={alCerrar}
      fallo={error}
      pie={
        <>
          <Boton
            icono="calendario"
            etiqueta={t('agenda.organizar.semana.cierre.verAgenda')}
            deshabilitado={enMarcha}
            onPress={alVerAgenda}
          />
          <Boton
            variante="texto"
            etiqueta={t('agenda.organizar.semana.cierre.deshacer')}
            cargando={enMarcha}
            onPress={() => void intentar(alDeshacer, 'errores.guardar')}
          />
        </>
      }
    >
      <Desplazable separacion="lg">
        <View style={{ alignItems: 'center', gap: espaciado.md, paddingTop: espaciado.md }}>
          <Ilustracion icono="amanecer" tinte="dorado" vivo />
          <Texto tono="secundario" style={{ textAlign: 'center', maxWidth: 300 }}>
            {t(
              `agenda.organizar.semana.cierre.${
                lineas.length === 0
                  ? 'sinNada'
                  : conDios.length > 0 && familia.length > 0
                    ? 'loPrimero'
                    : 'texto'
              }`,
            )}
          </Texto>
        </View>
        {lineas.length === 0 ? null : (
          <GrupoFilas>
            {lineas.map(({ clave, ...una }) => (
              <Fila key={clave} {...una} />
            ))}
          </GrupoFilas>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
