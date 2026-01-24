import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  SkoolCommunity,
  ListCommunitiesParams,
} from './community.model';
import { environment } from '../../../../../env/env.prod';

@Injectable({ providedIn: 'root' })
export class CommunityAdminService {
  private http = inject(HttpClient);
  private base = environment.apiUrl + '/skool/communities'; // ajusta si usas globalPrefix distinto

  /** Normaliza id y posibles envoltorios {items|data|results} */
  private normalizeArrayResponse = (r: any): SkoolCommunity[] => {
    const rows: any[] =
      Array.isArray(r)        ? r :
      Array.isArray(r?.items) ? r.items :
      Array.isArray(r?.data)  ? r.data  :
      Array.isArray(r?.results)? r.results : [];

    return rows.map((x: any) => ({ ...x, id: x?.id ?? x?._id }));
  };

  list(params: any = {}): Observable<{ items: SkoolCommunity[]; total: number }> {
    let hp = new HttpParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') hp = hp.set(k, String(v));
    });

    return this.http.get<any>(this.base, { params: hp }).pipe(
      map((r) => {
        const items = this.normalizeArrayResponse(r);
        const total =
          typeof r?.total === 'number' ? r.total :
          typeof r?.count === 'number' ? r.count :
          typeof r?.meta?.total === 'number' ? r.meta.total :
          items.length;
        return { items, total };
      })
    );
  }

  find(id: string): Observable<SkoolCommunity> {
    return this.http.get<any>(`${this.base}/${id}`).pipe(
      map((x) => ({ ...x, id: x?.id ?? x?._id }))
    );
  }

  create(dto: Partial<SkoolCommunity>): Observable<SkoolCommunity> {
    return this.http.post<any>(this.base, dto).pipe(
      map((x) => ({ ...x, id: x?.id ?? x?._id }))
    );
  }

  update(id: string, dto: Partial<SkoolCommunity>): Observable<SkoolCommunity> {
    return this.http.patch<any>(`${this.base}/${id}`, dto).pipe(
      map((x) => ({ ...x, id: x?.id ?? x?._id }))
    );
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
