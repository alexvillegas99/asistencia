import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent {
  email = localStorage.getItem('rememberedEmail') || '';
  password = '';
  showPassword = false;
  rememberEmail = !!this.email;
  loading = false;
  serverError = '';

  constructor(
    private readonly authService: AuthService,
    private readonly router: Router
  ) {}

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  onSubmit(form: NgForm) {
    this.serverError = '';
    if (form.invalid) {
      // Marca todo como tocado para mostrar errores
      Object.values(form.controls).forEach(c => c.markAsTouched());
      return;
    }

    this.loading = true;

    this.authService.login(this.email.trim(), this.password)
      .subscribe({
        next: (response: any) => {
          localStorage.setItem('token', response.accessToken);
          if (this.rememberEmail) {
            localStorage.setItem('rememberedEmail', this.email.trim());
          } else {
            localStorage.removeItem('rememberedEmail');
          }
          this.router.navigate(['/cursos']);
        },
        error: (err) => {
          // Intenta extraer mensaje del backend; cae en genérico si no existe
          const msg = err?.error?.message || err?.message || 'Credenciales inválidas';
          this.serverError = msg;
          Swal.fire({ title: 'Error', text: msg, icon: 'error' });
        }
      }).add(() => {
        this.loading = false;
      });
  }
}
