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

@WebMvcTest(WorkspaceController.class)
@Import(SecurityConfig.class)
@TestPropertySource(properties = {
    "app.cors.allowed-origin=http://localhost:4200",
    "SUPABASE_URL=https://test.example.com"
})
class WorkspaceControllerTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    WorkspaceService service;

    @MockitoBean
    JwtDecoder jwtDecoder;

    final UUID user = UUID.randomUUID();
    final UUID id = UUID.randomUUID();
    final UUID parent = UUID.randomUUID();
    final OffsetDateTime now = OffsetDateTime.now();

    final String url = "/api/v1/workspaces";
    final String body = "{\"name\":\"Workspace\",\"description\":\"Test\"}";

    WorkspaceResponse response() {
        return new WorkspaceResponse(id, "Workspace", "Test", user, now, now);
    }

    @Test
    void createWorkspace() throws Exception {
        when(service.createWorkspace(eq(user), any(WorkspaceRequest.class)))
            .thenReturn(response());

        mvc.perform(post(url)
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.id").value(id.toString()));

        verify(service).createWorkspace(user, new WorkspaceRequest("Workspace", "Test"));
    }

    @Test
    void listWorkspaces() throws Exception {
        when(service.getWorkspacesByUserId(user)).thenReturn(List.of(response()));

        mvc.perform(get(url)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));

        verify(service).getWorkspacesByUserId(user);
    }

    @Test
    void getWorkspace() throws Exception {
        when(service.getWorkspaceById(id, user)).thenReturn(response());

        mvc.perform(get(url + "/" + id)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Workspace"));
    }

    @Test
    void updateWorkspace() throws Exception {
        when(service.updateWorkspace(eq(id), eq(user), any(WorkspaceRequest.class)))
            .thenReturn(response());

        mvc.perform(put(url + "/" + id)
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk());

        verify(service).updateWorkspace(id, user, new WorkspaceRequest("Workspace", "Test"));
    }

    @Test
    void deleteWorkspace() throws Exception {
        mvc.perform(delete(url + "/" + id)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isNoContent());

        verify(service).deleteWorkspace(id, user);
    }

    @Test
    void missingNameRejected() throws Exception {
        mvc.perform(post(url)
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }

    @Test
    void invalidUuidRejected() throws Exception {
        mvc.perform(get(url + "/invalid")
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }
}