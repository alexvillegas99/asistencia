import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  /*  {
    path: '',
    title: 'NIC PRE UNIVERSITARIO',
    loadComponent: () =>
      import('./pages/home/home.component').then((m) => m.HomeComponent),
  }, */
  {
    path: '',
    title: 'Login',
    loadComponent: () =>
      import('./pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'politicas-de-privacidad',
    title: 'Políticas de Privacidad',
    loadComponent: () =>
      import('./pages/politicas/politicas.component').then(
        (m) => m.PoliticasComponent
      ),
  },
  {
    path: '',
    canActivate: [AuthGuard],
    loadComponent: () =>
      import('./layout/layout.component').then((m) => m.LayoutComponent),
    children: [
      {
        path: 'cursos',
        title: 'Cursos',
        loadComponent: () =>
          import(
            './pages/administracion/asistentes/componentes/cursos-visor/cursos-visor.component'
          ).then((m) => m.CursosVisorComponent),
      },
      {
        path: 'cursos/:id/asistentes',
        title: 'Asistentes del curso',
        loadComponent: () =>
          import(
            './pages/administracion/asistentes/componentes/curso-asistentes/curso-asistentes.component'
          ).then((m) => m.CursoAsistentesComponent),
      },
      {
        path: 'reportes',
        title: 'Reportes',
        loadComponent: () =>
          import('./pages/administracion/reportes/reportes.component').then(
            (m) => m.ReportesComponent
          ),
      },
      {
        path: 'usuarios',
        title: 'Usuarios',
        loadComponent: () =>
          import('./pages/administracion/usuarios/usuarios.component').then(
            (m) => m.UsuariosComponent
          ),
      },
      {
        path: 'orientacion-vocacional',
        title: 'Orientación Vocacional',
        loadComponent: () =>
          import(
            './pages/administracion/orientacion-vocacional/orientacion-vocacional.component'
          ).then((m) => m.OrientacionVocacionalComponent),
      },
      {
        path: 'calificaciones-profesores',
        title: 'Califiaciones profesores',
        loadComponent: () =>
          import(
            './pages/administracion/calificaciones-profesores/calificaciones-profesores.component'
          ).then((m) => m.CalificacionesProfesoresComponent),
      },
      {
        path: 'notas-estudiantes',
        title: 'Notas de Estudiantes',
        loadComponent: () =>
          import(
            './pages/administracion/notas-estudiantes/notas-estudiantes.component'
          ).then((m) => m.NotasEstudiantesComponent),
      },
      {
        path: 'perfil',
        title: 'Perfil',
        loadComponent: () =>
          import(
            './pages/administracion/codigos-profesores/codigos-profesores.component'
          ).then((m) => m.CodigosProfesoresComponent),
      },
      {
        path: 'asistentes-migrados',
        title: 'Asistentes Migrados',
        loadComponent: () =>
          import(
            './pages/administracion/asistentes-migrados/asistentes-migrados.component'
          ).then((m) => m.AsistentesMigradosComponent),
      },
      {
        path: 'notificaciones',
        title: 'Notificaciones',
        loadComponent: () =>
          import(
            './pages/administracion/notificaciones/notificaciones.component'
          ).then((m) => m.NotificacionesComponent),
      },
      {
        path: 'campanias',
        title: 'Campanas',
        loadComponent: () =>
          import('./pages/administracion/campanas/campanas.component').then(
            (m) => m.CampanasComponent
          ),
      },
      {
        path: 'skool',
        loadChildren: () =>
          import(
            './pages/administracion/skool/administracion-skool.routes'
          ).then((m) => m.ADMIN_SKOOL_ROUTES),
      },
      {
        path: 'justificacion-faltas',
        title: 'Justificación de Faltas',
        loadComponent: () =>
          import(
            './pages/administracion/justificacion-faltas/justificacion-faltas.component'
          ).then((m) => m.JustificacionFaltasComponent),
      },
        {
        path: 'calificacion-asesores',
        title: 'Calificacion Asesores',
        loadComponent: () =>
          import(
            './pages/administracion/ratings/ratings-dashboard/ratings-dashboard.component'
          ).then((m) => m.RatingsDashboardComponent),
      }
    ],
  },

  {
    path: '**',
    redirectTo: '',
  },
];
