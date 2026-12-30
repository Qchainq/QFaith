// Lo escrito, de lo último a lo primero. Un año o un mes son un salto: se va a él y se sigue
// bajando desde ahí.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Pieza } from '../models/biblioteca';
import { desdeElMes, mesesConTextos } from '../use-cases/vistas';
import { ListaDePiezas, type ConPiezas } from './ListaDePiezas';

const SIN_FECHA = 'sinFecha';

export interface PropsVistaDeFechas extends ConPiezas {
  readonly piezas: readonly Pieza[];
}

export function VistaDeFechas({ piezas, ...conPiezas }: PropsVistaDeFechas) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const escritura = useMemo(() => escrituraDelCalendario(i18n.language), [i18n.language]);
  const [elegido, setElegido] = useState<string | null>(null);

  const meses = mesesConTextos(piezas);
  const haySinFecha = piezas.some(({ dia }) => dia === null);
  const saltos = haySinFecha ? [...meses, SIN_FECHA] : meses;
  // El elegido puede quedarse sin nada, si lo último que tenía se borra.
  const desde = elegido !== null && saltos.includes(elegido) ? elegido : (saltos[0] ?? SIN_FECHA);
  const ano = desde.slice(0, 4);
  const anos = [...new Set(meses.map((mes) => mes.slice(0, 4)))];
  const delAno = meses.filter((mes) => mes.startsWith(ano));
  const nombreDelMes = (mes: string): string => escritura.nombreDelMes(Number(mes.slice(5)));

  return (
    <>
      <View style={{ gap: espaciado.sm }}>
        <Fichas enLinea>
          {anos.map((uno) => (
            <Ficha
              key={uno}
              etiqueta={uno}
              elegida={uno === ano}
              // Un año empieza a mirarse por lo último que tiene.
              alPulsar={() => setElegido(meses.find((mes) => mes.startsWith(uno)) ?? null)}
            />
          ))}
          {haySinFecha ? (
            <Ficha
              etiqueta={t('biblioteca.fechas.sinFecha')}
              elegida={desde === SIN_FECHA}
              alPulsar={() => setElegido(SIN_FECHA)}
            />
          ) : null}
        </Fichas>
        {delAno.length < 2 ? null : (
          <Fichas enLinea>
            {delAno.map((mes) => (
              <Ficha
                key={mes}
                etiqueta={nombreDelMes(mes)}
                elegida={mes === desde}
                alPulsar={() => setElegido(mes)}
              />
            ))}
          </Fichas>
        )}
      </View>
      <ListaDePiezas
        key={desde}
        piezas={desdeElMes(piezas, desde === SIN_FECHA ? null : desde)}
        tramoDe={({ dia }) =>
          dia === null
            ? t('biblioteca.fechas.sinFecha')
            : escritura.mes({ ano: Number(dia.slice(0, 4)), mes: Number(dia.slice(5, 7)) })
        }
        {...conPiezas}
      />
    </>
  );
}
