import { Routes } from '@angular/router';

export const COMUNIDADES_ADMIN_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./community-list.component').then(
        (m) => m.CommunityListComponent
      ),
  }
];
