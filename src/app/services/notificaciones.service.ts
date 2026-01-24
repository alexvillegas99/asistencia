import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../env/env.prod';

@Injectable({
  providedIn: 'root',
})
export class NotificacionService {
  private baseUrl = environment.apiUrl + '/notificaciones';

  constructor(private http: HttpClient) {}

 
  getNotificaciones(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}`);
  }


  addNotificacion(data:any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/enviar`, data);
  }

  reenviarNotificacion(data: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/reenviar`, data);
  }

}
