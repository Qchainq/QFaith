// Lo que se preparó, junto: para volver a algo sin recorrerlo todo otra vez, o para quien lo
// prefiere así desde el principio.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Texto } from '@shared/components/Texto';
import { referenciaLegible } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import { acompanamientoDe, type Despues, type EstadoPulso } from '../../models/pulso';
import type { PasoDelPulso } from '../../models/recorrido';
import { CambiarOContar } from './CambiarOContar';
import { ParaNoEstarASolas, PorSiQuieresHablar } from './ParaNoEstarASolas';

const ASPECTO: Readonly<
  Record<PasoDelPulso, { readonly icono: NombreIcono; readonly tinte: NombreTinte }>
> = {
  lectura: { icono: 'lectura', tinte: 'azul' },
  reflexion: { icono: 'reflexion', tinte: 'dorado' },
  oracion: { icono: 'oracion', tinte: 'arcilla' },
  accion: { icono: 'hoja', tinte: 'oliva' },
  memorizar: { icono: 'guardado', tinte: 'azul' },
  despues: { icono: 'pulso', tinte: 'dorado' },
};

export interface PropsTodoJunto {
  readonly estado: EstadoPulso;
  readonly despues: Despues | null;
  readonly pasos: readonly PasoDelPulso[];
  /** Lo que contó, o cómo está ahora, pide que haya una persona a mano. */
  readonly conAlguien: boolean;
  readonly alAbrir: (paso: PasoDelPulso) => void;
  readonly alCambiar: () => void;
  readonly alContar?: (() => void) | undefined;
  readonly alHablar: () => void;
  readonly alAbrirMiProceso?: (() => void) | undefined;
}

export function TodoJunto({
  estado,
  despues,
  pasos,
  conAlguien,
  alAbrir,
  alCambiar,
  alContar,
  alHablar,
  alAbrirMiProceso,
}: PropsTodoJunto) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { lectura, memorizar, clavePregunta, clavePaso, sugerirHablarConAlguien } =
    acompanamientoDe(estado);
  const detalles: Readonly<Record<PasoDelPulso, string>> = {
    lectura: referenciaLegible(t, lectura),
    reflexion: t(clavePregunta),
    oracion: t('pulso.todo.oracion'),
    accion: t(clavePaso),
    memorizar: referenciaLegible(t, memorizar),
    despues: t(`pulso.ahora.opciones.${despues ?? 'sinDecir'}`),
  };
  return (
    <Desplazable separacion="lg">
      <Texto style={{ textAlign: 'center' }}>{t(`pulso.todo.${despues ?? 'sinDecir'}`)}</Texto>
      {conAlguien ? (
        <ParaNoEstarASolas alHablar={alHablar} alAbrirMiProceso={alAbrirMiProceso} />
      ) : sugerirHablarConAlguien ? (
        <PorSiQuieresHablar alHablar={alHablar} />
      ) : null}
      <GrupoFilas>
        {pasos.map((paso) => (
          <Fila
            key={paso}
            {...ASPECTO[paso]}
            titulo={t(paso === 'despues' ? 'pulso.ahora.pregunta' : `pulso.etiquetas.${paso}`)}
            detalle={detalles[paso]}
            alPulsar={() => alAbrir(paso)}
          />
        ))}
      </GrupoFilas>
      <View style={{ gap: espaciado.xs }}>
        <CambiarOContar alCambiar={alCambiar} alContar={alContar} />
        <NotaPrivada texto={t('pulso.noEsDiagnostico')} />
      </View>
    </Desplazable>
  );
}
