package com.thenul.backend.controller;

import com.thenul.backend.security.SecurityConfig;
import com.thenul.backend.exception.*;
import com.thenul.backend.service.*;
import com.thenul.backend.dto.profile.*;
import com.thenul.backend.dto.workspace.*;
import com.thenul.backend.dto.workspacemember.*;
import com.thenul.backend.dto.project.*;
import com.thenul.backend.dto.boardcolumn.*;
import com.thenul.backend.dto.task.*;
import com.thenul.backend.entity.*;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.TestPropertySource;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.http.MediaType;

import java.util.UUID;
import java.util.List;
import java.time.LocalDate;
import java.time.OffsetDateTime;

import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(ProfileController.class)
@Import(SecurityConfig.class)
@TestPropertySource(properties = {
    "app.cors.allowed-origin=http://localhost:4200",
    "SUPABASE_URL=https://test.example.com"
})
class SecurityConfigTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    ProfileService service;

    @MockitoBean
    JwtDecoder jwtDecoder;

    final UUID user = UUID.randomUUID();
    final UUID id = UUID.randomUUID();
    final UUID parent = UUID.randomUUID();
    final OffsetDateTime now = OffsetDateTime.now();

    @Test
    void unauthenticatedRequestRejected() throws Exception {
        mvc.perform(get("/api/v1/profiles/me"))
            .andExpect(status().isUnauthorized());

        verifyNoInteractions(service);
    }

    @Test
    void invalidBearerTokenRejected() throws Exception {
        when(jwtDecoder.decode("invalid-token"))
            .thenThrow(new org.springframework.security.oauth2.jwt.BadJwtException(
                "Invalid token"));

        mvc.perform(get("/api/v1/profiles/me")
            .header("Authorization", "Bearer invalid-token"))
            .andExpect(status().isUnauthorized());

        verifyNoInteractions(service);
    }

    @Test
    void authenticatedRequestAccepted() throws Exception {
        when(service.getProfileById(user))
            .thenReturn(new ProfileResponse(user, "Test", now, now));

        mvc.perform(get("/api/v1/profiles/me")
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isOk());

        verify(service).getProfileById(user);
    }

    @Test
    void invalidSubjectRejected() throws Exception {
        mvc.perform(get("/api/v1/profiles/me")
            .with(jwt().jwt(j -> j.subject("not-a-uuid"))))
            .andExpect(status().isUnauthorized());

        verifyNoInteractions(service);
    }

    @Test
    void allowedCorsOrigin() throws Exception {
        mvc.perform(options("/api/v1/profiles/me")
            .header("Origin", "http://localhost:4200")
            .header("Access-Control-Request-Method", "GET")
            .header("Access-Control-Request-Headers", "Authorization"))
            .andExpect(status().isOk())
            .andExpect(header().string(
                "Access-Control-Allow-Origin", "http://localhost:4200"));
    }

    @Test
    void disallowedCorsOrigin() throws Exception {
        mvc.perform(options("/api/v1/profiles/me")
            .header("Origin", "https://untrusted.example.com")
            .header("Access-Control-Request-Method", "GET"))
            .andExpect(status().isForbidden());

        verifyNoInteractions(service);
    }

    @Test
    void authenticatedUnknownRouteDenied() throws Exception {
        mvc.perform(get("/private")
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isForbidden());
    }
}