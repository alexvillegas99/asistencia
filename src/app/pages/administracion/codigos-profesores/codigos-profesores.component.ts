import { Component } from '@angular/core';
import { AuthService } from '../../../services/auth.service';
import { UsuariosService } from '../../../services/usuarios.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-codigos-profesores',
  standalone: true,
  imports: [],
  templateUrl: './codigos-profesores.component.html',
  styleUrl: './codigos-profesores.component.scss'
})
export class CodigosProfesoresComponent {

  constructor(public readonly authService:AuthService,
    private readonly usuariosService:UsuariosService
  ) {
  }


    generarCodigo() {
      this.usuariosService.obtenerCodigo(this.authService.user._id).subscribe({
        next: (data: any) => {
          console.log(data);
          this.copiarAlPortapapeles(data.codigo); // Copiar automáticamente
    
          Swal.fire({
            title: '¡Código copiado!',
            text: `Código: ${data.codigo}`,
            icon: 'success',
            timer: 3000, // Cierra el mensaje automáticamente después de 3 segundos
            showConfirmButton: false, // No mostrar el botón de "Aceptar"
          });
        },
        error: () => {
          Swal.fire('¡Error!', 'Ocurrió un error al generar el código.', 'error');
        },
      });

      
    }

    copiarAlPortapapeles(texto: string) {
      navigator.clipboard.writeText(texto).then(() => {
        console.log('Código copiado al portapapeles:', texto);
      }).catch(err => {
        console.error('Error al copiar al portapapeles:', err);
      });
    }
    
}
