package com.worklify.domain.interview.model;

public enum InterviewMode {
    /** Phỏng vấn trực tuyến, địa điểm là link họp (gửi sau cũng được). */
    ONLINE,
    /** Tại văn phòng, bắt buộc có địa chỉ. */
    ONSITE,
    /** Gọi điện theo số trong hồ sơ ứng viên. */
    PHONE
}
