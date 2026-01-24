import { ApplicationConfig, importProvidersFrom } from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import {
  BrowserAnimationsModule,
  provideAnimations,
} from '@angular/platform-browser/animations';
import { routes } from './app.routes';
import { NgxScannerQrcodeModule, LOAD_WASM } from 'ngx-scanner-qrcode';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { TokenInterceptor, tokenInterceptorProvider } from './core/interceptors/token.interceptor';

LOAD_WASM('assets/wasm/ngx-scanner-qrcode.wasm').subscribe();
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withHashLocation()),
    provideHttpClient(withInterceptorsFromDi()), 
    importProvidersFrom(BrowserAnimationsModule),
    importProvidersFrom(NgxScannerQrcodeModule),
    provideAnimations(),
    tokenInterceptorProvider
  ],
};
