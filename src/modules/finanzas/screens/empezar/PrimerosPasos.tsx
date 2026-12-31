// Los primeros pasos: en qué moneda, dónde está el dinero y qué se quiere hacer primero.
//
// En vez de catorce apartados vacíos, tres preguntas cortas. Todas se pueden saltar, y saltarlas
// guarda lo que ya se hubiera puesto. Desde los ajustes se pueden repetir: no duplica nada.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoPorTraer } from '@shared/components/AvisoPorTraer';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Elecciones } from '@shared/components/Elecciones';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { Tramos } from '@shared/components/Tramos';
import { useIntento } from '@shared/errores/fallos';
import type { Moneda } from '@shared/i18n/dinero';

import { ListaDeMonedas } from '../../components/ajustes/ListaDeMonedas';
import { DondeEstaTuDinero } from '../../components/empezar/DondeEstaTuDinero';
import { useCambiarAjustes, useGuardarCuenta } from '../../hooks/useFinanzas';
import { estaVacio, QUE_SE_QUIERE_PRIMERO, type QueSeQuierePrimero } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  cuentasPorCrear,
  porDondeSeSigue,
  puestoEnOtraMoneda,
  sitiosParaEmpezar,
  type IdDeSitio,
  type LoPuesto,
} from '../../use-cases/empezar';

const PASOS = ['moneda', 'cuentas', 'primero'] as const;

export function PrimerosPasos() {
  const { t } = useTranslation();
  const { finanzas, hoy, volver, alPrincipio, cambiarPor, alTocar } = useEnFinanzas();
  const { ajustes, cuentas } = finanzas;
  const guardarCuenta = useGuardarCuenta();
  const cambiarAjustes = useCambiarAjustes();
  const { error, enMarcha, intentar } = useIntento();
  // En lugar de la portada. Entonces la flecha saca del módulo, y se ofrece saltarlo.
  const [esLaPortada] = useState(() => ajustes.empezo === null && estaVacio(finanzas));
  const [cual, setCual] = useState(0);
  const [moneda, setMoneda] = useState<Moneda>(ajustes.moneda);
  const [puesto, setPuesto] = useState<LoPuesto>({});
  const [primero, setPrimero] = useState<QueSeQuierePrimero | null>(ajustes.primero);

  const nombreDe = (sitio: IdDeSitio): string => t(`finanzas.empezar.cuentas.nombres.${sitio}`);
  const sitios = sitiosParaEmpezar(moneda, cuentas, nombreDe);
  const nuevas = cuentasPorCrear(sitios, puesto, { moneda, hoy, nombreDe });
  const sinGuardar = nuevas.length > 0 || moneda !== ajustes.moneda || primero !== ajustes.primero;
  useEffect(() => alTocar(sinGuardar), [alTocar, sinGuardar]);

  const elegirMoneda = (otra: Moneda): void => {
    setPuesto((lo) => puestoEnOtraMoneda(lo, moneda, otra));
    setMoneda(otra);
  };

  /** Si algo falla a la mitad, al repetirlo las cuentas ya guardadas no salen: tienen su nombre. */
  const guardar = async ({ seguir }: { readonly seguir: boolean }): Promise<void> => {
    const guardado = await intentar(async () => {
      for (const contenido of nuevas) await guardarCuenta.mutateAsync({ contenido, marca: null });
      await cambiarAjustes.mutateAsync((los) => ({
        ...los,
        moneda,
        primero,
        empezo: los.empezo ?? hoy,
      }));
    }, 'errores.guardar');
    if (!guardado) return;
    const despues = seguir
      ? porDondeSeSigue(primero, { ...finanzas, ajustes: { ...ajustes, moneda } }, hoy)
      : null;
    if (despues === null) alPrincipio();
    else cambiarPor(despues);
  };

  const paso = PASOS[cual] ?? 'moneda';
  const enCual = t('finanzas.empezar.paso', { cual: cual + 1, de: PASOS.length });
  const esElUltimo = cual === PASOS.length - 1;
  const etiqueta = esElUltimo
    ? t(`finanzas.empezar.${primero === null ? 'entrar' : 'empezar'}`)
    : t(`finanzas.empezar.${paso === 'cuentas' && nuevas.length === 0 ? 'sinCuentas' : 'seguir'}`);

  return (
    <PantallaBase
      forma="clara"
      titulo={t(`finanzas.empezar.${paso}.titulo`)}
      descripcion={enCual}
      bajoElTitulo={
        <Tramos etiqueta={enCual} total={PASOS.length} hechos={cual} actual={cual + 1} />
      }
      {...(cual > 0
        ? { alVolver: () => setCual(cual - 1) }
        : { sinGuardar, ...(esLaPortada ? {} : { alVolver: volver }) })}
      volverInactivo={enMarcha}
      {...(esLaPortada
        ? {
            botones: [
              {
                icono: 'saltar' as const,
                texto: t('finanzas.empezar.saltar'),
                etiqueta: t('finanzas.empezar.saltarNombre'),
                alPulsar: () => void guardar({ seguir: false }),
                inactivo: enMarcha,
              },
            ],
          }
        : {})}
      fallo={error}
      pie={
        <Boton
          etiqueta={etiqueta}
          variante={paso === 'cuentas' && nuevas.length === 0 ? 'secundario' : 'primario'}
          cargando={enMarcha}
          onPress={() => (esElUltimo ? void guardar({ seguir: true }) : setCual(cual + 1))}
        />
      }
    >
      {/* Con la clave: cada paso empieza por arriba. */}
      <Desplazable key={paso} separacion="lg">
        {paso === 'moneda' ? (
          <>
            <AvisoPorTraer />
            <Texto>{t('finanzas.empezar.moneda.intro')}</Texto>
            <ListaDeMonedas valor={moneda} alElegir={elegirMoneda} />
            <Texto nivel="nota" tono="secundario">
              {t('finanzas.empezar.moneda.otras')}
            </Texto>
            <NotaPrivada texto={t('finanzas.empezar.privado')} />
          </>
        ) : paso === 'cuentas' ? (
          <DondeEstaTuDinero
            sitios={sitios}
            puesto={puesto}
            moneda={moneda}
            yaEstan={cuentas.map(({ nombre }) => nombre)}
            nombreDe={nombreDe}
            alCambiar={setPuesto}
          />
        ) : (
          <>
            <Texto>{t('finanzas.empezar.primero.intro')}</Texto>
            <Elecciones
              titulo={t('finanzas.empezar.primero.elige')}
              opciones={QUE_SE_QUIERE_PRIMERO.map((valor) => ({
                valor,
                titulo: t(`finanzas.empezar.primero.${valor}.titulo`),
                detalle: t(`finanzas.empezar.primero.${valor}.detalle`),
              }))}
              valor={primero}
              alElegir={setPrimero}
            />
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
