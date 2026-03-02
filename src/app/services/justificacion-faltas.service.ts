import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../env/env.prod';

@Injectable({ providedIn: 'root' })
export class JustificacionFaltasService {
  private baseUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getAsistentePorCedula(cedula: string): Observable<any> {
    return this.http.get(
      `${this.baseUrl}/asistentes/info/cedula/${cedula}`
    );
  }

   getAsistenteGeneral(param: string): Observable<any> {
    return this.http.get(
      `${this.baseUrl}/asistentes/buscar/estudiante?q=${param}`
    );
  }

  getAsistencias(cedula: string, cursoId: string): Observable<any> {
    return this.http.get(
      `${this.baseUrl}/asistencias/por-cedula`,
      { params: { cedula, cursoId } }
    );
  }

  justificarFalta(payload: { cedula: string; cursoId: string; fecha: string ,observacion:string;usuario:string}) {
    return this.http.post(
      `${this.baseUrl}/asistencias/justificar-falta`,
      payload
    );
  }
}
