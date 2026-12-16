package com.worklify.infrastructure.persistence.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "feature_usages",
        uniqueConstraints = @UniqueConstraint(name = "uk_feature_usage", columnNames = {"user_id", "feature", "period"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FeatureUsageJpaEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 50)
    private String feature;

    /** Tháng tính hạn mức, dạng yyyy-MM. */
    @Column(nullable = false, length = 7)
    private String period;

    @Column(name = "used_count", nullable = false)
    private int usedCount;
}
