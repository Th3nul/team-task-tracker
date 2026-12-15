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

@WebMvcTest(WorkspaceMemberController.class)
@Import(SecurityConfig.class)
@TestPropertySource(properties = {
    "app.cors.allowed-origin=http://localhost:4200",
    "SUPABASE_URL=https://test.example.com"
})
class WorkspaceMemberControllerTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    WorkspaceMemberService service;

    @MockitoBean
    JwtDecoder jwtDecoder;

    final UUID user = UUID.randomUUID();
    final UUID id = UUID.randomUUID();
    final UUID parent = UUID.randomUUID();
    final OffsetDateTime now = OffsetDateTime.now();

    final UUID member = UUID.randomUUID();
    final String url = "/api/v1/workspaces/" + parent + "/members";

    WorkspaceMemberResponse response(String role) {
        return new WorkspaceMemberResponse(id, parent, member, role, now);
    }

    @Test
    void addMember() throws Exception {
        when(service.addMember(eq(parent), eq(user), any(WorkspaceMemberRequest.class)))
            .thenReturn(response("MEMBER"));

        mvc.perform(post(url)
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"userId\":\"" + member + "\",\"role\":\"MEMBER\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.role").value("MEMBER"));

        verify(service).addMember(parent, user,
            new WorkspaceMemberRequest(member, WorkspaceRole.MEMBER));
    }

    @Test
    void listMembers() throws Exception {
        when(service.getWorkspaceMembers(parent, user))
            .thenReturn(List.of(response("MEMBER")));

        mvc.perform(get(url)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void getMember() throws Exception {
        when(service.getMember(parent, member, user))
            .thenReturn(response("MEMBER"));

        mvc.perform(get(url + "/" + member)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.userId").value(member.toString()));
    }

    @Test
    void updateRole() throws Exception {
        when(service.updateMemberRole(parent, member, user, WorkspaceRole.VIEWER))
            .thenReturn(response("VIEWER"));

        mvc.perform(patch(url + "/" + member + "/role")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"role\":\"VIEWER\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("VIEWER"));

        verify(service).updateMemberRole(parent, member, user, WorkspaceRole.VIEWER);
    }

    @Test
    void removeMember() throws Exception {
        mvc.perform(delete(url + "/" + member)
            .with(jwt().jwt(j -> j.subject(user.toString()))))
            .andExpect(status().isNoContent());

        verify(service).removeMember(parent, member, user);
    }

    @Test
    void missingRoleRejected() throws Exception {
        mvc.perform(patch(url + "/" + member + "/role")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }

    @Test
    void invalidRoleRejected() throws Exception {
        mvc.perform(patch(url + "/" + member + "/role")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"role\":\"SUPERUSER\"}"))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }


    @Test
    void addMemberByEmailReturnsCreated() throws Exception {
        when(service.addMemberByEmail(
            parent, user, "member@example.com", WorkspaceRole.MEMBER
        )).thenReturn(new WorkspaceMemberResponse(
            id, parent, member, "MEMBER", now, "Test Member"
        ));

        mvc.perform(post(url + "/by-email")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"member@example.com\",\"role\":\"MEMBER\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.role").value("MEMBER"))
            .andExpect(jsonPath("$.fullName").value("Test Member"));

        verify(service).addMemberByEmail(
            parent, user, "member@example.com", WorkspaceRole.MEMBER
        );
    }

    @Test
    void addMemberByEmailRequiresAuthentication() throws Exception {
        mvc.perform(post(url + "/by-email")
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"member@example.com\",\"role\":\"MEMBER\"}"))
            .andExpect(status().isUnauthorized());

        verifyNoInteractions(service);
    }

    @Test
    void invalidMemberEmailRejected() throws Exception {
        mvc.perform(post(url + "/by-email")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"invalid-email\",\"role\":\"MEMBER\"}"))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }

    @Test
    void missingMemberEmailRejected() throws Exception {
        mvc.perform(post(url + "/by-email")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"role\":\"MEMBER\"}"))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }

    @Test
    void missingEmailMembershipRoleRejected() throws Exception {
        mvc.perform(post(url + "/by-email")
            .with(jwt().jwt(j -> j.subject(user.toString())))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"member@example.com\"}"))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }

}
