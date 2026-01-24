import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../env/env.prod';

@Injectable({
  providedIn: 'root',
})
export class CursoService {
  private baseUrl = environment.apiUrl + '/cursos';

  constructor(private http: HttpClient) {}

  /**
   * Obtener todos los cursos.
   * @returns Lista de cursos.
   */
  getCursos(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}`);
  }

  /**
   * Agregar un nuevo curso.
   * @param curso Datos del curso.
   * @returns Curso agregado.
   */
  addCurso(curso: { nombre: string; estado: string }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}`, curso);
  }


  /**
   * Obtener un curso por ID.
   * @param cursoId ID del curso.
   * @returns Curso encontrado.
   */
  getCurso(cursoId: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/${cursoId}`);
  }

  /**
   * Editar un curso existente.
   * @param cursoId ID del curso.
   * @param curso Datos actualizados del curso.
   * @returns Curso actualizado.
   */
  updateCurso(cursoId: string, curso: { nombre: string; estado: string }): Observable<any> {
    return this.http.patch<any>(`${this.baseUrl}/${cursoId}`, curso);
  }

  /**
   * Eliminar un curso.
   * @param cursoId ID del curso.
   * @returns Respuesta de eliminación.
   */
  deleteCurso(cursoId: string): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/${cursoId}`);
  }
}
