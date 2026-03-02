import { CursoService } from './../../../services/curso.service';
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';

import { UsuariosService } from '../../../services/usuarios.service';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './usuarios.component.html',
  styleUrls: ['./usuarios.component.scss'],
})
export class UsuariosComponent {
  // ===== Estado de datos =====
  usuarios: any[] = [];

  // Filtros
  filtroNombre: string = '';
  filtroRol: string = '';

  // Form usuario
  usuarioSeleccionado: any = {
    _id: null,
    nombre: '',
    email: '',
    rol: 'PROFESOR',
    password: '',
      cursos: [] as string[],
  };
  isEditing = false;

  // Modales (Tailwind: controlados por booleanos)
  userModalOpen = false;
  passwordModalOpen = false;

  // Cambio de contraseña
  nuevaPassword: string = '';

  // Loading (opcional, por si quieres deshabilitar botones)
  loadingList = false;
  savingUser = false;
  savingPassword = false;
  deletingUserId: string | number | null = null;
  generatingForId: string | number | null = null;

  constructor(
    private readonly usuariosService: UsuariosService,
    public readonly authService: AuthService,
    private readonly cursos:CursoService
  ) {
    this.cargarUsuarios();

  }

  // =========================
  // Carga y filtros
  // =========================
  cargarUsuarios() {
    this.loadingList = true;
    this.usuariosService.obtenerUsuarios().subscribe({
      next: (usuarios) => {
        this.usuarios = Array.isArray(usuarios) ? usuarios : [];
        this.loadingList = false;
      },
      error: () => {
        this.loadingList = false;
        Swal.fire('¡Error!', 'Ocurrió un error al cargar los usuarios.', 'error');
      },
    });
  }

  get usuariosFiltrados() {
    const nombre = (this.filtroNombre || '').toLowerCase().trim();
    const rol = (this.filtroRol || '').trim();

    return this.usuarios.filter((u) => {
      const nombreCoincide = (u?.nombre || '').toLowerCase().includes(nombre);
      const rolCoincide = rol ? u?.rol === rol : true;
      return nombreCoincide && rolCoincide;
    });
  }

  // =========================
  // Modales (Abrir/Cerrar)
  // =========================
  abrirModal(usuario?: any) {
    this.isEditing = !!usuario;
    this.usuarioSeleccionado = usuario
      ? { ...usuario, password: '' } // no prellenar password por seguridad
      : { _id: null, nombre: '', email: '', rol: 'PROFESOR', password: '' };

    this.userModalOpen = true;
  }

  cerrarModal() {
    this.userModalOpen = false;
    // Limpieza opcional
    this.usuarioSeleccionado = { _id: null, nombre: '', email: '', rol: 'PROFESOR', password: '' };
    this.isEditing = false;
  }

  abrirModalPassword(usuario: any) {
    this.usuarioSeleccionado = { ...usuario };
    this.nuevaPassword = '';
    this.passwordModalOpen = true;
  }

  cerrarModalPassword() {
    this.passwordModalOpen = false;
    this.nuevaPassword = '';
  }

  // =========================
  // CRUD Usuario
  // =========================
  guardarUsuario() {
    // Validaciones mínimas
    if (!this.usuarioSeleccionado?.nombre || !this.usuarioSeleccionado?.email) {
      Swal.fire('¡Error!', 'Nombre y email son obligatorios.', 'error');
      return;
    }

    this.savingUser = true;

    if (this.isEditing) {
      // Actualizar (sin password a menos que implementes cambio aquí)
      const payload = {
        _id: this.usuarioSeleccionado._id,
        nombre: this.usuarioSeleccionado.nombre,
        email: this.usuarioSeleccionado.email,
        rol: this.usuarioSeleccionado.rol,
      };

      this.usuariosService.actualizarUsuario(payload).subscribe({
        next: () => {
          this.savingUser = false;
          this.cerrarModal();
          this.cargarUsuarios();
          Swal.fire('¡Usuario actualizado!', '', 'success');
        },
        error: () => {
          this.savingUser = false;
          Swal.fire('¡Error!', 'Ocurrió un error al actualizar el usuario.', 'error');
        },
      });
    } else {
      // Crear (incluye password)
      const payload = {
        nombre: this.usuarioSeleccionado.nombre,
        email: this.usuarioSeleccionado.email,
        rol: this.usuarioSeleccionado.rol,
        password: this.usuarioSeleccionado.password,
      };

      if (!payload.password) {
        this.savingUser = false;
        Swal.fire('¡Error!', 'La contraseña es obligatoria para crear un usuario.', 'error');
        return;
      }

      this.usuariosService.crearUsuario(payload).subscribe({
        next: () => {
          this.savingUser = false;
          this.cerrarModal();
          this.cargarUsuarios();
          Swal.fire('¡Usuario creado!', '', 'success');
        },
        error: () => {
          this.savingUser = false;
          Swal.fire('¡Error!', 'Ocurrió un error al crear el usuario.', 'error');
        },
      });
    }
  }

