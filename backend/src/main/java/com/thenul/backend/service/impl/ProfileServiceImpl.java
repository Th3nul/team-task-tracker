package com.thenul.backend.service.impl;

import com.thenul.backend.dto.profile.ProfileRequest;
import com.thenul.backend.dto.profile.ProfileResponse;
import com.thenul.backend.entity.Profile;
import com.thenul.backend.exception.ResourceNotFoundException;
import com.thenul.backend.exception.BadRequestException;
import com.thenul.backend.repository.ProfileRepository;
import com.thenul.backend.service.ProfileService;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class ProfileServiceImpl implements ProfileService {

    private final ProfileRepository profileRepository;
    private final EntityManager entityManager;

    public ProfileServiceImpl(
            ProfileRepository profileRepository,
            EntityManager entityManager) {
        this.profileRepository = profileRepository;
        this.entityManager = entityManager;
    }

    @Override
    public ProfileResponse getProfileById(UUID id) {
        Profile profile = findProfile(id);
        return toResponse(profile);
    }

    @Override
    @Transactional
    public ProfileResponse updateProfile(
            UUID id, ProfileRequest request) {

        if (request == null ||
                request.fullName() == null ||
                request.fullName().isBlank()) {
            throw new BadRequestException("Full name is required");
        }

        Profile profile = findProfile(id);

        profile.setFullName(request.fullName().strip());

        profileRepository.saveAndFlush(profile);
        entityManager.refresh(profile);

        return toResponse(profile);
    }

    private Profile findProfile(UUID id) {
        return profileRepository.findById(id)
                .orElseThrow(() ->
                    new ResourceNotFoundException(
                        "Profile not found: " + id));
    }

    private ProfileResponse toResponse(Profile profile) {
        return new ProfileResponse(
                profile.getId(),
                profile.getFullName(),
                profile.getCreatedAt(),
                profile.getUpdatedAt()
        );
    }
}
