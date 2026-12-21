package com.worklify.application.chat.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** Payload gửi backend-ml POST /agent/chat/reply. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ChatReplyRequest {
    /** CANDIDATE | EMPLOYER */
    private String role;
    private String userName;
    private String message;
    private List<Turn> history;
    private String intent;
    private boolean jobSearchPerformed;
    private String searchSummary;
    private List<Job> jobs;
    private Profile profile;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public static class Turn {
        /** USER | ASSISTANT */
        private String role;
        private String content;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public static class Job {
        private Long id;
        private String title;
        private String companyName;
        private String location;
        private String salaryRange;
        private String workType;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public static class Profile {
        private String headline;
        private List<String> skills;
        private Double yearsOfExperience;
    }
}
