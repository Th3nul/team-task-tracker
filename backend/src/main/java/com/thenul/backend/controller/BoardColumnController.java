package com.thenul.backend.controller;

import com.thenul.backend.dto.boardcolumn.*;
import com.thenul.backend.service.BoardColumnService;
import com.thenul.backend.security.CurrentUser;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class BoardColumnController {

    private final BoardColumnService service;

    @PostMapping("/columns")
    @ResponseStatus(HttpStatus.CREATED)
    public BoardColumnResponse create(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody BoardColumnRequest request) {

        return service.createBoardColumn(
            CurrentUser.id(jwt), request
        );
    }

    @GetMapping("/projects/{projectId}/columns")
    public List<BoardColumnResponse> getAll(
            @PathVariable UUID projectId,
            @AuthenticationPrincipal Jwt jwt) {

        return service.getBoardColumnsByProjectId(
            projectId, CurrentUser.id(jwt)
        );
    }

    @GetMapping("/columns/{columnId}")
    public BoardColumnResponse getById(
            @PathVariable UUID columnId,
            @AuthenticationPrincipal Jwt jwt) {

        return service.getBoardColumnById(
            columnId, CurrentUser.id(jwt)
        );
    }

    @PutMapping("/columns/{columnId}")
    public BoardColumnResponse update(
            @PathVariable UUID columnId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody BoardColumnRequest request) {

        return service.updateBoardColumn(
            columnId, CurrentUser.id(jwt), request
        );
    }

    @DeleteMapping("/projects/{projectId}/columns/{columnId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @PathVariable UUID projectId,
            @PathVariable UUID columnId,
            @AuthenticationPrincipal Jwt jwt) {

        service.deleteBoardColumn(
            projectId, columnId, CurrentUser.id(jwt)
        );
    }
}
