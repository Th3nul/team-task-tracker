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
class ProfileControllerTest {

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
    void getProfile() throws Exception {
        when(service.getProfileById(user))
            .thenReturn(new ProfileResponse(user, "Test User", now, now));

        mvc.perform(get("/api/v1/profiles/me")
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(user.toString()))
            .andExpect(jsonPath("$.fullName").value("Test User"));

        verify(service).getProfileById(user);
    }

    @Test
    void updateProfile() throws Exception {
        when(service.updateProfile(eq(user), any(ProfileRequest.class)))
            .thenReturn(new ProfileResponse(user, "Updated", now, now));

        mvc.perform(put("/api/v1/profiles/me")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"fullName\":\"Updated\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.fullName").value("Updated"));

        verify(service).updateProfile(user, new ProfileRequest("Updated"));
    }

    @Test
    void blankNameRejected() throws Exception {
        mvc.perform(put("/api/v1/profiles/me")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"fullName\":\"\"}"))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }
}