import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../env/env.prod';

@Injectable({
  providedIn: 'root'
})
export class UsuariosService {

  constructor(private readonly http:HttpClient) { }


  eliminarUsuario(id: any) {
    return this.http.delete(`${environment.apiUrl}/usuarios/${id}`);
  }
  crearUsuario(arg0: any) {
    return this.http.post(`${environment.apiUrl}/usuarios`, arg0);
  }
  actualizarUsuario(arg0: any) {
    return this.http.patch(`${environment.apiUrl}/usuarios/${arg0._id}`, arg0);
  }
  obtenerUsuarios() {
   return this.http.get(`${environment.apiUrl}/usuarios`);
  }

  obtenerCodigo(id:any) {
    return this.http.get(`${environment.apiUrl}/codigos-profesores/generar/${id}`);
   }

   validarCodigo(id:any) {
    return this.http.get(`${environment.apiUrl}/codigos-profesores/vaidar/${id}`);
   }


}
