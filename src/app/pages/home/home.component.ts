import { Component, ElementRef, ViewChild, OnInit } from '@angular/core';
import { BrowserMultiFormatReader } from '@zxing/browser';
import Swal from 'sweetalert2';
import { CommonModule } from '@angular/common';
import { AsistenciasService } from '../../services/asistencias.service';
import { UsuariosService } from '../../services/usuarios.service';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  standalone: true,
  imports: [CommonModule, FormsModule],
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent implements OnInit {
  constructor(
    private asistenciaService: AsistenciasService,
    private usuarioService: UsuariosService // Servicio para validar código
  ) {}

  @ViewChild('videoElement', { static: false })
  videoElement!: ElementRef<HTMLVideoElement>;

  private codeReader = new BrowserMultiFormatReader();
  scanning: boolean = false;
  private scanTimeout: any;

  codigoIngresado: string = ''; // Código ingresado en el formulario
  codigoValidado: boolean = false; // Si el código ha sido validado correctamente

  ngOnInit() {
    this.verificarCodigoAlmacenado();
  }

  // ✅ Validar código antes de escanear
  validarCodigo() {
    if (!this.codigoIngresado.trim()) {
      Swal.fire('Error', 'Ingrese un código válido.', 'error');
      return;
    }

    this.usuarioService.validarCodigo(this.codigoIngresado).subscribe({
      next: (response: any) => {
        if (response.valido) {
          localStorage.setItem('code', this.codigoIngresado); // Guardar en localStorage
          this.codigoValidado = true;
        } else {
          Swal.fire('Error', 'El código ya no es válido.', 'error');
          this.eliminarCodigoLocalStorage();
        }
      },
      error: () => {
        this.eliminarCodigoLocalStorage();
        Swal.fire('Error', 'No se pudo validar el código.', 'error');
      },
    });
  }

  // ✅ Verificar si hay un código válido en localStorage al cargar el componente
  verificarCodigoAlmacenado() {
    const codigoGuardado = localStorage.getItem('code');
    if (codigoGuardado) {
      this.codigoValidado = true;
    }
  }

  // ✅ Eliminar código del localStorage si ya no es válido
  eliminarCodigoLocalStorage() {
    localStorage.removeItem('code');
    this.codigoValidado = false;
  }
  validarCodigoAntesDeEscanear() {
    //Validar si el codigo aun es valido.

    this.usuarioService.validarCodigo(localStorage.getItem('code')).subscribe({
      next: (response: any) => {
        if (response.valido) {
          this.startScanning();
        } else {
          Swal.fire('Error', 'El código ya no es válido.', 'error');
          this.eliminarCodigoLocalStorage();
        }
        // Si el código sigue siendo válido, continuar con el escaneo
      },
      error: () => {
        // Si el código ya no es válido, eliminarlo del localStorage
        this.eliminarCodigoLocalStorage();
        Swal.fire('Error', 'El código ya no es válido.', 'error');
      },
    });
  }
  async startScanning() {
    if (!this.codigoValidado) {
      Swal.fire('Error', 'No tienes un código válido para escanear.', 'error');
      return;
    }

    this.scanning = true;
    let isWaiting = false;

    try {
      const devices = await BrowserMultiFormatReader.listVideoInputDevices();
      if (devices.length === 0) {
        throw new Error('No se encontraron dispositivos de cámara');
      }

      const selectedDeviceId = devices[0].deviceId;

      this.scanTimeout = setTimeout(() => {
        this.stopScanning();
        this.showError(
          'No se detectó ningún Código QR en el tiempo permitido.'
        );
      }, 10000);

      this.codeReader.decodeFromVideoDevice(
        selectedDeviceId,
        this.videoElement.nativeElement,
        async (result, error) => {
          if (result && !isWaiting) {
            clearTimeout(this.scanTimeout);
            isWaiting = true;

            const qrData = result.getText();
            const qrParts = qrData.split(',');

            this.asistenciaService
              .registrarAsistencia(qrParts[0], qrParts[2])
              .subscribe({
                next: () => {
                  Swal.fire({
                    title: 'Éxito',
                    text:
                      qrParts[1] + ' ' + 'Asistencia registrada exitosamente.',
                    icon: 'success',
                    timer: 5000,
                    showConfirmButton: false,
                  }).then(() => {
                    this.reloadComponent(); // Recargar después del mensaje
                  });
                },
                error: (error: any) => {
                  let errorMessage = 'Ocurrió un error.';
                  if (error.status === 400)
                    errorMessage = 'El curso no está activo.';
                  else if (error.status === 404)
                    errorMessage = 'El asistente no pertenece al curso.';
                  else if (error.status === 409)
                    errorMessage =
                      'El asistente ya tiene asistencia registrada.';
                  else if (error.status === 403)
                    errorMessage =
                      'Usuario inactivo. Contacta al administrador.';

                      Swal.fire({
                        title: 'Error',
                        text: errorMessage,
                        icon: error.status === 409 ? 'warning' : 'error',
                        timer: 5000,
                        showConfirmButton: false,
                    }).then(() => {
                        this.reloadComponent(); // Recargar después del mensaje
                    });
                },
              });

            setTimeout(() => {
              isWaiting = false;
            }, 10000);
          } else if (error) {
            console.warn('Error al leer el QR:', error);
          }
        }
      );
    } catch (error: any) {
      Swal.fire(
        'Error',
        error.message || 'No se pudo acceder a la cámara.',
        'error'
      );
      this.scanning = false;
    }
  }

  reloadComponent() {
    window.location.reload();
  }

  stopScanning() {
    this.scanning = false;
    clearTimeout(this.scanTimeout);

    try {
      this.codeReader.decodeFromVideoDevice(
        undefined,
        this.videoElement.nativeElement,
        () => {}
      );
      const stream = this.videoElement.nativeElement.srcObject as MediaStream;
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
        this.videoElement.nativeElement.srcObject = null;
      }
    } catch (error) {
      console.warn('Error al detener el escaneo:', error);
    }
  }
  showError(message: string) {
    Swal.fire({
      icon: 'error',
      title: 'Error',
      text: message,
      confirmButtonColor: '#dc3545',
      timer: 5000, // Esperar 5 segundos antes de recargar
      timerProgressBar: true,
    }).then(() => {
      this.reloadComponent();
    });
  }
}
