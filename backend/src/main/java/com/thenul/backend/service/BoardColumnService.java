package com.thenul.backend.service;

import com.thenul.backend.dto.boardcolumn.BoardColumnRequest;
import com.thenul.backend.dto.boardcolumn.BoardColumnResponse;

import java.util.List;
import java.util.UUID;

public interface BoardColumnService {

    BoardColumnResponse createBoardColumn(
        UUID userId,
        BoardColumnRequest request
    );

    BoardColumnResponse getBoardColumnById(
        UUID columnId,
        UUID userId
    );

    List<BoardColumnResponse> getBoardColumnsByProjectId(
        UUID projectId,
        UUID userId
    );

    BoardColumnResponse updateBoardColumn(
        UUID columnId,
        UUID userId,
        BoardColumnRequest request
    );

    void deleteBoardColumn(
        UUID projectId,
        UUID columnId,
        UUID userId
    );
}
