// Poner una categoría propia, cambiarle el nombre o retirarla.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Texto } from '@shared/components/Texto';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import { useCambiarAjustes } from '../../hooks/useFinanzas';
import { LARGO_DEL_NOMBRE, type Ajustes, type CategoriaPropia } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  conNueva,
  conOtroNombre,
  porQueNoVale,
  retirando,
  type De,
  type PorQueNo,
} from '../../use-cases/categorias';

export interface PropsHojaDeCategoria {
  readonly de: De;
  /** `null` si es nueva. */
  readonly categoria: CategoriaPropia | null;
  readonly alCerrar: () => void;
}

export function HojaDeCategoria({ de, categoria, alCerrar }: PropsHojaDeCategoria) {
  const { t } = useTranslation();
  const { ajustes } = useEnFinanzas().finanzas;
  const cambiar = useCambiarAjustes();
  const [nombre, setNombre] = useState(categoria?.nombre ?? '');
  const [porQueNo, setPorQueNo] = useState<PorQueNo | null>(null);
  const fallo = falloDeLoUltimo([cambiar, 'errores.guardar']);

  const hacer = (cambio: (los: Ajustes) => Ajustes): void =>
    cambiar.mutate(cambio, { onSuccess: alCerrar });
  const guardar = (): void => {
    const no = porQueNoVale(ajustes, { id: categoria?.id ?? null, nombre, de }, (una) =>
      t(`finanzas.categorias.${una}`),
    );
    setPorQueNo(no);
    if (no !== null) return;
    hacer(
      categoria === null
        ? conNueva(generarUuid(), nombre, de)
        : conOtroNombre(categoria.id, nombre),
    );
  };

  return (
    <HojaInferior
      titulo={t(
        categoria === null
          ? `finanzas.ajustes.lasCategorias.hojaNueva.${de}`
          : 'finanzas.ajustes.lasCategorias.hojaCambiar',
      )}
      alCerrar={alCerrar}
    >
      <CampoTexto
        autoFocus
        etiqueta={t('finanzas.ajustes.lasCategorias.nombre')}
        placeholder={t(`finanzas.ajustes.lasCategorias.ejemplo.${de}`)}
        value={nombre}
        maxLength={LARGO_DEL_NOMBRE}
        onChangeText={(texto) => {
          setNombre(texto);
          setPorQueNo(null);
        }}
        onSubmitEditing={guardar}
        returnKeyType="done"
        {...(categoria === null ? {} : { ayuda: t('finanzas.ajustes.lasCategorias.cambiaEnTodo') })}
        {...(porQueNo === null
          ? {}
          : { error: t(`finanzas.ajustes.lasCategorias.errores.${porQueNo}`) })}
      />
      {fallo === null ? null : <Aviso clase="error" texto={t(fallo)} />}
      <Boton
        etiqueta={
          categoria === null ? t('finanzas.ajustes.lasCategorias.crear') : t('comun.guardar')
        }
        cargando={cambiar.isPending}
        onPress={guardar}
      />
      {categoria === null ? null : (
        <>
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.ajustes.lasCategorias.retirarExplica')}
          </Texto>
          <Boton
            variante="texto"
            icono="archivar"
            etiqueta={t('finanzas.ajustes.lasCategorias.retirar')}
            deshabilitado={cambiar.isPending}
            onPress={() => hacer(retirando(categoria.id, true))}
          />
        </>
      )}
    </HojaInferior>
  );
}
