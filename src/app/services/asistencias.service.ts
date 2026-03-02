import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../env/env.prod';
import Swal from 'sweetalert2';

@Injectable({
  providedIn: 'root',
})
export class AsistenciasService {
  getAsistenciasV2(selectedCursoId: string) {
    return this.http.get<any[]>(
      `${this.baseUrl}/v2?idCurso=${selectedCursoId}`,
    );
  }
  private baseUrl = environment.apiUrl + '/asistencias';

  constructor(private http: HttpClient) {}

  createAsistencia(asistencia: {
    cedula: string;
    fecha: string;
    hora: string;
  }): Observable<any> {
    return this.http.post(`${this.baseUrl}`, asistencia);
  }

  getAsistencias(idCurso: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}?idCurso=${idCurso}`);
  }

  getAsistenciasGlobal(param: string): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.baseUrl}/global/busqueda?param=${param}`,
    );
  }

  getAsistenciasByDate(fecha: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/by-date`, {
      params: { fecha },
    });
  }
  registrarAsistencia(cedula: string, cursoId: string) {
    const body = { cedula, cursoId };

    return this.http.post(`${this.baseUrl}/registrar`, body);
  }

  buscarGlobal(term: string, from?: string, to?: string): Observable<any[]> {
    let params = new HttpParams().set('term', term);
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);

    return this.http.get<any[]>(`${this.baseUrl}/buscar-sin-curso`, { params });
  }

  getJustificadasPorCedula(cedula: string, cursoId: string): Observable<any> {
    const params = new HttpParams()
      .set('cedula', cedula)
      .set('cursoId', cursoId);

    return this.http.get<any>(`${this.baseUrl}/por-cedula/justificadas`, {
      params,
    });
  }
}
