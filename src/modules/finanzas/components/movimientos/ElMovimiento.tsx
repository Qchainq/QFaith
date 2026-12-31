// Lo que hace falta de un movimiento: qué fue, cuánto, de qué, de dónde y cuándo.
import { useTranslation } from 'react-i18next';

import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Opciones } from '@shared/components/Opciones';
import { DESTINOS_DE_DAR, type DestinoDeDar } from '@shared/services/contenido/finanzas';

import { LARGO_DE_LA_DESCRIPCION } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  interesPropuesto,
  monedaDe,
  monedaDelOtroLado,
  monedaQueManda,
  type FormularioMovimiento,
} from '../../use-cases/formularioMovimiento';
import { CampoDinero } from '../CampoDinero';
import { ElegirCategoria } from '../ElegirCategoria';
import { ElegirMoneda } from '../pagos/ElegirMoneda';
import { DeDondeADonde } from './DeDondeADonde';
import { ElegirTipo } from './ElegirTipo';
import { EsDeDar } from './EsDeDar';

export interface PropsElMovimiento {
  readonly valores: FormularioMovimiento;
  readonly alCambiar: (cambio: Partial<FormularioMovimiento>) => void;
}

export function ElMovimiento({ valores, alCambiar }: PropsElMovimiento) {
  const { t } = useTranslation();
  const { finanzas, monedas, libro } = useEnFinanzas();
  const { tipo, valor, dia, categoria, dar, descripcion, deudaId, interes, interesSuyo } = valores;
  const moneda = monedaDe(valores, finanzas);
  const esAjuste = tipo === 'ajuste';
  const deuda = finanzas.deudas.find(({ id }) => id === deudaId);
  const propuesto = interesPropuesto(valores, finanzas, libro);
  const conInteres =
    tipo === 'pago' && deuda !== undefined && ((deuda.tasa ?? 0) > 0 || (interes ?? 0) > 0);

  return (
    <>
      {esAjuste ? null : <ElegirTipo valor={tipo} alElegir={(otro) => alCambiar({ tipo: otro })} />}
      <CampoDinero
        grande
        key={`${moneda} ${esAjuste}`}
        conSigno={esAjuste}
        etiqueta={t('finanzas.movimientos.escribir.cuanto')}
        valor={valor}
        moneda={moneda}
        alCambiar={(cuanto) => alCambiar({ valor: cuanto })}
      />
      {/* Con una sola moneda no se pregunta: está en «Más detalles». */}
      {monedas.length > 1 && monedaQueManda(valores, finanzas) === undefined ? (
        <ElegirMoneda valor={moneda} alElegir={(otra) => alCambiar({ moneda: otra })} />
      ) : null}
      {tipo === 'gasto' || tipo === 'ingreso' ? (
        <ElegirCategoria
          key={tipo}
          de={tipo}
          valor={categoria}
          alElegir={(una) =>
            alCambiar({ categoria: una, ...(una === 'generosidad' ? {} : { dar: null }) })
          }
        />
      ) : null}
      <EsDeDar valores={valores} alPasarlo={() => alCambiar({ categoria: 'generosidad' })} />
      {tipo === 'gasto' && categoria === 'generosidad' ? (
        <Opciones<DestinoDeDar | null>
          titulo={t('finanzas.movimientos.escribir.paraDar')}
          opcional
          opciones={DESTINOS_DE_DAR.map((uno) => ({
            valor: uno,
            etiqueta: t(`finanzas.destinos.${uno}`),
          }))}
          valor={dar}
          alElegir={(uno) => alCambiar({ dar: uno === dar ? null : uno })}
        />
      ) : null}
      {esAjuste ? null : <DeDondeADonde valores={valores} alCambiar={alCambiar} />}
      {conInteres ? (
        <CampoDinero
          etiqueta={t('finanzas.movimientos.escribir.interes')}
          ayuda={t('finanzas.movimientos.escribir.interesAyuda')}
          valor={interesSuyo ? interes : propuesto}
          moneda={monedaDelOtroLado(valores, finanzas) ?? moneda}
          alCambiar={(cuanto) => alCambiar({ interes: cuanto, interesSuyo: true })}
        />
      ) : null}
      <CampoTexto
        etiqueta={t('finanzas.movimientos.escribir.descripcion')}
        opcional
        value={descripcion}
        onChangeText={(escrita) => alCambiar({ descripcion: escrita })}
        maxLength={LARGO_DE_LA_DESCRIPCION}
        autoCapitalize="sentences"
      />
      <CampoFecha
        etiqueta={t('finanzas.movimientos.escribir.dia')}
        valor={dia}
        cuando="pasado"
        obligatoria
        alCambiar={(otro) => alCambiar({ dia: otro })}
      />
    </>
  );
}
