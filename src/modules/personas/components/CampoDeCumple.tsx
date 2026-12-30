// El día de un cumpleaños: el mes y el día, y nada más. Un calendario obligaría a pasar por
// un año, y para felicitar a alguien no hace falta saber cuántos cumple.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { Opciones } from '@shared/components/Opciones';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import { cumpleLegible } from '@shared/services/contenido/enPalabras';

import { cumpleDe, diasDelMes, type FormularioPersona } from '../models/persona';

type MesYDia = Pick<FormularioPersona, 'mes' | 'dia'>;

const MESES = Array.from({ length: 12 }, (_, i) => i + 1);

export interface PropsCampoDeCumple extends MesYDia {
  readonly alCambiar: (cumple: MesYDia) => void;
}

/** Va en un `GrupoFilas`, como cualquier `FilaDesplegable`. */
export function CampoDeCumple({ mes, dia, alCambiar }: PropsCampoDeCumple) {
  const { t, i18n } = useTranslation();
  const [abierto, setAbierto] = useState(false);
  const { nombreDelMes } = escrituraDelCalendario(i18n.language);
  const cumple = cumpleDe({ mes, dia });

  return (
    <FilaDesplegable
      icono="servicio"
      nombre={t('personas.escribir.cumple')}
      valor={
        cumple !== null
          ? cumpleLegible(cumple, i18n.language)
          : mes === null
            ? t('personas.escribir.sinCumple')
            : t('personas.escribir.faltaElDia', { mes: nombreDelMes(mes) })
      }
      vacia={mes === null}
      abierta={abierto}
      alAlternar={() => setAbierto(!abierto)}
    >
      <Opciones<number | null>
        titulo={t('personas.escribir.mes')}
        opciones={MESES.map((valor) => ({ valor, etiqueta: nombreDelMes(valor) }))}
        valor={mes}
        alElegir={(elegido) =>
          alCambiar({
            mes: elegido,
            // El 31 de enero, al pasar a febrero, sería un día que no existe.
            dia: elegido === null || dia === null ? dia : Math.min(dia, diasDelMes(elegido)),
          })
        }
      />
      {mes === null ? null : (
        <>
          <Opciones<number | null>
            titulo={t('personas.escribir.dia')}
            opciones={Array.from({ length: diasDelMes(mes) }, (_, i) => ({
              valor: i + 1,
              etiqueta: String(i + 1),
            }))}
            valor={dia}
            alElegir={(elegido) => {
              alCambiar({ mes, dia: elegido });
              setAbierto(false);
              // Los días desaparecen: sin esto no se sabría si ha valido.
              const puesto = cumpleDe({ mes, dia: elegido });
              if (puesto !== null) {
                AccessibilityInfo.announceForAccessibility(cumpleLegible(puesto, i18n.language));
              }
            }}
          />
          <Boton
            variante="texto"
            etiqueta={t('personas.escribir.quitarCumple')}
            onPress={() => {
              alCambiar({ mes: null, dia: null });
              setAbierto(false);
            }}
          />
        </>
      )}
    </FilaDesplegable>
  );
}
