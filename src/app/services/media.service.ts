// media.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../env/env.prod';

@Injectable({ providedIn: 'root' })
export class MediaService {
  constructor(private http: HttpClient) {}

  uploadBase64(imageBase64: string, route = 'communities/avatar', contentType = 'image/png') {
    return this.http.post<any>(`${environment.apiUrl}/media`, {
      image: imageBase64,
      route,
      contentType
    });
  }
}
