import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../env/env.prod';
import { catchError, map, of, tap } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  logout() {
    localStorage.removeItem('token');
    this.user = null;
    return of(true);
  }

  constructor(private readonly http:HttpClient) { }
  user:any;


  renewToken() {
    const token = localStorage.getItem('token');
    if (!token) {
      return of(false);
    }
    return this.http
      .get<any>(`${environment.apiUrl}/auth/refresh-token`)
      .pipe(
        tap((res) => {
          console.log(res);
          this.user = res.user;

          console.log(this.user);
          localStorage.setItem('token', res.token);
        }),
        map(() => true),
        catchError(() => of(false))
      );
  }

  login(email:string, password:string) {
    return this.http.post(`${environment.apiUrl}/auth/login`, {email, password});
  }
}
