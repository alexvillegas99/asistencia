// src/app/admin/skool/sections/section-admin.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../../../env/env.prod';

export type SectionStatus = 'draft' | 'published' | 'archived';

export interface SkoolSection {
  _id: string;
  courseId: string;
  title: string;
  summary?: string;
  sortIndex: number;
  status: SectionStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateSectionInput {
  title: string;
  summary?: string;
  status?: SectionStatus;
}

export interface UpdateSectionInput {
  title?: string;
  summary?: string;
  status?: SectionStatus;
}

@Injectable({ providedIn: 'root' })
export class SectionAdminService {
  private http = inject(HttpClient);
  private API = environment.apiUrl; // p.ej. https://tu-api.com/api

  listByCourse(courseId: string) {
    console.log('Listing sections for courseId:', courseId);
    return this.http.get<SkoolSection[]>(`${this.API}/skool/courses/${courseId}/sections`);
  }

  create(courseId: string, body: CreateSectionInput) {
    console.log(courseId)
    return this.http.post<SkoolSection>(`${this.API}/skool/courses/${courseId}/sections`, body);
  }

  update(id: string, body: UpdateSectionInput) {
    return this.http.patch<SkoolSection>(`${this.API}/skool/sections/${id}`, body);
  }

  remove(id: string) {
    return this.http.delete<{ ok: boolean; error?: string }>(`${this.API}/skool/sections/${id}`);
  }

  reorder(courseId: string, ids: string[]) {
    return this.http.patch<SkoolSection[]>(
      `${this.API}/skool/courses/${courseId}/sections/reorder`,
      { ids }
    );
  }

  // Para armar temario completo si lo necesitas
  curriculum(courseId: string) {
    return this.http.get<any[]>(`${this.API}/skool/courses/${courseId}/curriculum`);
  }
}
