// Lo escrito, de lo más reciente a lo más antiguo, por meses y por páginas.
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Cargando } from '@shared/components/Cargando';
import { Lista } from '@shared/components/Lista';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import { masSinTraer } from '@shared/errores/fallos';
import { diaDeLaSemanaLegible } from '@shared/i18n/fechas';
import { escrituraDelCalendario, mesDe } from '@shared/i18n/calendario';
import { useTema } from '@shared/theme/ProveedorTema';

import { unirPaginas, type useEntradasDiario } from '../hooks/useDiario';
import { fechaDeHoy, type EntradaEnLista } from '../models/entradaDiario';
import type { Filtro } from '../models/filtro';
import { porMeses } from '../models/meses';
import { TarjetaDeEntradas } from './TarjetaDeEntradas';

export interface PropsListaDelDiario {
  readonly consulta: ReturnType<typeof useEntradasDiario>;
  readonly filtro: Filtro | null;
  /** Por dónde se iba. */
  readonly sitio?: Sitio | undefined;
  /** Lo que va encima, y sube con ella. */
  readonly alPrincipio?: ReactNode;
  /** Lo que se dice cuando no hay nada. */
  readonly vacia: ReactNode;
  readonly alAbrir: (entrada: EntradaEnLista) => void;
}

export function ListaDelDiario({
  consulta,
  filtro,
  sitio,
  alPrincipio,
  vacia,
  alAbrir,
}: PropsListaDelDiario) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const escribir = useMemo(() => escrituraDelCalendario(i18n.language), [i18n.language]);

  const { entradas, ilegibles } = unirPaginas(consulta.data?.pages ?? []);
  const meses = porMeses(entradas);
  const sinMas = masSinTraer(consulta);
  const unDia = filtro?.por === 'dia' ? filtro.dia : null;
  const esteAno = mesDe(fechaDeHoy()).ano;

  const encabezado = (dia: string): string => {
    if (unDia !== null) return diaDeLaSemanaLegible(unDia, i18n.language);
    const mes = mesDe(dia);
    return mes.ano === esteAno ? escribir.nombreDelMes(mes.mes) : escribir.mes(mes);
  };

  return (
    <Lista
      testID="lista-diario"
      data={meses}
      sitio={sitio}
      separacion="lg"
      keyExtractor={({ mes }) => mes}
      // La lista llega por páginas: cada entrada hay que descifrarla, y
      // hacerlo con todas al abrir la pantalla dejaba esperando a quien
      // lleva años escribiendo. Se pide la siguiente al llegar abajo.
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (consulta.hasNextPage && !consulta.isFetchingNextPage) void consulta.fetchNextPage();
      }}
      alPrincipio={
        alPrincipio === undefined && ilegibles === 0 ? null : (
          <View style={{ gap: espaciado.lg }}>
            {alPrincipio}
            {/* No se esconden: a quien le falte una entrada le corresponde saberlo. */}
            {ilegibles === 0 ? null : <Aviso texto={t('diario.ilegibles', { count: ilegibles })} />}
          </View>
        )
      }
      ListFooterComponent={
        consulta.isFetchingNextPage ? (
          <View style={{ marginTop: espaciado.md }}>
            <Cargando mensaje={t('diario.cargando')} />
          </View>
        ) : sinMas === null ? null : (
          <View style={{ marginTop: espaciado.md }}>
            <AvisoDeCarga carga={sinMas} />
          </View>
        )
      }
      ListEmptyComponent={consulta.isPending ? null : <>{vacia}</>}
      renderItem={({ item, index }) => {
        // Del último que se ha traído puede quedar parte por traer.
        const entero = index < meses.length - 1 || !consulta.hasNextPage;
        return (
          <View style={{ gap: espaciado.sm + espaciado.xs }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: espaciado.md,
              }}
            >
              <Texto nivel="subtitulo" accessibilityRole="header" style={{ flexShrink: 1 }}>
                {encabezado(item.entradas[0]?.fecha ?? `${item.mes}-01`)}
              </Texto>
              {entero ? (
                <Texto nivel="pie" tono="secundario">
                  {t('diario.entradas', { count: item.entradas.length })}
                </Texto>
              ) : null}
            </View>
            <TarjetaDeEntradas
              entradas={item.entradas}
              delMismoDia={unDia !== null}
              alAbrir={alAbrir}
            />
          </View>
        );
      }}
    />
  );
}
