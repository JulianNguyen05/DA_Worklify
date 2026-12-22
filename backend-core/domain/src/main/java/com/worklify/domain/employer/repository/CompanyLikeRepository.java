package com.worklify.domain.employer.repository;

public interface CompanyLikeRepository {
    boolean isLikedByUser(Long userId, Long companyId);
    void addLike(Long userId, Long companyId);
    void removeLike(Long userId, Long companyId);
    int countLikesByCompany(Long companyId);

    /** companyId → số lượt thích (công ty chưa có lượt nào không có trong Map), một truy vấn cho cả trang. */
    java.util.Map<Long, Integer> countLikesByCompanies(java.util.Collection<Long> companyIds);

    /** Trong các công ty này, những công ty người dùng đã thích. */
    java.util.Set<Long> findLikedCompanyIds(Long userId, java.util.Collection<Long> companyIds);
}
