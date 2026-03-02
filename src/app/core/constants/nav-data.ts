// navbar-data.ts
import { INavbarData } from '../helpers/helper';

export type Rol = 'ADMIN' | 'PROFESOR' | 'PSICOLOGO' | 'ASESOR';

export const NAVBARDATA: INavbarData[] = [
  // ===== Gestión / sólo ADMIN =====
  {
    routeLink: '/cursos', // Asistentes
    icon: 'assets/menu/asistentes.png',
    label: 'Asistentes',
    items: [],
    roles: ['ADMIN', 'PROFESOR', 'PSICOLOGO', 'ASESOR'] as Rol[], // lectura/escritura según permisos abajo
  },
  {
    routeLink: '/usuarios',
    icon: 'assets/menu/usuarios.png',
    label: 'Usuarios',
    items: [],
    roles: ['ADMIN'] as Rol[],
  },
  {
    routeLink: '/notificaciones',
    icon: 'assets/menu/notificaciones.png',
    label: 'Notificaciones',
    items: [],
    roles: ['ADMIN'] as Rol[],
  },
  {
    routeLink: '/campanias',
    icon: 'assets/menu/megafono.png',
    label: 'Campañas',
    items: [],
    roles: ['ADMIN'] as Rol[],
  },
  {
    routeLink: '/asistentes-migrados',
    icon: 'assets/menu/migracion.png',
    label: 'Estudiantes Migrados',
    items: [],
    roles: ['ADMIN'] as Rol[],
  },

  // ===== Orientación Vocacional =====
  // Psicología: acceso total; Profesor/Asesor: solo lectura (control en permisos)
  {
    routeLink: '/orientacion-vocacional',
    icon: 'assets/menu/psicologia.png',
    label: 'Orientación Vocacional',
    items: [],
    roles: ['ADMIN', 'PSICOLOGO', 'PROFESOR', 'ASESOR'] as Rol[],
  },

  {
    routeLink: '/justificacion-faltas',
    icon: 'assets/menu/justificacion.png',
    label: 'Justificación de Faltas',
    items: [],
    roles: ['ADMIN', 'PROFESOR', 'PSICOLOGO', 'ASESOR'] as Rol[],
  },
    {
    routeLink: '/calificacion-asesores',
    icon: 'assets/menu/operador.png',
    label: 'Calificacion asesores',
    items: [],
    roles: ['ADMIN','ASESOR'] as Rol[],
  },
 {
    routeLink: 'calificaciones-profesores',
    icon: 'assets/menu/calificacion.png',
    label: 'Calificacion Profesores',
    items: [],
    roles: ['ADMIN'] as Rol[],
  },
  // ===== Reportes (acceso total para los 3 perfiles + admin) =====
  {
    routeLink: '/reportes',
    icon: 'assets/menu/reportes.png',
    label: 'Reportes',
    items: [],
    roles: ['ADMIN', 'PROFESOR', 'PSICOLOGO', 'ASESOR'] as Rol[],
  },

  // ===== Perfil (visible para todos) =====
  {
    routeLink: '/perfil',
    icon: 'assets/icons/codigo.png',
    label: 'Perfil',
    items: [], // sin roles => público dentro del panel
  },
  {
    routeLink: '#',
    icon: 'assets/menu/skool.png',
    label: 'Skool',
    items: [
       {
        routeLink: '/skool/comunidades',
        icon: 'assets/menu/comunidad.png',
        label: 'Comunidad',
        items: [], // sin roles => público dentro del panel
      },
      {
        routeLink: '/skool/cursos',
        icon: 'assets/menu/cursosk.png',
        label: 'Cursos',
        items: [], // sin roles => público dentro del panel
      },

    ], // sin roles => público dentro del panel
  },

  // ===== Notas de Estudiantes (acceso total para los 3 perfiles + admin) =====
  {
    routeLink: '/notas-estudiantes',
    icon: 'assets/menu/calificaciones.png',
    label: 'Notas de Estudiantes',
    items: [],
    roles: ['ADMIN', 'PROFESOR', 'PSICOLOGO', 'ASESOR'] as Rol[],
  },
];
