import { inject } from '@angular/core';

import {
  HttpInterceptorFn,
  HttpErrorResponse
} from '@angular/common/http';

import {
  from,
  switchMap,
  throwError
} from 'rxjs';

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

  const originalUser = auth.userId?.() ?? null;
  const originalVersion = auth.identityVersion?.() ?? 0;

  return from(auth.ready()).pipe(
    switchMap(() => {
      const currentUser = auth.userId?.() ?? null;
      const currentVersion = auth.identityVersion?.() ?? 0;

      if (
        originalUser !== currentUser ||
        originalVersion !== currentVersion
      ) {
        return throwError(() =>
          new HttpErrorResponse({
            status: 401,
            statusText: 'Authentication context changed',
            url: request.url
          })
        );
      }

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
