
package com.thenul.backend.repository;

import com.thenul.backend.entity.WorkspaceMember;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface WorkspaceMemberRepository
        extends JpaRepository<WorkspaceMember, UUID> {

}
