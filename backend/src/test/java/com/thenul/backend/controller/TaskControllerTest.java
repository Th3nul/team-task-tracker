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

@WebMvcTest(TaskController.class)
@Import(SecurityConfig.class)
@TestPropertySource(properties = {
    "app.cors.allowed-origin=http://localhost:4200",
    "SUPABASE_URL=https://test.example.com"
})
class TaskControllerTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    TaskService service;

    @MockitoBean
    JwtDecoder jwtDecoder;

    final UUID user = UUID.randomUUID();
    final UUID id = UUID.randomUUID();
    final UUID parent = UUID.randomUUID();
    final OffsetDateTime now = OffsetDateTime.now();

    final UUID column = UUID.randomUUID();
    final String resource = "/api/v1/tasks/" + id;
    final String collection = "/api/v1/projects/" + parent + "/tasks";
    final String body = "{\"projectId\":\"" + parent +
        "\",\"columnId\":\"" + column +
        "\",\"title\":\"Task\",\"priority\":\"HIGH\",\"position\":0}";

    TaskResponse response() {
        return new TaskResponse(id, parent, column, null, user,
            "Task", null, "HIGH", null, 0, now, now);
    }

    @Test
    void createTask() throws Exception {
        when(service.createTask(eq(user), any(TaskRequest.class)))
            .thenReturn(response());

        mvc.perform(post("/api/v1/tasks")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.priority").value("HIGH"));

        verify(service).createTask(user, new TaskRequest(
            parent, column, null, "Task", null, TaskPriority.HIGH, null, 0));
    }

    @Test
    void getTask() throws Exception {
        when(service.getTaskById(id, user)).thenReturn(response());

        mvc.perform(get(resource)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(id.toString()));
    }

    @Test
    void listProjectTasks() throws Exception {
        when(service.getTasksByProjectId(parent, user))
            .thenReturn(List.of(response()));

        mvc.perform(get(collection)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void listColumnTasks() throws Exception {
        when(service.getTasksByColumnId(column, user))
            .thenReturn(List.of(response()));

        mvc.perform(get("/api/v1/columns/" + column + "/tasks")
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void updateTaskAndColumn() throws Exception {
        UUID destination = UUID.randomUUID();

        when(service.updateTask(eq(id), eq(user), any(TaskRequest.class)))
            .thenReturn(new TaskResponse(id, parent, destination, null,
                user, "Task", null, "HIGH", null, 0, now, now));

        mvc.perform(put(resource)
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content(body.replace(column.toString(), destination.toString())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.columnId").value(destination.toString()));

        verify(service).updateTask(id, user, new TaskRequest(
            parent, destination, null, "Task", null, TaskPriority.HIGH, null, 0));
    }

    @Test
    void deleteTask() throws Exception {
        mvc.perform(delete(collection + "/" + id)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isNoContent());

        verify(service).deleteTask(parent, id, user);
    }

    @Test
    void missingPositionRejected() throws Exception {
        mvc.perform(post("/api/v1/tasks")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content(body.replace(",\"position\":0", "")))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }

    @Test
    void invalidPriorityRejected() throws Exception {
        mvc.perform(post("/api/v1/tasks")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content(body.replace("HIGH", "INVALID")))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }
}