// src/app/shared/data/media-upload.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../env/env.prod';

export interface RequestUploadResp {
  mediaId: string;
  key: string;
  uploadUrl: string;
  contentType: string;
  publicUrlHint?: string;
  status: 'pending';
}

@Injectable({ providedIn: 'root' })
export class MediaUploadService {
  private http = inject(HttpClient);
  private API = environment.apiUrl;

 requestFileUpload(file: File, opts?: { scope?: string; communityId?: string; entityId?: string }) {
    return this.http.post<RequestUploadResp>(`${this.API}/media/request-upload`, {
      kind: guessKind(file.type),          // 'file' | 'image' | 'video'
      filename: file.name,
      contentType: file.type || 'application/octet-stream',
      size: file.size,
      scope: opts?.scope ?? 'lesson-attachment',
      communityId: opts?.communityId,
      entityId: opts?.entityId,
    });
  }

  // PUT a S3 (sin progreso). Si quieres progreso, ver alternativa más abajo.
  async putToS3(uploadUrl: string, file: File, contentType: string) {
    const res = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      body: file,
    });
    if (!res.ok) throw new Error('S3 upload failed');
  }

  complete(key: string) {
    return this.http.post<{ ok: boolean; mediaId: string; key: string; url: string; status: 'ready' }>(
      `${this.API}/media/complete`,
      { key }
    );
  }
/*
  requestFileUpload(file: File, opts?: { scope?: string }) {
    const body = {
      filename: file.name,
      contentType: file.type || 'application/octet-stream',
      size: file.size,
      scope: opts?.scope ?? 'lesson-attachment',
    };
    // ✅ /api/media/files/presign
    return this.http.post<{ uploadUrl: string; key: string; contentType: string }>(
      `${this.API}/media/presign`, body
    );
  }

  completeFile(key: string) {
    // ✅ /api/media/files/complete
    return this.http.post<{ mediaId: string; key: string; url?: string }>(
      `${this.API}/media/complete`, { key }
    );
  } */
}
function guessKind(mime: string | undefined): 'file'|'image'|'video' {
  if (!mime) return 'file';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  return 'file';
}
