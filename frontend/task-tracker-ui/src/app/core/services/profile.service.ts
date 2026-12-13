import { Injectable, inject } from '@angular/core';
import { ApiService } from './api.service';
import { Profile, ProfileRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly api = inject(ApiService);

  getProfile() {
    return this.api.get<Profile>('/profiles/me');
  }

  updateProfile(request: ProfileRequest) {
    return this.api.put<Profile>('/profiles/me', request);
  }
}
