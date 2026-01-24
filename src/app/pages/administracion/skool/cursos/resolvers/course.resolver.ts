import { inject } from '@angular/core';
import { ResolveFn, ActivatedRouteSnapshot } from '@angular/router';
import { CursoAdminService } from '../curso-admin.service';

export const courseResolver: ResolveFn<any> = async (route: ActivatedRouteSnapshot) => {
  const id = route.paramMap.get('id');
  if (!id) return null;
  const svc = inject(CursoAdminService);
  return await svc.findOne(id).toPromise();
};
