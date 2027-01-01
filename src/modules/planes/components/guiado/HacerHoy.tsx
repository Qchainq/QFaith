// La acción de un día: qué se propone hacer, y decir si se hace. Va dentro de una tarjeta. Nada de
// ello es obligatorio, y de no haberla hecho no se dice nada (invariante 12).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { DiaGuiado, Practica, SitioDeLaAccion } from '../../models/guia';

export interface PropsHacerHoy {
  readonly guia: Pick<DiaGuiado, 'accion' | 'abre' | 'cuidado'>;
  readonly practica: Practica | null;
  readonly ocupado: boolean;
  /** Con `null` se vuelve a dejar sin decir. Sin ello, solo se lee: es de una vuelta anterior. */
  readonly alPoner?: ((practica: Practica | null) => void) | undefined;
  /** La lleva a la agenda, como una tarea. */
  readonly alApuntar?: (() => void) | undefined;
  readonly alAbrirSitio?: ((sitio: SitioDeLaAccion) => void) | undefined;
}

export function HacerHoy({
  guia: { accion, abre, cuidado },
  practica,
  ocupado,
  alPoner,
  alApuntar,
  alAbrirSitio,
}: PropsHacerHoy) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  // De esta no queda rastro: ni en la agenda ni en el plan (`CuidadoDelDia`).
  const sinRastro = cuidado === 'reserva';
  // Ir a la agenda y apuntarlo en ella es lo mismo.
  const sitio = abre === 'agenda' && alApuntar !== undefined ? null : abre;
  const conSitio = sitio !== null && alAbrirSitio !== undefined;
  const conAgenda = alApuntar !== undefined && practica !== 'hecha';
  const dicho =
    practica === 'hecha' ? 'laHiciste' : practica === 'propuesta' ? 'teLaPropones' : null;
  return (
    <View style={{ gap: espaciado.md }}>
      <Texto nivel="lectura">{accion}</Texto>
      {sinRastro || alPoner === undefined ? null : (
        <View style={{ gap: espaciado.sm }}>
          <Fichas>
            {(['propuesta', 'hecha'] as const).map((cual) => (
              <Ficha
                key={cual}
                etiqueta={t(`planes.guiado.practica.${cual}`)}
                {...(cual === 'hecha' ? { icono: 'hecho' as const } : {})}
                elegida={practica === cual}
                deshabilitada={ocupado}
                alPulsar={() => alPoner(practica === cual ? null : cual)}
              />
            ))}
          </Fichas>
          {dicho === null ? null : (
            <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
              {t(`planes.guiado.practica.${dicho}`)}
            </Texto>
          )}
        </View>
      )}
      {sinRastro || (!conAgenda && !conSitio) ? null : (
        <Fichas>
          {!conAgenda ? null : (
            <Ficha
              accion
              icono="calendario"
              etiqueta={t('planes.guiado.practica.agenda')}
              alPulsar={() => {
                // Ponerlo en la agenda ya es proponérselo.
                if (practica !== 'propuesta') alPoner?.('propuesta');
                alApuntar();
              }}
            />
          )}
          {!conSitio ? null : (
            <Ficha
              accion
              icono="seguir"
              etiqueta={t(`planes.guiado.abre.${sitio}`)}
              alPulsar={() => alAbrirSitio(sitio)}
            />
          )}
        </Fichas>
      )}
    </View>
  );
}
