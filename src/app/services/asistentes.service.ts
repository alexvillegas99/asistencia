import { environment } from './../../env/env.prod';
import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import Swal from 'sweetalert2';

@Injectable({
  providedIn: 'root',
})
export class AsistentesService {
  cambiarCurso(payload: { cedula: any; cursoId: string }) {
    return this.http.post(`${this.baseUrl}/cambiar-curso`, payload);
  }
  private baseUrl = environment.apiUrl + '/asistentes';

  constructor(private http: HttpClient) {}

  getAllAsistentes(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}`);
  }

  createAsistente(asistente: {
    cedula: string;
    nombre: string;
    curso: string;
  }): Observable<any> {
    console.log(asistente);
    return this.http.post(`${this.baseUrl}`, asistente);
  }

  updateAsistente(
    id: string,
    asistente: { nombre: string; cedula: string }
  ): Observable<any> {
    console.log(asistente);
    return this.http.patch(`${this.baseUrl}/${id}`, asistente);
  }

  deleteAsistente(id: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/${id}`);
  }

  uploadExcel(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/batch`, data);
  }

  downloadExcel(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/download-excel`, {
      responseType: 'blob',
    });
  }

  downloadPdf(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/download-pdf`, {
      responseType: 'blob',
    });
  }

  generateQr(body: any): void {
    this.http
      .post(`${this.baseUrl}/generate-qr`, body, {
        responseType: 'blob',
      })
      .subscribe(
        (blob) => {
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${body.cedula}-${body.nombre}.png`; // Nombre del archivo
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        },
        (error) => {
          console.error('Error al generar QR:', error);
          Swal.fire('Error', 'No se pudo generar el código QR', 'error');
        }
      );
  }
   getAsistenciasGlobal(param:string): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/global/busqueda?param=${param}`);
  }
  getAsistentesByCurso(cursoId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/${cursoId}`);
  }

  generateQrForAsistente(id: any) {
    this.http
      .get(`${this.baseUrl}/generate-qr-zip/${id}`, { responseType: 'blob' })
      .subscribe(
        (blob) => {
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `qr_asistentes_curso_${id}.zip`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        },
        (error) => {
          console.error('Error al generar QR ZIP:', error);
          Swal.fire(
            'Error',
            'No se pudo generar el archivo ZIP con los códigos QR',
            'error'
          );
        }
      );
  }

  todosAsistentes(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/todos/asistentes`);
  }

  actualizarOrientacionVocacional(id: string, data: any): Observable<any> {
    return this.http.put(`${this.baseUrl}/orientacion-vocacional/${id}`, data);
  }

  obtenerNotas(user: string): Observable<any> {
    return this.http.get<any>(
      `${environment.apiUrl}/moodle/courses/with-grades?username=${user}`
    );
  }

    obtenerNotasV2(user: string): Observable<any> {
    return this.http.get<any>(
      `${environment.apiUrl}/moodle/courses/with-gradesv2?username=${user}`
    );
  }

  migrarCursoPorId(id: string) {
    return this.http.post<any>(`${this.baseUrl}/curso/${id}`, {});
  }

  migrarTodos() {
    return this.http.post<any>(`${this.baseUrl}/migrar/todo`, {});
  }

  buscarMigrados(data: any) {
    const { page, limit, filter = '' } = data;
    return this.http.get(
      `${this.baseUrl}/migrados/buscar?search=${encodeURIComponent(
        filter || ''
      )}&page=${page}&limit=${limit}`
    );
  }

  descargarMigradosExcel(filter: string) {
    const params = new HttpParams().set('search', filter || '');
    return this.http.get(`${this.baseUrl}/migrados/export`, {
      params,
      responseType: 'blob',
    });
  }
  descargarMigradosExcelTodos() {
    // sin params => exporta todo
    return this.http.get('/asistentes/migrados/export', {
      responseType: 'blob',
    });
  }

  buscarPorCedula(cedula: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/buscar/por-cedula/${cedula}`);
  }

 actualizarCursosAsistente(cedula: string, cursos: string[]) {
  return this.http.post<any>(
    `${this.baseUrl}/actualizar-cursos/multiple`,
    { cedula, cursos }
  );
}

}
