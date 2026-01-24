import {
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnInit,
  Output,
  ViewEncapsulation,
} from '@angular/core';

import {
  animate,
  keyframes,
  style,
  transition,
  trigger,
} from '@angular/animations';

import { Router, RouterModule, RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { NAVBARDATA } from '../../core/constants/nav-data';
import { fadeInOut, INavbarData } from '../../core/helpers/helper';
import { SublevelMenuComponent } from '../sublevel-menu/sublevel-menu.component';
import { SearchComponent } from '../search/search.component';
import { AuthService } from '../../services/auth.service';
import Swal from 'sweetalert2';

interface SideNavToggle {
  screenWidth: number;
  collapsed: boolean;
}

@Component({
  selector: 'app-navbar',
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
  animations: [
    fadeInOut,
    trigger('rotate', [
      transition(':enter', [
        animate(
          '1000ms',
          keyframes([
            style({ transform: 'rotate(0deg)', offset: '0' }),
            style({ transform: 'rotate(2turn)', offset: '1' }),
          ])
        ),
      ]),
    ]),
  ],
  standalone: true,
  imports: [
    RouterModule,
    RouterOutlet,
    CommonModule,
    SublevelMenuComponent,
    SearchComponent,
  ],
  encapsulation: ViewEncapsulation.None, // Para desactivar el encapsulamiento
})
export class NavbarComponent implements OnInit {
  @Input() navDatas: any;
  @Output() onToggleSideNav: EventEmitter<SideNavToggle> = new EventEmitter();

  collapsed = false;
  screenWidth = 0;
  navData = NAVBARDATA;
  multiple: boolean = false;

  @HostListener('window:resize', ['$event'])
  onResize(event: any) {
    this.screenWidth = window.innerWidth;
    if (this.screenWidth <= 768) {
      this.collapsed = false;
      this.onToggleSideNav.emit({
        collapsed: this.collapsed,
        screenWidth: this.screenWidth,
      });
    }
  }

  constructor(
    public router: Router,
    private readonly authService: AuthService
  ) {
    console.log(this.navData);
    const rol = this.authService.user?.rol as any; // 'ADMIN' | 'PROFESOR' | 'PSICOLOGO'
    this.navData = this.filterByRole(NAVBARDATA, rol);
  }
  private filterByRole(items: INavbarData[], rol: string): INavbarData[] {
    return (
      (items || [])
        .filter((item) => !item.roles || item.roles.includes(rol as any))
        .map((item) => ({
          ...item,
          items: item.items ? this.filterByRole(item.items, rol) : [],
        }))
        // si un item padre solo tiene subitems y quedaron vacíos, lo ocultamos
        .filter((item) => (item.items?.length ?? 0) > 0 || !item.items?.length)
    );
  }
  ngOnInit(): void {
    this.screenWidth = window.innerWidth;
  }

  busqueda(event: any) {
    console.log(event, 'evento....');
  }

  toggleCollapse(): void {
    this.collapsed = !this.collapsed;
    this.onToggleSideNav.emit({
      collapsed: this.collapsed,
      screenWidth: this.screenWidth,
    });
  }

  closeSidenav(): void {
    this.collapsed = false;
    this.onToggleSideNav.emit({
      collapsed: this.collapsed,
      screenWidth: this.screenWidth,
    });
  }

  handleClick(item: INavbarData): void {
    // this.toggleCollapse();
    this.shrinkItems(item);
    item.expanded = !item.expanded;
  }

  getActiveClass(data: INavbarData): string {
    return this.router.url.includes(data.routeLink) ? 'active' : '';
  }

  shrinkItems(item: INavbarData): void {
    if (!this.multiple) {
      for (let modelItem of this.navData) {
        if (item !== modelItem && modelItem.expanded) {
          modelItem.expanded = false;
        }
      }
    } else {
      this.router.navigate([item.routeLink]).then();
    }
  }

  logout(): void {
    Swal.fire({
      title: '¿Estás seguro?',
      text: '¡Tu sesión se cerrará!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, cerrar sesión',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (result.isConfirmed) {
        try {
          this.authService.logout();
          sessionStorage.clear();

          this.router.navigate(['/']); // 👈 sin then
          this.closeSidenav();
        } catch (e) {
          console.error('Error al cerrar sesión', e);
        }
      }
    });
  }
}
