// Por qué se está filtrando, y con qué se puede filtrar.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import { useTema } from '@shared/theme/ProveedorTema';

import { useNombres } from '../../hooks/useNombres';
import type { FiltroDeMovimientos } from '../../models/vistas';
import { mesDeClave } from '../../use-cases/periodo';
import type { LoQueSeFiltra } from '../../use-cases/verMovimientos';

type Campo = Exclude<keyof FiltroDeMovimientos, 'palabras'>;
const CAMPOS: readonly Campo[] = [
  'mes',
  'tipo',
  'categoria',
  'cuenta',
  'deudaId',
  'ahorroId',
  'etiqueta',
  'persona',
];

/** El mismo filtro sin eso, o con ello. Lo que no se dice, no filtra. */
export function conEsto(
  filtro: FiltroDeMovimientos,
  campo: Campo,
  valor: string | undefined,
): FiltroDeMovimientos {
  const { [campo]: _deAntes, ...resto } = filtro;
  return valor === undefined ? resto : { ...resto, [campo]: valor };
}

export const cuantosFiltros = (filtro: FiltroDeMovimientos): number =>
  CAMPOS.filter((campo) => filtro[campo] !== undefined).length;

function useComoSeDice(): (campo: Campo, valor: string) => string {
  const { t, i18n } = useTranslation();
  const { deCategoria, deCuenta, deDeuda, deAhorro } = useNombres();
  const escribir = useMemo(() => escrituraDelCalendario(i18n.language), [i18n.language]);
  return (campo, valor) =>
    ({
      mes: () => escribir.mes(mesDeClave(valor)),
      tipo: () => t(`finanzas.tipos.${valor}`),
      categoria: () => deCategoria(valor),
      cuenta: () => deCuenta(valor) ?? t('finanzas.movimientos.lista.laQueYaNoEsta'),
      deudaId: () => deDeuda(valor) ?? t('finanzas.movimientos.lista.laQueYaNoEsta'),
      ahorroId: () => deAhorro(valor) ?? t('finanzas.movimientos.lista.laQueYaNoEsta'),
      etiqueta: () => valor,
      persona: () => valor,
    })[campo]();
}

export interface PropsFiltrosPuestos {
  readonly filtro: FiltroDeMovimientos;
  readonly alCambiar: (filtro: FiltroDeMovimientos) => void;
  readonly alAbrir: () => void;
}

/** Una línea: abrir el panel, y cada filtro puesto con su aspa. */
export function FiltrosPuestos({ filtro, alCambiar, alAbrir }: PropsFiltrosPuestos) {
  const { t } = useTranslation();
  const comoSeDice = useComoSeDice();
  return (
    <Fichas>
      <Ficha
        accion
        despliega
        etiqueta={t('finanzas.movimientos.lista.filtrar')}
        alPulsar={alAbrir}
      />
      {CAMPOS.map((campo) => {
        const valor = filtro[campo];
        if (valor === undefined) return null;
        const etiqueta = comoSeDice(campo, valor);
        return (
          <Ficha
            key={campo}
            conAspa
            etiqueta={etiqueta}
            nombre={t('finanzas.movimientos.lista.quitar', { filtro: etiqueta })}
            alPulsar={() => alCambiar(conEsto(filtro, campo, undefined))}
          />
        );
      })}
    </Fichas>
  );
}

export interface PropsPanelDeFiltros {
  readonly filtro: FiltroDeMovimientos;
  readonly hay: LoQueSeFiltra;
  /** Cuántos se ven con lo puesto. */
  readonly cuantos: number;
  readonly alCambiar: (filtro: FiltroDeMovimientos) => void;
  readonly alCerrar: () => void;
}

export function PanelDeFiltros({ filtro, hay, cuantos, alCambiar, alCerrar }: PropsPanelDeFiltros) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const comoSeDice = useComoSeDice();
  const grupos: readonly (readonly [Campo, readonly string[]])[] = [
    ['tipo', hay.tipos],
    ['categoria', hay.categorias],
    ['cuenta', hay.cuentas],
    ['etiqueta', hay.etiquetas],
    ['persona', hay.personas],
  ];
  return (
    <View style={{ gap: espaciado.ml }}>
      {grupos.map(([campo, valores]) =>
        // Con uno solo no hay entre qué elegir, salvo que sea algo que no todos tienen.
        valores.length === 0 || (valores.length === 1 && campo === 'tipo') ? null : (
          <View key={campo} style={{ gap: espaciado.sm }}>
            <Rotulo texto={t(`finanzas.movimientos.lista.por.${campo}`)} />
            <Fichas>
              {valores.map((valor) => {
                const elegida = filtro[campo] === valor;
                return (
                  <Ficha
                    key={valor}
                    etiqueta={comoSeDice(campo, valor)}
                    elegida={elegida}
                    alPulsar={() => alCambiar(conEsto(filtro, campo, elegida ? undefined : valor))}
                  />
                );
              })}
            </Fichas>
          </View>
        ),
      )}
      <Boton
        etiqueta={t('finanzas.movimientos.lista.ver', { count: cuantos })}
        onPress={alCerrar}
      />
      {cuantosFiltros(filtro) === 0 ? null : (
        <Boton
          variante="texto"
          etiqueta={t('finanzas.movimientos.lista.quitarTodos')}
          onPress={() =>
            alCambiar(filtro.palabras === undefined ? {} : { palabras: filtro.palabras })
          }
        />
      )}
    </View>
  );
}
