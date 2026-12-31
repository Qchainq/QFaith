// Comparar lo apuntado con lo que hay de verdad.
//
// Se escribe lo que dice el banco, o lo que hay en el bolsillo. Si no coincide, lo que falta se
// apunta: o es algo que se olvidó, y se dice en qué fue, o no se sabe, y se deja como un ajuste.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { CampoDinero } from '../../components/CampoDinero';
import { ElegirCategoria } from '../../components/ElegirCategoria';
import { YaNoEsta } from '../../components/pagos/YaNoEsta';
import { useDinero } from '../../hooks/useDinero';
import { useCuadrarCuenta } from '../../hooks/useFinanzas';
import { LARGO_DE_LA_DESCRIPCION, type Cuenta } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import type { QueEraLaDiferencia } from '../../use-cases/apuntar';

export function PantallaCuadrar({ id }: { readonly id: string }) {
  const { t } = useTranslation();
  const { finanzas } = useEnFinanzas();
  const cuenta = finanzas.cuentas.find((una) => una.id === id);
  return cuenta === undefined ? (
    <YaNoEsta titulo={t('finanzas.cuentas.cuadrar.titulo')} icono="banco" />
  ) : (
    <Dentro cuenta={cuenta} />
  );
}

function Dentro({ cuenta }: { readonly cuenta: Cuenta }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { libro, hoy, volver, alTocar } = useEnFinanzas();
  // Se viene a comparar cifras: aquí se ven aunque se hayan tapado.
  const { aLaVista } = useDinero();
  const cuadrar = useCuadrarCuenta();
  const [hay, setHay] = useState<number | null>(null);
  const [era, setEra] = useState<QueEraLaDiferencia>('olvidado');
  const [categoria, setCategoria] = useState<string | null>(null);
  const [descripcion, setDescripcion] = useState('');
  const { error, enMarcha, intentar } = useIntento();

  const { nombre, moneda } = cuenta;
  const loApuntado = libro.cuentas.get(cuenta.id) ?? 0;
  const diferencia = hay === null ? null : hay - loApuntado;
  const falta = diferencia !== null && diferencia < 0;
  const olvidado = era === 'olvidado';

  const poner = (valor: number | null): void => {
    // Lo que se eligió para un gasto no vale para un ingreso.
    if (valor !== null && hay !== null && valor < loApuntado !== hay < loApuntado) {
      setCategoria(null);
    }
    setHay(valor);
    alTocar(valor !== null);
  };
  const guardar = () =>
    intentar(async () => {
      if (hay === null) return;
      await cuadrar.mutateAsync({
        cuenta,
        loApuntado,
        loQueHay: hay,
        dia: hoy,
        era,
        descripcion:
          descripcion.trim() ||
          t(`finanzas.cuentas.cuadrar.${olvidado ? 'sinApuntar' : 'alCuadrar'}`),
        categoria,
      });
      volver();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t('finanzas.cuentas.cuadrar.titulo')}
      forma="formulario"
      alVolver={volver}
      sinGuardar={hay !== null}
      fallo={error}
      guardar={{
        etiqueta: t('comun.guardar'),
        alPulsar: () => void guardar(),
        cargando: enMarcha,
        deshabilitado: hay === null,
      }}
    >
      <Desplazable separacion="ml">
        <View style={{ gap: espaciado.xs }}>
          <Texto nivel="tituloSecundario" serif accessibilityRole="header">
            {t('finanzas.cuentas.cuadrar.pregunta', { cuenta: nombre })}
          </Texto>
          <Texto tono="secundario">
            {t('finanzas.cuentas.cuadrar.explica', { cuanto: aLaVista(loApuntado, moneda) })}
          </Texto>
        </View>
        <CampoDinero
          grande
          conSigno
          autoFocus
          etiqueta={t('finanzas.cuentas.cuadrar.deVerdad')}
          valor={hay}
          moneda={moneda}
          alCambiar={poner}
        />
        {diferencia === null ? null : diferencia === 0 ? (
          <Aviso clase="hecho" texto={t('finanzas.cuentas.cuadrar.coincide')} />
        ) : (
          <>
            <Texto nivel="subtitulo" accessibilityLiveRegion="polite">
              {t(`finanzas.cuentas.cuadrar.${falta ? 'hayMenos' : 'hayMas'}`, {
                cuanto: aLaVista(Math.abs(diferencia), moneda),
              })}
            </Texto>
            <Opciones<QueEraLaDiferencia>
              titulo={t('finanzas.cuentas.cuadrar.queFue')}
              opciones={[
                {
                  valor: 'olvidado',
                  etiqueta: t(
                    `finanzas.cuentas.cuadrar.${falta ? 'gastoOlvidado' : 'ingresoOlvidado'}`,
                  ),
                },
                { valor: 'ajuste', etiqueta: t('finanzas.cuentas.cuadrar.noSe') },
              ]}
              valor={era}
              alElegir={setEra}
            />
            {olvidado ? (
              <>
                <ElegirCategoria
                  key={falta ? 'gasto' : 'ingreso'}
                  de={falta ? 'gasto' : 'ingreso'}
                  valor={categoria}
                  alElegir={setCategoria}
                />
                <CampoTexto
                  etiqueta={t('finanzas.movimientos.escribir.descripcion')}
                  opcional
                  value={descripcion}
                  onChangeText={setDescripcion}
                  maxLength={LARGO_DE_LA_DESCRIPCION}
                  autoCapitalize="sentences"
                />
              </>
            ) : (
              <Texto nivel="nota" tono="secundario">
                {t('finanzas.cuentas.cuadrar.unAjuste')}
              </Texto>
            )}
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
