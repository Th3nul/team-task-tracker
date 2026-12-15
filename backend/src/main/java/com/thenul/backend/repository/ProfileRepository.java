package com.thenul.backend.repository;

import com.thenul.backend.entity.Profile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface ProfileRepository
        extends JpaRepository<Profile, UUID> {

    @Query(
        value = """
            SELECT p.id
            FROM public.profiles p
            JOIN auth.users u ON u.id = p.id
            WHERE lower(u.email) = lower(:email)
              AND u.email_confirmed_at IS NOT NULL
            """,
        nativeQuery = true
    )
    Optional<UUID> findUserIdByEmail(
        @Param("email") String email
    );
}
