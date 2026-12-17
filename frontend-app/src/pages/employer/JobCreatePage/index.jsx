import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, PlusCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import employerService from '../../../features/employer/employerService';
import PageHeader from '../../../components/common/PageHeader';
import Toast from '../../../components/common/Toast';
import JobPostingForm, { EMPTY_JOB } from '../../../components/job-form/JobPostingForm';
import { FormSkeleton, MissingCompany, useEmployerCompany } from '../../../components/job-form/useEmployerCompany';
import { tx } from '@/i18n';

export default function JobCreatePage() {
  const navigate = useNavigate();
  const { company, loading, missing } = useEmployerCompany();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setError('');
    try {
      await employerService.createJobPosting(company.id, payload);
      toast.success(tx('Đăng tin thành công! Tin đang chờ Admin kiểm duyệt.'));
      navigate('/employer/jobs');
    } catch (err) {
      // 402 (hết hạn mức tin) đã có toast "Xem bảng giá" từ axiosClient
      if (err.response?.status !== 402) {
        setError(err.response?.data?.message || tx('Lỗi khi đăng tin. Vui lòng kiểm tra lại hệ thống.'));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl">
      <Link to="/employer/jobs" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> {tx('Quản lý tin tuyển dụng')}
      </Link>
      <PageHeader
        icon={PlusCircle}
        title={tx('Đăng tin tuyển dụng mới')}
        description={tx('Phần xem trước là đúng cách ứng viên sẽ thấy tin của bạn.')}
      />
      {error && <div className="mb-5"><Toast type="error" message={error} /></div>}
      {loading ? (
        <FormSkeleton />
      ) : missing ? (
        <MissingCompany />
      ) : (
        <JobPostingForm
          mode="create"
          initialData={EMPTY_JOB}
          company={company}
          submitting={submitting}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/employer/jobs')}
        />
      )}
    </div>
  );
}
