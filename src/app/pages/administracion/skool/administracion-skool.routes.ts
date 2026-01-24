import { Routes } from '@angular/router';


export const ADMIN_SKOOL_ROUTES: Routes = [
  {
    path: '',
    //canActivate: [authGuard, roleGuard],
    data: { roles: ['admin', 'instructor'] },
    children: [
      { path: '', redirectTo: 'cursos', pathMatch: 'full' },
      {
        path: 'comunidades',
        loadChildren: () =>
          import('./community/comunidades.routes').then(m => m.COMUNIDADES_ADMIN_ROUTES),
      },
      {
        path: 'cursos',
        loadChildren: () =>
          import('./cursos/cursos.routes').then(m => m.CURSOS_ADMIN_ROUTES),
      },
    ],
  },
];
