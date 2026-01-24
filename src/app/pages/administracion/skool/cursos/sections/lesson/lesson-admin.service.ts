// src/app/admin/skool/lessons/lesson-admin.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../../../../env/env.prod';

export type LessonStatus = 'draft'|'published'|'archived';
type Attachment = {
  _id?: string;
  mediaId?: string;
  url?: string;
  filename?: string;
  originalName?: string;
  mimeType?: string;
  size?: number;
  s3Key?: string;
  kind?: string;
};

type VideoMedia = {
  _id?: string;
  id?: string;
  url?: string;
  hlsUrl?: string;
  s3Key?: string;
  mimeType?: string;
  width?: number;
  height?: number;
};

export interface SkoolLesson {
  _id: string;
  courseId: string;
  sectionId: string;
  title: string;
  content?: string;
  durationSec?: number;
  isPreview?: boolean;
  sortIndex: number;
  status: LessonStatus;
  createdAt?: string;
  updatedAt?: string;
   attachments?: Attachment[];
  videoMediaId?: VideoMedia | string; // en tu template lees url/hlsUrl
}

export interface CreateLessonInput {
  courseId: string;
  title: string;
  content?: string;
  durationSec?: number;
  isPreview?: boolean;
  status?: LessonStatus;
}

export interface UpdateLessonInput {
  title?: string;
  content?: string;
  durationSec?: number;
  isPreview?: boolean;
  status?: LessonStatus;
  sectionId?: string; // mover de sección
}

@Injectable({ providedIn: 'root' })
export class LessonAdminService {
  private http = inject(HttpClient);
  private API = environment.apiUrl;

  listBySection(sectionId: string) {
    return this.http.get<SkoolLesson[]>(`${this.API}/skool/sections/${sectionId}/lessons`);
  }

  get(id: string) {
    return this.http.get<SkoolLesson>(`${this.API}/skool/lessons/${id}`);
  }

  create(sectionId: string, body: CreateLessonInput) {
    return this.http.post<SkoolLesson>(`${this.API}/skool/sections/${sectionId}/lessons`, body);
  }

  update(id: string, body: UpdateLessonInput) {
    return this.http.patch<SkoolLesson>(`${this.API}/skool/lessons/${id}`, body);
  }

  remove(id: string) {
    return this.http.delete<{ ok: boolean }>(`${this.API}/skool/lessons/${id}`);
  }

  reorder(sectionId: string, ids: string[]) {
    return this.http.patch<SkoolLesson[]>(
      `${this.API}/skool/sections/${sectionId}/lessons/reorder`,
      { ids }
    );
  }

   addAttachment(lessonId: string, mediaId: string) {
    return this.http.post(`${this.API}/skool/lessons/${lessonId}/attachments`, { mediaId });
  }

  removeAttachment(lessonId: string, mediaId: string) {
    return this.http.delete(`${this.API}/skool/lessons/${lessonId}/attachments/${mediaId}`);
  }
}
