package com.thenul.backend.controller;

import com.thenul.backend.dto.profile.*;
import com.thenul.backend.service.ProfileService;
import com.thenul.backend.security.CurrentUser;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/profiles")
@RequiredArgsConstructor
public class ProfileController {

    private final ProfileService service;

    @GetMapping("/me")
    public ProfileResponse getProfile(
            @AuthenticationPrincipal Jwt jwt) {

        return service.getProfileById(CurrentUser.id(jwt));
    }

    @PutMapping("/me")
    public ProfileResponse updateProfile(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ProfileRequest request) {

        return service.updateProfile(
            CurrentUser.id(jwt), request
        );
    }
}
