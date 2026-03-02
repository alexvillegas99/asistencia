import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../env/env.prod';

@Injectable({ providedIn: 'root' })
export class RatingsService {
  private baseUrl = environment.apiUrl + '/ratings';

  constructor(private http: HttpClient) {}

  getAll() {
    return this.http.get<any[]>(this.baseUrl);
  }

  getByDate(from: string, to: string) {
    return this.http.get<any[]>(
      `${this.baseUrl}/by-date?from=${from}&to=${to}`
    );
  }
}
