package com.thenul.backend.service;

import com.thenul.backend.dto.profile.ProfileRequest;
import com.thenul.backend.dto.profile.ProfileResponse;
import java.util.UUID;

public interface ProfileService {

    ProfileResponse getProfileById(UUID id);

    ProfileResponse updateProfile(UUID id, ProfileRequest request);
}
