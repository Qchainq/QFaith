// Qué días hay algo escrito, y lo que se escribió en el que se toque.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { useCalendario } from '@shared/components/Calendario';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { EL_PRIMER_DIA } from '@shared/i18n/calendario';
import { diaDeLaSemanaLegible } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { ListaDelDiario } from '../components/ListaDelDiario';
import { useDiasEscritos, useEntradasDiario } from '../hooks/useDiario';
import { fechaDeHoy, type EntradaEnLista } from '../models/entradaDiario';

export interface PropsPantallaCalendario {
  readonly dia: string;
  readonly alElegir: (dia: string) => void;
  readonly alAbrir: (entrada: EntradaEnLista) => void;
  /** Escribe algo de ese día. */
  readonly alCrear: () => void;
  readonly alVolver: () => void;
}

export function PantallaCalendario({
  dia,
  alElegir,
  alAbrir,
  alCrear,
  alVolver,
}: PropsPantallaCalendario) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const filtro = { por: 'dia', dia } as const;
  const consulta = useEntradasDiario(filtro);
  const dias = useDiasEscritos().data ?? [];
  const hoy = fechaDeHoy();
  // Escrito en otro huso horario, puede ser de un día al que aquí aún no se ha llegado.
  const ultimo = dias.at(-1) ?? hoy;
  const { titulo, pista, alPulsarTitulo, eligiendoAno, atras, adelante, cuerpo } = useCalendario({
    elegidos: [dia],
    empezarEn: dia,
    hoy,
    desde: EL_PRIMER_DIA,
    hasta: ultimo > hoy ? ultimo : hoy,
    marcados: { dias, decir: (cual) => t('diario.calendario.conAlgo', { cual }) },
    alElegir,
  });
  const nada = (): void => undefined;

  return (
    <PantallaBase
      titulo={titulo}
      alPulsarTitulo={{ pista, abierto: eligiendoAno, alPulsar: alPulsarTitulo }}
      alVolver={alVolver}
      botones={[
        { icono: 'volver', paso: atras },
        { icono: 'seguir', paso: adelante },
      ].map(({ icono, paso }) => ({
        icono: icono as 'volver' | 'seguir',
        etiqueta: paso.etiqueta,
        alPulsar: paso.alPulsar ?? nada,
        inactivo: paso.alPulsar === undefined,
      }))}
    >
      <ListaDelDiario
        consulta={consulta}
        filtro={filtro}
        alAbrir={alAbrir}
        alPrincipio={<Superficie relleno="sm">{cuerpo}</Superficie>}
        vacia={
          consulta.isLoadingError ? (
            <ErrorDePantalla alReintentar={() => void consulta.refetch()} />
          ) : (
            <View style={{ gap: espaciado.sm }}>
              <Texto nivel="subtitulo" accessibilityRole="header">
                {diaDeLaSemanaLegible(dia, i18n.language)}
              </Texto>
              <Texto nivel="nota" tono="secundario">
                {t('diario.calendario.sinNada')}
              </Texto>
              <Boton
                variante="secundario"
                icono="diario"
                etiqueta={t('diario.escribir')}
                onPress={alCrear}
              />
            </View>
          )
        }
      />
    </PantallaBase>
  );
}
