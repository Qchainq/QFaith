// Quién está en la iglesia, y lo de cada persona.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { SIN_ABRIR } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import { diaDe, fechaBreve } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { CodigoDeIglesia } from '../components/CodigoDeIglesia';
import type { ParaOrganizar } from '../components/comunesDeOrganizar';
import { BuscarPersona, ListaDePersonas } from '../components/ListaDePersonas';
import { useAccionDeOrganizar, usePersonasDeIglesia } from '../hooks/useOrganizar';
import { encargosQuePuedeDar, puedeSacar } from '../models/organizar';
import { ordenarPersonas } from '../use-cases/personas';
import { PantallaPersona } from './PantallaPersona';

export function PersonasContenedor({ iglesia, quien, repositorio, alVolver }: ParaOrganizar) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const legible = useFechaLegible();
  const [abierta, setAbierta] = useState<string | null>(null);
  const [buscado, setBuscado] = useState('');
  const sitio = useRef(SIN_ABRIR);
  const personas = usePersonasDeIglesia(iglesia.id, repositorio);
  const accion = useAccionDeOrganizar(repositorio);
  const titulo = t('iglesia.organizar.partes.personas.titulo');

  const sinCargar = cargaFallida(personas);
  if (sinCargar !== null) {
    return <PantallaConError titulo={titulo} carga={sinCargar} alVolver={alVolver} />;
  }
  if (personas.data === undefined) {
    return (
      <PantallaBase titulo={titulo} mensajeCargando={t('comun.cargando')} alVolver={alVolver} />
    );
  }

  const persona = personas.data.find(({ membresiaId }) => membresiaId === abierta);
  const cerrar = (): void => {
    setAbierta(null);
    accion.reset();
  };
  const desde = (cuando: string | null, enFecha: (dia: string) => string): string | null =>
    cuando === null ? null : t('iglesia.persona.desde', { fecha: enFecha(diaDe(cuando)) });
  // En la lista, en una sola línea.
  const hoy = diaDe(new Date().toISOString());
  const breve = (dia: string): string => fechaBreve(dia, i18n.language, hoy);

  if (persona !== undefined) {
    return (
      <PantallaPersona
        key={persona.membresiaId}
        persona={persona}
        soyYo={persona.usuarioId === quien.usuarioId}
        desde={desde(persona.desde, legible)}
        encargos={encargosQuePuedeDar(quien, persona)}
        trabajando={accion.isPending}
        fallo={falloDeLoUltimo([accion, 'errores.cambio'])}
        hecho={accion.isSuccess}
        alDarEncargo={(encargo) =>
          accion.mutate({ hacer: 'darEncargo', membresiaId: persona.membresiaId, encargo })
        }
        alSacar={
          puedeSacar(quien, persona)
            ? () =>
                accion.mutate(
                  { hacer: 'sacar', membresiaId: persona.membresiaId },
                  { onSuccess: cerrar },
                )
            : undefined
        }
        alVolver={cerrar}
      />
    );
  }

  return (
    <PantallaBase
      titulo={titulo}
      descripcion={iglesia.nombre}
      alVolver={alVolver}
      bajoElTitulo={
        <BuscarPersona cuantas={personas.data.length} buscado={buscado} alBuscar={setBuscado} />
      }
    >
      <ListaDePersonas
        personas={ordenarPersonas(personas.data)}
        buscado={buscado}
        sitio={sitio}
        detalleDe={({ encargo, desde: cuando }) =>
          [t(`iglesia.roles.${encargo}`), desde(cuando, breve)].filter(Boolean).join(' · ')
        }
        alPrincipio={
          personas.data.length > 1 ? null : (
            <View style={{ gap: espaciado.ml }}>
              <Texto tono="secundario">{t('iglesia.persona.soloTu')}</Texto>
              <CodigoDeIglesia nombre={iglesia.nombre} codigo={iglesia.slug} />
            </View>
          )
        }
        alTocar={({ membresiaId }) => setAbierta(membresiaId)}
      />
    </PantallaBase>
  );
}
