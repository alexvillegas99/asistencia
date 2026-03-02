import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../env/env.prod';

@Injectable({ providedIn: 'root' })
export class EvaluacionesService {

  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/evaluaciones`; // ajusta URL

  // ===== EVALUACIONES =====

  obtenerEvaluaciones(): Observable<any[]> {
    return this.http.get<any[]>(this.api);
  }

  crearEvaluacion(data: any): Observable<any> {
    return this.http.post(this.api, data);
  }

  actualizarEvaluacion(id: string, data: any): Observable<any> {
    return this.http.patch(`${this.api}/${id}`, data);
  }

  // ===== CALIFICACIONES =====

  obtenerCalificaciones(params: any): Observable<any[]> {
    return this.http.get<any[]>(`${this.api}/calificaciones`, {
      params
    });
  }

  crearCalificacion(data: any): Observable<any> {
    return this.http.post(`${this.api}/calificaciones`, data);
  }
}
