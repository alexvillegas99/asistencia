import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../env/env.prod';

@Injectable({
  providedIn: 'root',
})
export class CampanaService {
  private baseUrl = environment.apiUrl + '/campanas';

  constructor(private http: HttpClient) {}

  getCampanas(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}`);
  }

  addCampana(data: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}`, data);
  }

  updateCampana(id: string, data: any): Observable<any> {
    return this.http.patch<any>(`${this.baseUrl}/${id}`, data);
  }

  deleteCampana(id: string): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/eliminar/${id}`);
  }
}