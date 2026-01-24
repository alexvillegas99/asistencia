
// src/app/pages/administracion/skool/cursos/curso-admin.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../../env/env.prod';

export type CourseStatus = 'draft' | 'published' | 'archived';
export type CourseVisibility = 'public' | 'private';

export interface MediaRef {
  _id: string;
  url?: string;
  kind?: 'image' | 'video' | 'file';
  mimeType?: string;
  width?: number;
  height?: number;
}

export interface CommunityRef {
  _id: string;
  name?: string;
  slug?: string;
}

export interface Curso {
  id: string;
  title: string;
  slug: string;
  description?: string;
  category?: string;

  communityId: string;
  community?: CommunityRef;

  coverMediaId?: string;
  cover?: MediaRef;
  coverUrl?: string;

  status: CourseStatus;
  visibility: CourseVisibility;
  sortIndex?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCoursePayload {
  communityId: string;
  title: string;
  slug: string;
  category?: string;
  description?: string;
  visibility?: CourseVisibility;
  status?: CourseStatus;
  sortIndex?: number;
  coverMediaId?: string;
  coverImageBase64?: string;
  coverImageContentType?: string;
}

export interface UpdateCoursePayload extends Partial<CreateCoursePayload> {}

export interface ListCoursesParams {
  q?: string;
  communityId?: string;
  visibility?: CourseVisibility | '';
  status?: CourseStatus | '';
  sort?: string;
  page?: number;
  limit?: number;
  skip?: number;
}

export interface ListCoursesResponse {
  items: Curso[];
  total: number;
}

@Injectable({ providedIn: 'root' })
export class CursoAdminService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/skool/courses`;

  // ------- mappers -------
  private mapCourse = (api: any): Curso => {
    const id = api?.id ?? api?._id;

    const rawCommunity = api?.communityId;
    const communityId =
      typeof rawCommunity === 'string'
        ? rawCommunity
        : rawCommunity?._id ?? rawCommunity?.id ?? '';

    const community: CommunityRef | undefined =
      rawCommunity && typeof rawCommunity === 'object'
        ? { _id: rawCommunity._id ?? rawCommunity.id, name: rawCommunity.name, slug: rawCommunity.slug }
        : undefined;

    const rawCover = api?.coverMediaId;
    const coverMediaId =
      typeof rawCover === 'string'
        ? rawCover
        : rawCover?._id ?? rawCover?.id;

    const cover: MediaRef | undefined =
      rawCover && typeof rawCover === 'object'
        ? {
            _id: rawCover._id ?? rawCover.id,
            url: rawCover.url,
            kind: rawCover.kind,
            mimeType: rawCover.mimeType,
            width: rawCover.width,
            height: rawCover.height,
          }
        : undefined;

    return {
      id: String(id),
      title: api?.title ?? '',
      slug: api?.slug ?? '',
      description: api?.description ?? '',
      category: api?.category ?? undefined,

      communityId: String(communityId || ''),
      community,

      coverMediaId: coverMediaId ? String(coverMediaId) : undefined,
      cover,
      coverUrl: cover?.url ?? api?.coverUrl,

      status: (api?.status as CourseStatus) ?? (api?.published ? 'published' : 'draft'),
      visibility: (api?.visibility as CourseVisibility) ?? 'private',
      sortIndex: api?.sortIndex,
      createdAt: api?.createdAt,
      updatedAt: api?.updatedAt,
    };
  };

  private buildListParams(opts: ListCoursesParams): HttpParams {
    let params = new HttpParams();

    if (opts?.q) params = params.set('q', opts.q);
    if (opts?.communityId) params = params.set('communityId', opts.communityId);
    if (opts?.visibility) params = params.set('visibility', String(opts.visibility));
    if (opts?.status) params = params.set('status', String(opts.status));
    if (opts?.sort) params = params.set('sort', opts.sort);

    const limit = Number.isFinite(opts?.limit as number) ? Number(opts!.limit) : 12;
    let skip = 0;
    if (typeof opts?.skip === 'number') {
      skip = Math.max(0, opts.skip!);
    } else if (typeof opts?.page === 'number' && opts.page! > 0) {
      skip = (opts.page! - 1) * limit;
    }
    params = params.set('limit', String(limit));
    params = params.set('skip', String(skip));
    return params;
  }

  // ------- endpoints -------
  list(opts: ListCoursesParams = {}): Observable<ListCoursesResponse> {
    const params = this.buildListParams(opts);
    return this.http.get<any>(this.base, { params }).pipe(
      map((r) => {
        const rows: any[] =
          Array.isArray(r?.items) ? r.items :
          Array.isArray(r?.data) ? r.data :
          Array.isArray(r) ? r :
          [];
        const items = rows.map(this.mapCourse);
        const total =
          typeof r?.total === 'number'
            ? r.total
            : typeof r?.count === 'number'
            ? r.count
            : items.length;
        return { items, total };
      })
    );
  }

  get(id: string): Observable<Curso> {
    return this.http.get<any>(`${this.base}/${id}`).pipe(map(this.mapCourse));
    // si tu backend tiene /:id poblado, perfecto; si no, igual normalizamos
  }

  create(body: CreateCoursePayload): Observable<Curso> {
    return this.http.post<any>(this.base, body).pipe(map(this.mapCourse));
  }

  update(id: string, body: UpdateCoursePayload): Observable<Curso> {
    return this.http.patch<any>(`${this.base}/${id}`, body).pipe(map(this.mapCourse));
  }

  remove(id: string): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`${this.base}/${id}`);
  }

  setPublished(id: string, publish: boolean): Observable<Curso> {
    return this.update(id, { status: publish ? 'published' : 'draft' });
  }

  setArchived(id: string, archived: boolean): Observable<Curso> {
    return this.update(id, { status: archived ? 'archived' : 'draft' });
  }
   findOne(id: string) {
    return this.http.get<Curso>(`${this.base}/skool/courses/${id}`);
  }
}
