// Que a esa hora ya hay algo, o que no da tiempo a llegar. Se dice y no se impide: guardar
// sigue estando igual de cerca.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Tramo } from '@shared/components/Desplazable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { moverDia } from '@shared/i18n/calendario';
import { diaDeLaSemanaEnFrase, diaDeLaSemanaLegible } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDonde } from '../../hooks/useOrganizar';
import type { Ahora, FormularioApunte } from '../../use-cases/formularioApunte';
import { DIAS_QUE_SE_COMPARAN, loQueEstorba, type SeJunta } from '../../use-cases/loQueEstorba';
import type { Hueco } from '../../use-cases/organizar/huecos';
import { useDeQueHoraAQueHora } from '../aspecto';
import { useDuracionLegible } from '../organizar/aspecto';
import { Huecos, type LoQueYaHay } from './BuscarHueco';

export interface PropsAvisoDeChoque {
  readonly escrito: FormularioApunte;
  readonly yaHay: LoQueYaHay;
  readonly cuando: Ahora;
  /** Es una de las veces de algo que ya se repetía. */
  readonly esDeUnaSerie: boolean;
  readonly alElegir: (hueco: Hueco) => void;
}

export function AvisoDeChoque({
  escrito,
  yaHay,
  cuando,
  esDeUnaSerie,
  alElegir,
}: PropsAvisoDeChoque) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const horas = useDeQueHoraAQueHora();
  const duracion = useDuracionLegible();
  const { hay, horario, conHorario, id } = yaHay;
  const [buscadoPara, setBuscadoPara] = useState<string | null>(null);
  const { fecha, fechaFin, repeticion } = escrito;
  const desde = fecha === '' ? cuando.hoy : fecha;
  const tope = moverDia(desde, DIAS_QUE_SE_COMPARAN);
  const donde = useDonde(hay, horario, cuando, {
    desde,
    hasta: fechaFin <= desde ? desde : fechaFin < tope ? fechaFin : tope,
  });
  const { seJunta, fuera } = useMemo(
    () => loQueEstorba(escrito, { donde, conHorario, id }),
    [escrito, donde, conHorario, id],
  );

  const decir = ({ con, dia, clase, minutos, quizas, vieneDe }: SeJunta): string => {
    const suyas = horas(con) ?? t('agenda.todoElDia');
    const partes = {
      titulo: con.titulo,
      // De lo que dura varios días hay que decir en cuál.
      cuando:
        dia === fecha
          ? suyas
          : t('agenda.organizar.hueco', {
              dia: diaDeLaSemanaLegible(dia, i18n.language),
              horas: suyas,
            }),
      cuanto: duracion(minutos),
    };
    if (quizas) return t('agenda.choque.quizas', partes);
    if (clase === 'encima') return t('agenda.choque.encima', partes);
    return t(vieneDe ? 'agenda.choque.alLlegar' : 'agenda.choque.alSalir', partes);
  };

  // Al cambiar de día o de hora se vuelve a empezar: lo propuesto era para la de antes.
  const cual = `${fecha}/${escrito.hora}`;
  const [primero] = seJunta;
  const fueraDeSusHoras =
    fuera === null ? null : (
      <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
        {t(`agenda.choque.${fuera}`)}
      </Texto>
    );
  if (primero === undefined) return fueraDeSusHoras;
  const texto = [
    decir(primero),
    ...(seJunta.length > 1 ? [t('agenda.choque.yMas', { count: seJunta.length - 1 })] : []),
    ...(repeticion === null
      ? []
      : [
          t(esDeUnaSerie ? 'agenda.choque.esaVezDeLaSerie' : 'agenda.choque.esaVez', {
            dia: diaDeLaSemanaEnFrase(fecha, i18n.language),
          }),
        ]),
  ].join('\n');
  return (
    // Un tramo: al buscar hueco se trae a la vista lo que sale debajo.
    <Tramo style={{ gap: espaciado.sm }}>
      <Aviso tinte="dorado" icono="duracion" texto={texto}>
        {fechaFin !== '' || buscadoPara === cual ? null : (
          <Boton
            variante="texto"
            compacto
            etiqueta={t('agenda.choque.buscarOtro')}
            onPress={() => setBuscadoPara(cual)}
          />
        )}
      </Aviso>
      {fechaFin !== '' || buscadoPara !== cual ? null : (
        <Tramo seTrae>
          <Superficie relleno="md">
            <Huecos escrito={escrito} yaHay={yaHay} cuando={cuando} alElegir={alElegir} />
          </Superficie>
        </Tramo>
      )}
      {fueraDeSusHoras}
    </Tramo>
  );
}
