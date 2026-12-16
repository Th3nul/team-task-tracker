import { InjectionToken } from '@angular/core';
import { GoTrueClient } from '@supabase/auth-js';
import { environment } from '../../../environments/environment';

interface AuthenticationClient {
  auth: GoTrueClient;
}

export const SUPABASE_CLIENT =
  new InjectionToken<AuthenticationClient>('SUPABASE_CLIENT', {
    providedIn: 'root',
    factory: () => ({
      auth: new GoTrueClient({
        url: `${environment.supabaseUrl.replace(/\/+$/, '')}/auth/v1`,
        headers: {
          apikey: environment.supabasePublishableKey,
          Authorization: `Bearer ${environment.supabasePublishableKey}`
        },
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'task-tracker-auth',
        flowType: 'implicit'
      })
    })
  });