  eliminarUsuario(usuarioId: string | number) {
    Swal.fire({
      title: '¿Estás seguro?',
      text: '¡No podrás revertir esto!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminarlo',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (!result.isConfirmed) return;

      this.deletingUserId = usuarioId;
      this.usuariosService.eliminarUsuario(usuarioId).subscribe({
        next: () => {
          this.deletingUserId = null;
          this.cargarUsuarios();
          Swal.fire('¡Eliminado!', 'El usuario ha sido eliminado.', 'success');
        },
        error: () => {
          this.deletingUserId = null;
          Swal.fire('¡Error!', 'Ocurrió un error al eliminar el usuario.', 'error');
        },
      });
    });
  }

  // =========================
  // Cambio de contraseña
  // =========================
  actualizarPassword() {
    if (!this.nuevaPassword?.trim()) {
      Swal.fire('¡Error!', 'La contraseña no puede estar vacía.', 'error');
      return;
    }

    const payload = {
      _id: this.usuarioSeleccionado?._id,
      password: this.nuevaPassword.trim(),
    };

    this.savingPassword = true;
    this.usuariosService.actualizarUsuario(payload).subscribe({
      next: () => {
        this.savingPassword = false;
        this.cerrarModalPassword();
        this.cargarUsuarios();
        Swal.fire('¡Contraseña actualizada!', '', 'success');
      },
      error: () => {
        this.savingPassword = false;
        Swal.fire('¡Error!', 'Ocurrió un error al actualizar la contraseña.', 'error');
      },
    });
  }

  // =========================
  // Generar código (PROFESOR)
  // =========================
  generarCodigo(usuario: any) {
    const uid = usuario?._id;
    if (!uid) return;

    this.generatingForId = uid;
    this.usuariosService.obtenerCodigo(uid).subscribe({
      next: (data: any) => {
        this.generatingForId = null;
        const codigo = data?.codigo ?? '';
        this.copiarAlPortapapeles(codigo);

        Swal.fire({
          title: '¡Código copiado!',
          text: `Código: ${codigo}`,
          icon: 'success',
          timer: 3000,
          showConfirmButton: false,
        });
      },
      error: () => {
        this.generatingForId = null;
        Swal.fire('¡Error!', 'Ocurrió un error al generar el código.', 'error');
      },
    });
  }

  // Copiar al portapapeles
  copiarAlPortapapeles(texto: string) {
    if (!texto) return;
    navigator.clipboard
      .writeText(texto)
      .then(() => console.log('Código copiado al portapapeles:', texto))
      .catch((err) => console.error('Error al copiar al portapapeles:', err));
  }

  abrirModalCursos(usuario: any) {
  this.usuarioSeleccionado = { ...usuario };
  this.cursosModalOpen = true;

  this.loadingCursos = true;
  this.cursos.getCursos().subscribe({
    next: (data) => {
      this.cursosDisponibles = data || [];
      this.loadingCursos = false;
    },
    error: () => {
      this.loadingCursos = false;
    },
  });
}

cerrarModalCursos() {
  this.cursosModalOpen = false;
}
guardarCursos() {
  const payload = {
    _id: this.usuarioSeleccionado._id,
    cursos: this.usuarioSeleccionado.cursos, // ← array de ids
  };

  this.usuariosService.actualizarUsuario(payload).subscribe({
    next: () => {
      this.cerrarModalCursos();
      this.cargarUsuarios();
      Swal.fire('Cursos asignados correctamente', '', 'success');
    },
    error: () => {
      Swal.fire('Error al asignar cursos', '', 'error');
    },
  });
}

cursosDisponibles: any[] = [];
cursosModalOpen = false;
loadingCursos = false;
toggleCurso(cursoId: string, event: Event) {
  const input = event.target as HTMLInputElement;
  const checked = input.checked;

  if (!Array.isArray(this.usuarioSeleccionado.cursos)) {
    this.usuarioSeleccionado.cursos = [];
  }

  if (checked) {
    if (!this.usuarioSeleccionado.cursos.includes(cursoId)) {
      this.usuarioSeleccionado.cursos.push(cursoId);
    }
  } else {
    this.usuarioSeleccionado.cursos =
      this.usuarioSeleccionado.cursos.filter((id: string) => id !== cursoId);
  }
}

formatearNombreCurso(nombre: string): string {
  if (!nombre) return '';
  return nombre.replace(/[_-]/g, ' ');
}


}
