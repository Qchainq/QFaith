// Los ratos que se van a apartar, antes de guardarlos. Cada uno se abre para ponerlo otro día o
// a otra hora, o para quitarlo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { ContextoHuecos, useHuecos } from '@shared/components/huecos';
import { Opciones } from '@shared/components/Opciones';
import { moverDia } from '@shared/i18n/calendario';
import { nombreDelDia } from '@shared/i18n/fechas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { comoHueco, type Donde, type Hueco } from '../../use-cases/organizar/huecos';
import { dondePodriaIr, minutosEntre } from '../../use-cases/organizar/prepararPredicacion';
import { enMinutos } from '../../use-cases/organizar/ratos';
import { useDeQueHoraAQueHora, useTituloDelDia } from '../aspecto';
import { useHuecoLegible } from '../organizar/aspecto';

export interface PropsRatosPropuestos {
  readonly huecos: readonly Hueco[];
  readonly donde: Donde;
  /** El día para el que se prepara: todos van antes. */
  readonly fecha: string;
  readonly alCambiar: (huecos: readonly Hueco[]) => void;
}

const enOrden = (huecos: readonly Hueco[]): readonly Hueco[] =>
  [...huecos].sort((a, b) => `${a.dia}${a.hora}`.localeCompare(`${b.dia}${b.hora}`));
const cual = ({ dia, hora }: Hueco): string => `${dia}/${hora}`;

/** Va dentro de un `Tramo`, que trae a la vista el que se abre. */
export function RatosPropuestos({ huecos, donde, fecha, alCambiar }: PropsRatosPropuestos) {
  const { t } = useTranslation();
  const legible = useHuecoLegible(donde.cuando.hoy);
  const titulo = useTituloDelDia(donde.cuando.hoy);
  const horas = useDeQueHoraAQueHora();
  const huecosDeLaPantalla = useHuecos();
  const { espaciado } = useTema();
  const [abierto, setAbierto] = useState<string | null>(null);

  return (
    <GrupoFilas>
      {huecos.map((hueco) => {
        const suyo = cual(hueco);
        const otros = huecos.filter((otro) => otro !== hueco);
        return (
          <FilaDesplegable
            key={suyo}
            icono="calendario"
            nombre={t('predicaciones.preparar.rato')}
            // Las horas, juntas en su renglón: partidas por la mitad cuesta leerlas.
            valor={t('predicaciones.preparar.elRato', {
              dia: titulo(hueco.dia),
              horas: horas(hueco) ?? '',
            })}
            abierta={abierto === suyo}
            alAlternar={() => setAbierto(abierto === suyo ? null : suyo)}
          >
            {/* Lo que se desliza llega al borde de la tarjeta, y no al de la pantalla. */}
            <ContextoHuecos value={{ ...huecosDeLaPantalla, lateral: espaciado.md }}>
              <CambiarElRato
                hueco={hueco}
                donde={donde}
                fecha={fecha}
                otros={otros}
                alPoner={(nuevo) => {
                  alCambiar(enOrden([...otros, nuevo]));
                  // Sigue abierto, esté ahora donde esté: puede faltar la hora.
                  setAbierto(cual(nuevo));
                }}
              />
            </ContextoHuecos>
            <Boton
              variante="texto"
              compacto
              destructivo
              etiqueta={t('predicaciones.preparar.quitarRato')}
              accessibilityLabel={t('predicaciones.preparar.quitarEse', { cuando: legible(hueco) })}
              onPress={() => {
                setAbierto(null);
                alCambiar(otros);
              }}
            />
          </FilaDesplegable>
        );
      })}
    </GrupoFilas>
  );
}

function CambiarElRato({
  hueco,
  donde,
  fecha,
  otros,
  alPoner,
}: {
  readonly hueco: Hueco;
  readonly donde: Donde;
  readonly fecha: string;
  readonly otros: readonly Hueco[];
  readonly alPoner: (hueco: Hueco) => void;
}) {
  const { t, i18n } = useTranslation();
  const hora = useHoraLegible();
  const { hoy } = donde.cuando;
  const minutos = minutosEntre(hueco.hora, hueco.horaFin);
  const sitios = dondePodriaIr(donde, { fecha, minutos, otros });
  const suyas = sitios.get(hueco.dia) ?? [];
  /** Son dos semanas como mucho: con el número basta, y el mes no cabría. */
  const nombreDe = (dia: string): string =>
    dia === hoy || dia === moverDia(hoy, 1)
      ? t(`calendario.desdeHoy.${dia === hoy ? 'hoy' : 'manana'}`)
      : t('predicaciones.preparar.unDia', {
          semana: nombreDelDia(dia, i18n.language),
          numero: Number(dia.slice(-2)),
        });
  const poner = (dia: string, desde: string): void =>
    alPoner(comoHueco(dia, enMinutos(desde), minutos));
  return (
    <>
      <Opciones
        enLinea
        titulo={t('predicaciones.preparar.queDia')}
        opciones={[...new Set([...sitios.keys(), hueco.dia])].sort().map((dia) => ({
          valor: dia,
          etiqueta: nombreDe(dia),
        }))}
        valor={hueco.dia}
        alElegir={(dia) => {
          const horas = sitios.get(dia) ?? [];
          // Otro día, a la misma hora si puede ser.
          const [primera] = [...horas.filter((una) => una >= hueco.hora), ...horas];
          if (dia !== hueco.dia && primera !== undefined) poner(dia, primera);
        }}
      />
      <Opciones
        enLinea
        titulo={t('predicaciones.preparar.aQueHora')}
        opciones={[...new Set([...suyas, hueco.hora])].sort().map((una) => ({
          valor: una,
          etiqueta: hora(una),
        }))}
        valor={hueco.hora}
        alElegir={(una) => poner(hueco.dia, una)}
      />
    </>
  );
}
