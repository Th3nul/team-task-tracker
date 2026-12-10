package com.thenul.backend.service.impl;

import com.thenul.backend.dto.profile.ProfileRequest;
import com.thenul.backend.dto.profile.ProfileResponse;
import com.thenul.backend.entity.Profile;
import com.thenul.backend.exception.BadRequestException;
import com.thenul.backend.exception.ResourceNotFoundException;
import com.thenul.backend.repository.ProfileRepository;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.InjectMocks;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProfileServiceImplTest {

    @Mock
    private ProfileRepository profileRepository;

    @Mock
    private EntityManager entityManager;

    @InjectMocks
    private ProfileServiceImpl profileService;

    private UUID profileId;
    private Profile profile;

    @BeforeEach
    void setUp() {
        profileId = UUID.randomUUID();

        profile = new Profile();
        profile.setId(profileId);
        profile.setFullName("Test User");
        profile.setCreatedAt(OffsetDateTime.now());
        profile.setUpdatedAt(OffsetDateTime.now());
    }

    @Test
    void shouldReturnExistingProfile() {
        when(profileRepository.findById(profileId))
                .thenReturn(Optional.of(profile));

        ProfileResponse response =
                profileService.getProfileById(profileId);

        assertEquals(profileId, response.id());
        assertEquals("Test User", response.fullName());
        assertEquals(profile.getCreatedAt(), response.createdAt());
        assertEquals(profile.getUpdatedAt(), response.updatedAt());

        verify(profileRepository).findById(profileId);
    }

    @Test
    void shouldThrowWhenProfileDoesNotExist() {
        when(profileRepository.findById(profileId))
                .thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> profileService.getProfileById(profileId)
        );
    }

    @Test
    void shouldUpdateExistingProfile() {
        when(profileRepository.findById(profileId))
                .thenReturn(Optional.of(profile));

        OffsetDateTime refreshedTime =
                profile.getUpdatedAt().plusSeconds(1);

        doAnswer(invocation -> {
            profile.setUpdatedAt(refreshedTime);
            return null;
        }).when(entityManager).refresh(profile);

        ProfileResponse response = profileService.updateProfile(
                profileId,
                new ProfileRequest("Updated User")
        );

        assertEquals("Updated User", response.fullName());
        assertEquals("Updated User", profile.getFullName());
        assertEquals(refreshedTime, response.updatedAt());

        verify(profileRepository).saveAndFlush(profile);
        verify(entityManager).refresh(profile);
    }

    @Test
    void shouldThrowWhenUpdatingMissingProfile() {
        when(profileRepository.findById(profileId))
                .thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> profileService.updateProfile(
                        profileId,
                        new ProfileRequest("Updated User")
                )
        );

        verify(profileRepository, never())
                .saveAndFlush(any(Profile.class));
    }

    @Test
    void shouldRejectNullRequest() {
        assertThrows(
                BadRequestException.class,
                () -> profileService.updateProfile(profileId, null)
        );

        verifyNoInteractions(profileRepository, entityManager);
    }

    @Test
    void shouldRejectNullFullName() {
        assertThrows(
                BadRequestException.class,
                () -> profileService.updateProfile(
                        profileId,
                        new ProfileRequest(null)
                )
        );

        verifyNoInteractions(profileRepository, entityManager);
    }

    @Test
    void shouldRejectEmptyFullName() {
        assertThrows(
                BadRequestException.class,
                () -> profileService.updateProfile(
                        profileId,
                        new ProfileRequest("")
                )
        );

        verifyNoInteractions(profileRepository, entityManager);
    }

    @Test
    void shouldRejectWhitespaceOnlyFullName() {
        assertThrows(
                BadRequestException.class,
                () -> profileService.updateProfile(
                        profileId,
                        new ProfileRequest("   ")
                )
        );

        verifyNoInteractions(profileRepository, entityManager);
    }

    @Test
    void shouldTrimFullNameBeforeSaving() {
        when(profileRepository.findById(profileId))
                .thenReturn(Optional.of(profile));

        ProfileResponse response = profileService.updateProfile(
                profileId,
                new ProfileRequest("  Test User Updated  ")
        );

        assertEquals("Test User Updated", response.fullName());
        assertEquals("Test User Updated", profile.getFullName());

        verify(profileRepository).saveAndFlush(profile);
        verify(entityManager).refresh(profile);
    }
}
