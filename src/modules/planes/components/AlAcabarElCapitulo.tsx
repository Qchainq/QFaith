// Lo que hay al final de un capítulo de la lectura de un plan: darlo por leído y seguir con el
// que viene, o terminar. Se ve en la Biblia, pero marca el plan.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Icono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { conSuNumero, tituloDeCapitulo } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { useAlternarLectura } from '../hooks/useAlternarLectura';
import { useMarcarPasaje, usePlanPorDentro } from '../hooks/usePlanes';
import { claveDeDia } from '../models/plan';
import {
  estaLeida,
  laQueSigue,
  type LecturaDelCapitulo,
  type Parada,
} from '../use-cases/lecturaDelCapitulo';

export interface PropsAlAcabarElCapitulo {
  readonly lectura: LecturaDelCapitulo;
  readonly hoy: string;
  /** Lo deja leído también en la Biblia. */
  readonly alDarPorLeido: () => Promise<void>;
  readonly alSeguir: (parada: Parada) => void;
  /** Se acabó la lectura: de vuelta al plan, o a su día si es uno guiado. */
  readonly alAcabar: () => void;
}

export function AlAcabarElCapitulo({
  lectura,
  hoy,
  alDarPorLeido,
  alSeguir,
  alAcabar,
}: PropsAlAcabarElCapitulo) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { inscripcionId, numero, parada, deHoy, leida, guiada } = lectura;
  const { datos } = usePlanPorDentro(inscripcionId, hoy);
  const marcar = useMarcarPasaje();
  const completar = useAlternarLectura();
  const { error, enMarcha, intentar } = useIntento();

  const hechos = datos?.delUsuario.find((dia) => dia.numero === numero)?.hechos ?? [];
  const yaEstaba = leida || estaLeida(parada, hechos);
  const siguiente = laQueSigue(lectura, hechos);

  const etiqueta = (): string => {
    if (siguiente !== null) {
      const capitulo = conSuNumero(tituloDeCapitulo(t, siguiente));
      return t(yaEstaba ? 'planes.enLaBiblia.seguir' : 'planes.enLaBiblia.leidoYSeguir', {
        capitulo,
      });
    }
    if (guiada) {
      return t(yaEstaba ? 'planes.enLaBiblia.volverAlDia' : 'planes.enLaBiblia.leidoYVolver');
    }
    if (leida) return t('planes.enLaBiblia.volver');
    return t(deHoy ? 'planes.enLaBiblia.terminarHoy' : 'planes.enLaBiblia.terminar');
  };

  const seguir = async (): Promise<void> => {
    const salio = await intentar(async () => {
      if (leida) return;
      // Primero en la Biblia: si falla lo del plan, volver a pulsar no lo apunta dos veces.
      if (!yaEstaba) await alDarPorLeido();
      if (siguiente === null && !guiada) {
        await completar.mutateAsync({ clave: claveDeDia(inscripcionId, numero), leida: false });
      } else if (!yaEstaba) {
        for (const pasaje of parada.claves) {
          await marcar.mutateAsync({ inscripcionId, numero, pasaje, leido: true });
        }
      }
    }, 'errores.cambio');
    if (!salio) return;
    if (siguiente === null) alAcabar();
    else alSeguir(siguiente);
  };

  return (
    <View style={{ gap: espaciado.sm }}>
      {yaEstaba ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: espaciado.xs,
          }}
        >
          <Icono nombre="hecho" color={colores.exito} tamano={16} />
          <Texto nivel="nota" tono="secundario">
            {t('planes.enLaBiblia.yaLeido')}
          </Texto>
        </View>
      ) : null}
      <Boton
        // Del color de los planes: lo que marca es el plan.
        color="oliva"
        etiqueta={etiqueta()}
        cargando={enMarcha}
        onPress={() => void seguir()}
      />
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
    </View>
  );
}
