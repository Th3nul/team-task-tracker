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

@WebMvcTest(BoardColumnController.class)
@Import(SecurityConfig.class)
@TestPropertySource(properties = {
    "app.cors.allowed-origin=http://localhost:4200",
    "SUPABASE_URL=https://test.example.com"
})
class BoardColumnControllerTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    BoardColumnService service;

    @MockitoBean
    JwtDecoder jwtDecoder;

    final UUID user = UUID.randomUUID();
    final UUID id = UUID.randomUUID();
    final UUID parent = UUID.randomUUID();
    final OffsetDateTime now = OffsetDateTime.now();

    final String collection = "/api/v1/projects/" + parent + "/columns";
    final String resource = "/api/v1/columns/" + id;
    final String body = "{\"projectId\":\"" + parent +
        "\",\"name\":\"Backlog\",\"position\":0}";

    BoardColumnResponse response() {
        return new BoardColumnResponse(id, parent, "Backlog", 0, now, now);
    }

    @Test
    void createColumn() throws Exception {
        when(service.createBoardColumn(eq(user), any(BoardColumnRequest.class)))
            .thenReturn(response());

        mvc.perform(post("/api/v1/columns")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.position").value(0));

        verify(service).createBoardColumn(user, new BoardColumnRequest(parent, "Backlog", 0));
    }

    @Test
    void listColumns() throws Exception {
        when(service.getBoardColumnsByProjectId(parent, user))
            .thenReturn(List.of(response()));

        mvc.perform(get(collection)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void getColumn() throws Exception {
        when(service.getBoardColumnById(id, user)).thenReturn(response());

        mvc.perform(get(resource)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Backlog"));
    }

    @Test
    void updateColumn() throws Exception {
        when(service.updateBoardColumn(eq(id), eq(user), any(BoardColumnRequest.class)))
            .thenReturn(response());

        mvc.perform(put(resource)
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk());

        verify(service).updateBoardColumn(id, user,
            new BoardColumnRequest(parent, "Backlog", 0));
    }

    @Test
    void deleteColumn() throws Exception {
        mvc.perform(delete(collection + "/" + id)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isNoContent());

        verify(service).deleteBoardColumn(parent, id, user);
    }

    @Test
    void negativePositionRejected() throws Exception {
        mvc.perform(post("/api/v1/columns")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content(body.replace("\"position\":0", "\"position\":-1")))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }
}