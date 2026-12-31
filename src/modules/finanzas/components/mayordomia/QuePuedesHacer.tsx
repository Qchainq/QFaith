// La aplicación: una o dos cosas que se hacen aquí mismo, según lo que la persona ya tenga.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import type { NombreTinte } from '@shared/theme/tokens';

import type { IdDeLeccion, IdDeTema } from '../../models/temas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { quePuedesHacer, type IdDePaso } from '../../use-cases/quePuedesHacer';

const ASPECTO: Readonly<Record<IdDePaso, readonly [NombreIcono, NombreTinte]>> = {
  anotarCuenta: ['banco', 'marino'],
  cuadrarCuenta: ['comparar', 'marino'],
  cuentaAparte: ['tendencia', 'oliva'],
  apuntarGasto: ['sale', 'azul'],
  verMovimientos: ['ver', 'azul'],
  apuntarIngreso: ['entra', 'oliva'],
  verInformes: ['tendencia', 'azul'],
  ponerPago: ['calendario', 'azul'],
  verPagos: ['calendario', 'azul'],
  revisarSuscripciones: ['repetir', 'arcilla'],
  anotarDeuda: ['tarjeta', 'marino'],
  verPlan: ['tarjeta', 'marino'],
  completarTasa: ['porciento', 'dorado'],
  anotarPrestamo: ['persona', 'arcilla'],
  repasarAcuerdo: ['persona', 'arcilla'],
  apuntarAyuda: ['servicio', 'arcilla'],
  verGenerosidad: ['servicio', 'arcilla'],
  hacerPresupuesto: ['presupuesto', 'oliva'],
  verPresupuesto: ['presupuesto', 'oliva'],
  crearFondo: ['seguridad', 'oliva'],
  verFondo: ['seguridad', 'oliva'],
  crearAhorro: ['brote', 'oliva'],
  verAhorro: ['brote', 'oliva'],
  ponerDia: ['calendario', 'oliva'],
};

export interface PropsQuePuedesHacer {
  readonly de: IdDeTema | IdDeLeccion;
  /** Lo que lo presenta. Ya traducido por quien llama. */
  readonly intro: string;
}

export function QuePuedesHacer({ de, intro }: PropsQuePuedesHacer) {
  const { t } = useTranslation();
  const { finanzas, libro, hoy, ir } = useEnFinanzas();
  return (
    <Seccion
      titulo={t('finanzas.mayordomia.partes.aplicacion.titulo')}
      descripcion={t('finanzas.mayordomia.partes.aplicacion.descripcion')}
    >
      <Texto>{intro}</Texto>
      <GrupoFilas>
        {quePuedesHacer(de, finanzas, libro, hoy).map(({ id, vista, nombre = '' }) => {
          const [icono, tinte] = ASPECTO[id];
          return (
            <Fila
              key={id}
              icono={icono}
              tinte={tinte}
              titulo={t(`finanzas.mayordomia.pasos.${id}.titulo`, { nombre })}
              detalle={t(`finanzas.mayordomia.pasos.${id}.detalle`, { nombre })}
              alPulsar={() => ir(vista)}
            />
          );
        })}
      </GrupoFilas>
    </Seccion>
  );
}
