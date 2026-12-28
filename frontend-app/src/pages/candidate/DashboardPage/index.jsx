import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import authService from "../../../features/auth/authService";
import candidateService from "../../../features/candidate/candidateService";
import jobService from "../../../features/job/jobService";
import employerService from "../../../features/employer/employerService";
import { Globe, Heart, FileText, Send, Briefcase, Building2, ArrowRight, MapPin, Search, FilePlus2, AlertCircle, GraduationCap, BellRing } from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import StatCard from "../../../components/common/StatCard";
import Card, { CardHeader } from "../../../components/common/Card";
import EmptyState from "../../../components/common/EmptyState";
import Avatar from "../../../components/common/Avatar";
import { PageLoader } from "../../../components/common/Spinner";
import { buttonClasses } from "../../../components/common/Button";
import { getFileUrl } from "../../../utils/fileUrl";
import { MatchScoreBadge } from "../../../components/shared/MatchScore";
import jobAlertService from "../../../features/jobAlert/jobAlertService";
import { formatDate } from "../../../utils/formatDate";
import { tx } from "@/i18n";

const DashboardPage = () => {
  const [uiState, setUiState] = useState({ isLoading: true, error: null });
  const [data, setData] = useState({
    user: null,
    stats: { cvCount: 0, appCount: 0, jobCount: 0, companyCount: 0 },
    latestJobs: [],
    topCompanies: [],
    alerts: [],
  });

  useEffect(() => {
    const fetchDashboardData = async () => {
      const currentUser = authService.getCurrentUser();

      if (!currentUser?.userId) {
        setUiState({
          isLoading: false,
          error: tx("Không tìm thấy phiên đăng nhập."),
        });
        return;
      }

      try {
        // Tối ưu hoá thời gian tải bằng cách gọi API song song
        const [cvRes, appsRes, jobsRes, companiesRes, alertsRes] =
          await Promise.allSettled([
            candidateService.getCvs(currentUser.userId),
            candidateService.getMyApplications(currentUser.userId),
            jobService.searchJobs({}, 0, 5),
            employerService.getAllCompanies(0, 5),
            jobAlertService.getAlerts(4),
          ]);

        // Trích xuất dữ liệu an toàn
        const cvs = cvRes.status === "fulfilled" ? cvRes.value?.data : [];
        const apps =
          appsRes.status === "fulfilled"
            ? appsRes.value?.data
            : { content: [], totalElements: 0 };
        const jobs =
          jobsRes.status === "fulfilled"
            ? jobsRes.value?.data
            : { content: [], totalElements: 0 };
        const companies =
          companiesRes.status === "fulfilled"
            ? companiesRes.value?.data
            : { content: [], totalElements: 0 };

        // API trả công ty đã duyệt, mới tham gia trước (5 công ty đầu tiên)
        const newestCompanies = companies?.content || [];

        setData({
          user: currentUser,
          stats: {
            cvCount: cvs?.length || 0,
            appCount: apps?.totalElements || apps?.content?.length || 0,
            jobCount: jobs?.totalElements || 0,
            companyCount: companies?.totalElements || 0,
          },
          latestJobs: jobs?.content || [],
          topCompanies: newestCompanies,
          alerts: alertsRes.status === "fulfilled" ? alertsRes.value?.data || [] : [],
        });
      } catch (err) {
        setUiState((prev) => ({
          ...prev,
          error: tx("Đã xảy ra lỗi khi đồng bộ dữ liệu hệ thống."),
        }));
      } finally {
        setUiState((prev) => ({ ...prev, isLoading: false }));
      }
    };

    fetchDashboardData();
  }, []);

  const displayName = useMemo(() => {
    if (data.user?.fullName) return data.user.fullName;
    return data.user?.email ? data.user.email.split("@")[0] : tx("Ứng viên");
  }, [data.user]);

  if (uiState.isLoading) return <PageLoader label={tx("Đang đồng bộ dữ liệu...")} />;

  if (uiState.error) {
    return (
      <div className="page-container py-10">
        <Card>
          <EmptyState tone="danger" icon={AlertCircle} title={tx("Không tải được dữ liệu")} description={uiState.error} />
        </Card>
      </div>
    );
  }

  return (
    <div className="page-container space-y-6 py-8">
      <PageHeader
        overlap
        title={tx("Xin chào, {{v0}}", { v0: displayName })}
        description={tx("Theo dõi tiến độ ứng tuyển và khám phá cơ hội nghề nghiệp mới nhất.")}
        actions={
          <>
            <Link to="/candidate/cv-templates" className={buttonClasses({ variant: "outline" })}>
              <FilePlus2 className="h-4 w-4" /> {tx("Tạo CV")}
            </Link>
            <Link to="/jobs" className={buttonClasses()}>
              <Search className="h-4 w-4" /> {tx("Tìm việc làm")}
            </Link>
          </>
        }
      />

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label={tx("CV hiện có")} value={data.stats.cvCount} hint={tx("Quản lý CV")} to="/candidate/cv-manager" icon={FileText} tone="brand" />
        <StatCard label={tx("Đơn đã nộp")} value={data.stats.appCount} hint={tx("Xem lịch sử ứng tuyển")} to="/candidate/applications" icon={Send} tone="emerald" />
        <StatCard label={tx("Việc làm trên hệ thống")} value={data.stats.jobCount} hint={tx("Khám phá ngay")} to="/jobs" icon={Briefcase} tone="amber" />
        <StatCard label={tx("Công ty đang tuyển")} value={data.stats.companyCount} hint={tx("Xem danh sách")} to="/companies" icon={Building2} tone="violet" />
      </section>

      {data.alerts.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader
            title={tx("Việc mới hợp với bạn")}
            icon={BellRing}
            action={<Link to="/candidate/settings#job-alerts" className="text-sm font-medium text-brand-600 hover:text-brand-700">{tx("Cài đặt báo việc")}</Link>}
          />
          <ul className="divide-y divide-slate-100">
            {data.alerts.map((alert) => (
              <li key={alert.jobId}>
                <Link to={`/jobs/${alert.jobId}`} className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/80">
                  <Avatar src={alert.logoUrl ? getFileUrl(alert.logoUrl) : null} name={alert.companyName || alert.title} square />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-sm font-semibold text-slate-900 group-hover:text-brand-700">{alert.title}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {[alert.companyName, alert.salaryRange || tx("Thỏa thuận"), alert.location].filter(Boolean).join(" · ")}
                    </p>
                    {alert.missingSkills.length > 0 && (
                      <p className="mt-0.5 truncate text-xs text-slate-500">{tx("Còn thiếu: {{skills}}", { skills: alert.missingSkills.join(", ") })}</p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <MatchScoreBadge score={alert.score} title={tx("Điểm lúc báo tin")} />
                    <p className="mt-1 text-xs text-slate-500">{formatDate(alert.createdAt)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
          <GraduationCap className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-slate-900">{tx("Nên học gì để hợp với nhiều việc hơn?")}</h2>
          <p className="mt-0.5 text-sm text-slate-500">{tx("Bản đồ kỹ năng so hồ sơ của bạn với mọi tin đang mở và chỉ ra kỹ năng đáng học nhất.")}</p>
        </div>
        <Link to="/candidate/skill-map" className={buttonClasses({ variant: "outline" })}>
          {tx("Mở bản đồ kỹ năng")} <ArrowRight className="h-4 w-4" />
        </Link>
      </Card>

      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader
            title={tx("Việc làm mới nhất")}
            icon={Briefcase}
            action={<Link to="/jobs" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700">{tx("Xem tất cả")} <ArrowRight className="h-4 w-4" /></Link>}
          />
          {data.latestJobs.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {data.latestJobs.map((job) => (
                <li key={job.id}>
                  <Link to={`/jobs/${job.id}`} className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/80">
                    <Avatar src={job.logoUrl ? getFileUrl(job.logoUrl) : null} name={job.companyName || job.title} square />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-sm font-semibold text-slate-900 group-hover:text-brand-700">{job.title}</p>
                      {job.companyName && <p className="mt-0.5 truncate text-xs text-slate-500">{job.companyName}</p>}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold text-emerald-700">{job.salaryRange || tx("Thỏa thuận")}</p>
                      {job.location && <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500"><MapPin className="h-3 w-3" />{job.location}</p>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Briefcase} title={tx("Chưa có công việc nào được cập nhật.")} />
          )}
        </Card>

        <Card className="overflow-hidden">
          <CardHeader
            title={tx("Doanh nghiệp mới tham gia")}
            icon={Building2}
            action={<Link to="/companies" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700">{tx("Khám phá")} <ArrowRight className="h-4 w-4" /></Link>}
          />
          {data.topCompanies.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {data.topCompanies.map((company) => (
                <li key={company.id}>
                  <Link to={`/companies/${company.id}`} className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/80">
                    <Avatar src={company.logoUrl ? getFileUrl(company.logoUrl) : null} name={company.companyName || "C"} square />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-brand-700">
                        {company.companyName || tx("Công ty chưa cập nhật tên")}
                      </p>
                      {company.website ? (
                        <p className="mt-0.5 inline-flex max-w-full items-center gap-1 text-xs text-slate-500">
                          <Globe className="h-3 w-3 shrink-0" />
                          <span className="truncate">{company.website.replace(/^https?:\/\//, "")}</span>
                        </p>
                      ) : (
                        <p className="mt-0.5 text-xs italic text-slate-400">{tx("Chưa cập nhật website")}</p>
                      )}
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      <Heart className="h-3 w-3 fill-rose-500 text-rose-500" />
                      {company.likeCount || 0}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Building2} title={tx("Chưa có thông tin công ty.")} />
          )}
        </Card>
      </section>
    </div>
  );
};

export default DashboardPage;
