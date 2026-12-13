import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HttpClient,
  provideHttpClient,
  withInterceptors
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { AuthService } from '../auth/auth.service';
import { authInterceptor } from './auth.interceptor';
import { environment } from '../../../environments/environment';

describe('Authentication interceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;

  const token = signal<string | null>('test-token');

  const auth = {
    accessToken: token,
    ready: vi.fn()
  };

  const baseUrl = environment.apiBaseUrl.replace(/\/+$/, '');

  beforeEach(() => {
    vi.resetAllMocks();

    token.set('test-token');
    auth.ready.mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(
          withInterceptors([authInterceptor])
        ),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: auth
        }
      ]
    });

    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
  });

  async function request(url: string) {
    http.get(url).subscribe();

    await Promise.resolve();

    return controller.expectOne(url);
  }

  it('attaches the JWT to backend requests', async () => {
    const req = await request(`${baseUrl}/profiles/me`);

    expect(req.request.headers.get('Authorization'))
      .toBe('Bearer test-token');

    req.flush({});
  });

  it('supports the exact API base URL', async () => {
    const req = await request(baseUrl);

    expect(req.request.headers.get('Authorization'))
      .toBe('Bearer test-token');

    req.flush({});
  });

  it('supports query parameters on the API base URL', async () => {
    const req = await request(`${baseUrl}?page=1`);

    expect(req.request.headers.get('Authorization'))
      .toBe('Bearer test-token');

    req.flush({});
  });

  it('does not attach a JWT when no session exists', async () => {
    token.set(null);

    const req = await request(`${baseUrl}/workspaces`);

    expect(req.request.headers.has('Authorization'))
      .toBe(false);

    req.flush([]);
  });

  it('does not leak tokens to external services', async () => {
    const req = await request(
      'https://example.com/external'
    );

    expect(req.request.headers.has('Authorization'))
      .toBe(false);

    expect(auth.ready).not.toHaveBeenCalled();

    req.flush({});
  });

  it('rejects misleading API URL prefixes', async () => {
    const req = await request(`${baseUrl}-external/test`);

    expect(req.request.headers.has('Authorization'))
      .toBe(false);

    req.flush({});
  });

  it('uses the latest refreshed access token', async () => {
    token.set('refreshed-token');

    const req = await request(`${baseUrl}/workspaces`);

    expect(req.request.headers.get('Authorization'))
      .toBe('Bearer refreshed-token');

    req.flush([]);
  });

  it('waits for session initialization', async () => {
    let finish!: () => void;

    auth.ready.mockReturnValue(
      new Promise<void>(resolve => {
        finish = resolve;
      })
    );

    const url = `${baseUrl}/profiles/me`;

    http.get(url).subscribe();

    controller.expectNone(url);

    finish();

    await Promise.resolve();

    const req = controller.expectOne(url);

    expect(req.request.headers.get('Authorization'))
      .toBe('Bearer test-token');

    req.flush({});
  });
});
