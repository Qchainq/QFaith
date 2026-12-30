// Las pantallas de organizar la iglesia, para mirarlas todas de una vez: sin nada y llenas.
import type { ReactElement } from 'react';

import { PublicarContenedor } from '@modules/sermones/screens/PublicarContenedor';
import { crearIglesiaEnMemoria } from '@shared/testing/iglesiaEnMemoria';
import { sinOrganizar } from '@shared/testing/organizarEnMemoria';

import { AvisarDeLaIglesia } from '../screens/AvisarDeLaIglesia';
import { CrearContenedor } from '../screens/CrearContenedor';
import { DatosContenedor } from '../screens/DatosContenedor';
import { EscribirGrupoContenedor } from '../screens/EscribirGrupoContenedor';
import { EventosContenedor, type QueEvento } from '../screens/EventosContenedor';
import { GrupoContenedor } from '../screens/GrupoContenedor';
import { OrganizarContenedor, type PorDondeEmpezar } from '../screens/OrganizarContenedor';
import { PantallaCodigo } from '../screens/PantallaCodigo';
import { PantallaInvitacion } from '../screens/PantallaInvitacion';
import { PantallaPersona } from '../screens/PantallaPersona';
import { PersonasContenedor } from '../screens/PersonasContenedor';
import { SobreContenedor } from '../screens/SobreContenedor';

const nada = (): undefined => undefined;
const YO = 'usuario-1';

const memoria = crearIglesiaEnMemoria();
memoria.entra(YO, 'Marta', 'administrator');
memoria.entra('ana', 'Ana', 'leader');
memoria.entra('sin-nombre', null);
memoria.grupo('g1', 'Jóvenes', YO, 'ana');
Object.assign(memoria.datos.grupos[0]!, {
  leader_user_id: 'ana',
  description: 'Leemos juntos y oramos unos por otros.',
  meeting_schedule: { dias: [5], hora: '20:00', lugar: 'Salón 2' },
});
memoria.datos.eventos.push({
  id: 'e1',
  church_id: 'iglesia-1',
  group_id: 'g1',
  title: 'Noche de alabanza',
  description: 'Trae a quien quieras.',
  location: 'Salón 2',
  starts_at: new Date().toISOString(),
  ends_at: null,
  capacity: 20,
  registration_required: true,
  status: 'scheduled',
});
memoria.datos.inscripciones.push({
  id: 'i1',
  event_id: 'e1',
  user_id: 'ana',
  status: 'registered',
});
memoria.aparte.sermones.push({
  id: 's1',
  iglesiaId: 'iglesia-1',
  titulo: 'Sobre el perdón',
  quienPredico: 'Pablo',
  fecha: '2026-08-23',
  pasajes: ['Mateo 18:21-35'],
  resumen: null,
  video: null,
  audio: null,
  estado: 'draft',
});

const { iglesia: repositorio, organizar } = memoria.para(YO);
const quien = { usuarioId: YO, encargo: 'administrator', llevaGrupos: [] } as const;
const suya = {
  iglesia: {
    id: 'iglesia-1',
    nombre: 'Iglesia de prueba',
    slug: 'iglesia-de-prueba',
    descripcion: null,
    ciudad: 'Madrid',
    pais: 'ES',
  },
  membresia: {
    id: memoria.datos.membresias[0]!.id,
    iglesiaId: 'iglesia-1',
    usuarioId: YO,
    rol: 'administrator',
    estado: 'active',
    nombre: 'Marta',
    desde: null,
  },
} as const;
const comun = { iglesia: suya.iglesia, quien, repositorio: organizar, alVolver: nada };

const organizando = (empezar: PorDondeEmpezar) => (
  <OrganizarContenedor
    suya={suya}
    empezar={empezar}
    iglesia={repositorio}
    organizar={organizar}
    alCerrar={nada}
  />
);
const eventos = (empezar: QueEvento) => <EventosContenedor {...comun} empezar={empezar} />;

export const PANTALLAS_DE_LA_IGLESIA: readonly (readonly [string, () => ReactElement])[] = [
  [
    'Crear mi iglesia',
    () => <CrearContenedor repositorio={organizar} alTerminar={nada} alCancelar={nada} />,
  ],
  [
    'Crear mi iglesia, cuando el servidor todavía no sabe',
    () => (
      <CrearContenedor repositorio={sinOrganizar(organizar)} alTerminar={nada} alCancelar={nada} />
    ),
  ],
  [
    'La invitación a mi iglesia',
    () => (
      <PantallaInvitacion nombre="El Olivo" codigo="el-olivo" alSeguir={nada} alCerrar={nada} />
    ),
  ],
  [
    'Sobre la iglesia',
    () => (
      <SobreContenedor
        suya={suya}
        repositorio={repositorio}
        organizar={organizar}
        alAvisar={nada}
        alCerrar={nada}
      />
    ),
  ],
  ['Organizar la iglesia', () => organizando({ que: 'inicio' })],
  ['Un grupo nuevo', () => organizando({ que: 'escribir', cual: 'grupo' })],
  ['Las personas de la iglesia', () => <PersonasContenedor {...comun} />],
  [
    'Una persona de la iglesia',
    () => (
      <PantallaPersona
        persona={{
          membresiaId: 'm2',
          usuarioId: 'ana',
          nombre: 'Ana',
          encargo: 'leader',
          desde: null,
        }}
        soyYo={false}
        desde="Desde el 1 de enero de 2026"
        encargos={['administrator', 'pastor', 'leader', 'mentor', 'member']}
        trabajando={false}
        fallo={null}
        hecho={false}
        alDarEncargo={nada}
        alSacar={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Un grupo de la iglesia',
    () => (
      <GrupoContenedor
        {...comun}
        grupo={{
          id: 'g1',
          iglesiaId: 'iglesia-1',
          nombre: 'Jóvenes',
          clase: 'grupo',
          descripcion: 'Leemos juntos.',
          horario: { dias: [5], hora: '20:00', lugar: 'Salón 2' },
          quienLoLleva: 'ana',
        }}
        comoMiembro={repositorio}
        alEditar={nada}
        alPonerEvento={nada}
      />
    ),
  ],
  [
    'Cambiar un grupo',
    () => (
      <EscribirGrupoContenedor
        {...comun}
        grupo={{
          id: 'g1',
          iglesiaId: 'iglesia-1',
          nombre: 'Jóvenes',
          clase: 'grupo',
          descripcion: null,
          horario: null,
          quienLoLleva: 'ana',
        }}
        alGuardado={nada}
      />
    ),
  ],
  ['Los eventos que se organizan', () => eventos({ que: 'lista' })],
  ['Un evento que se organiza', () => eventos({ que: 'evento', id: 'e1' })],
  ['Un evento nuevo', () => eventos({ que: 'escribir', id: null, grupoId: null })],
  ['Los datos de la iglesia', () => <DatosContenedor {...comun} alCerrada={nada} />],
  [
    'Cambiar el código',
    () => (
      <PantallaCodigo
        codigo="el-olivo"
        alGuardar={async () => ({ cogido: false })}
        alCerrar={nada}
      />
    ),
  ],
  [
    'Publicar los sermones de la iglesia',
    () => (
      <PublicarContenedor
        iglesia={suya.iglesia}
        repositorio={organizar}
        miNombre="Marta"
        alVolver={nada}
      />
    ),
  ],
  [
    'Avisar de un abuso en la iglesia',
    () => (
      <AvisarDeLaIglesia sobre="church" id="iglesia-1" repositorio={organizar} alCerrar={nada} />
    ),
  ],
];
