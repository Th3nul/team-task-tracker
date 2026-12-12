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

@WebMvcTest(ProjectController.class)
@Import(SecurityConfig.class)
@TestPropertySource(properties = {
    "app.cors.allowed-origin=http://localhost:4200",
    "SUPABASE_URL=https://test.example.com"
})
class ProjectControllerTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    ProjectService service;

    @MockitoBean
    JwtDecoder jwtDecoder;

    final UUID user = UUID.randomUUID();
    final UUID id = UUID.randomUUID();
    final UUID parent = UUID.randomUUID();
    final OffsetDateTime now = OffsetDateTime.now();

    final String collection = "/api/v1/workspaces/" + parent + "/projects";
    final String resource = "/api/v1/projects/" + id;
    final String body = "{\"name\":\"Project\",\"description\":\"Test\"}";

    ProjectResponse response() {
        return new ProjectResponse(id, parent, "Project", "Test", user, now, now);
    }

    @Test
    void createProject() throws Exception {
        when(service.createProject(eq(parent), eq(user), any(ProjectRequest.class)))
            .thenReturn(response());

        mvc.perform(post(collection)
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.workspaceId").value(parent.toString()));

        verify(service).createProject(parent, user, new ProjectRequest("Project", "Test"));
    }

    @Test
    void listProjects() throws Exception {
        when(service.getProjectsByWorkspaceId(parent, user))
            .thenReturn(List.of(response()));

        mvc.perform(get(collection)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void getProject() throws Exception {
        when(service.getProjectById(id, user)).thenReturn(response());

        mvc.perform(get(resource)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(id.toString()));
    }

    @Test
    void updateProject() throws Exception {
        when(service.updateProject(eq(id), eq(user), any(ProjectRequest.class)))
            .thenReturn(response());

        mvc.perform(put(resource)
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk());

        verify(service).updateProject(id, user, new ProjectRequest("Project", "Test"));
    }

    @Test
    void deleteProject() throws Exception {
        mvc.perform(delete(resource)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isNoContent());

        verify(service).deleteProject(id, user);
    }

    @Test
    void blankNameRejected() throws Exception {
        mvc.perform(post(collection)
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"name\":\"\"}"))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }
}