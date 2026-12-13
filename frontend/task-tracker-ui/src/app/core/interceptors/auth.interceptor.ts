import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { from, switchMap } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { environment } from '../../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const baseUrl = environment.apiBaseUrl.replace(/\/+$/, '');

  const isBackendRequest =
    request.url === baseUrl ||
    request.url.startsWith(`${baseUrl}/`) ||
    request.url.startsWith(`${baseUrl}?`);

  if (!isBackendRequest) {
    return next(request);
  }

  const auth = inject(AuthService);

  return from(auth.ready()).pipe(
    switchMap(() => {
      const token = auth.accessToken();

      if (!token) {
        return next(request);
      }

      return next(request.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      }));
    })
  );
};
