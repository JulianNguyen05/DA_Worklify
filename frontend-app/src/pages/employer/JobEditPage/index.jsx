import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, PencilLine } from 'lucide-react';
import toast from 'react-hot-toast';
import employerService from '../../../features/employer/employerService';
import PageHeader from '../../../components/common/PageHeader';
import Toast from '../../../components/common/Toast';
import JobPostingForm, { EMPTY_JOB } from '../../../components/job-form/JobPostingForm';
import { FormSkeleton, MissingCompany, useEmployerCompany } from '../../../components/job-form/useEmployerCompany';
import { tx } from '@/i18n';

export default function JobEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { company, loading: companyLoading, missing } = useEmployerCompany();
  const [job, setJob] = useState(null);
  const [jobLoading, setJobLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setJobLoading(true);
    employerService.getJobDetail(id)
      .then((res) => {
        if (!alive) return;
        const d = res?.data;
        if (!d) {
          setError(tx('Không tìm thấy dữ liệu tin tuyển dụng này.'));
          return;
        }
        setJob({
          ...EMPTY_JOB,
          title: d.title || '',
          location: d.location || '',
          salaryRange: d.salaryRange || '',
          salaryMin: d.salaryMin ?? '',
          salaryMax: d.salaryMax ?? '',
          workType: d.workType || 'FULL_TIME',
          industry: d.industry || '',
          // LocalDateTime (yyyy-MM-ddTHH:mm:ss) → ô datetime-local (yyyy-MM-ddTHH:mm)
          expiresAt: d.expiresAt ? d.expiresAt.substring(0, 16) : '',
          description: d.description || '',
          requirements: d.requirements || '',
        });
      })
      .catch(() => alive && setError(tx('Không thể tải chi tiết tin tuyển dụng từ hệ thống.')))
      .finally(() => alive && setJobLoading(false));
    return () => { alive = false; };
  }, [id]);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setError('');
    try {
      await employerService.updateJobPosting(company.id, id, payload);
      toast.success(tx('Cập nhật tin tuyển dụng thành công!'));
      navigate('/employer/jobs');
    } catch (err) {
      setError(err.response?.data?.message || tx('Có lỗi xảy ra khi lưu thông tin. Vui lòng thử lại.'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  const loading = companyLoading || jobLoading;

  return (
    <div className="mx-auto max-w-7xl">
      <Link to="/employer/jobs" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> {tx('Quản lý tin tuyển dụng')}
      </Link>
      <PageHeader
        icon={PencilLine}
        title={tx('Chỉnh sửa tin tuyển dụng')}
        description={tx('Cập nhật lại nội dung chính xác để thu hút ứng viên nộp hồ sơ.')}
      />
      {error && <div className="mb-5"><Toast type="error" message={error} /></div>}
      {loading ? (
        <FormSkeleton />
      ) : missing ? (
        <MissingCompany />
      ) : job ? (
        <JobPostingForm
          mode="edit"
          initialData={job}
          company={company}
          submitting={submitting}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/employer/jobs')}
        />
      ) : null}
    </div>
  );
}
