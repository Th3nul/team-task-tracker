import { InjectionToken } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

export const SUPABASE_CLIENT =
  new InjectionToken<SupabaseClient>('SUPABASE_CLIENT', {
    providedIn: 'root',
    factory: () =>
      createClient(
        environment.supabaseUrl,
        environment.supabasePublishableKey,
        {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            storageKey: 'task-tracker-auth'
          }
        }
      )
  });
