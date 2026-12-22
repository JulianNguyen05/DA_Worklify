import { describe, it, expect } from 'vitest';
import { applyStateForJob } from '@/features/application/applyState';

const app = (id, jobId, status, attemptNo = 1) => ({ id, jobId, status, attemptNo });

describe('applyStateForJob', () => {
  it('chưa nộp thì được ứng tuyển', () => {
    expect(applyStateForJob([app(1, 9, 'PENDING')], 5).state).toBe('none');
  });

  it('đơn gần nhất đang xử lý thì đã ứng tuyển', () => {
    expect(applyStateForJob([app(1, 5, 'WITHDRAWN', 1), app(2, 5, 'REVIEWED', 2)], 5).state).toBe('applied');
  });

  it('đơn gần nhất đã rút hoặc bị từ chối thì được nộp lại', () => {
    expect(applyStateForJob([app(1, 5, 'WITHDRAWN')], 5).state).toBe('reapply');
    expect(applyStateForJob([app(1, 5, 'WITHDRAWN', 1), app(2, 5, 'REJECTED', 2)], '5').state).toBe('reapply');
  });

  it('đủ 3 lần thì không nộp thêm', () => {
    const apps = [app(1, 5, 'WITHDRAWN', 1), app(2, 5, 'REJECTED', 2), app(3, 5, 'WITHDRAWN', 3)];
    expect(applyStateForJob(apps, 5)).toMatchObject({ state: 'maxed', attempts: 3 });
  });

  it('chọn đơn mới nhất theo lần nộp, không theo thứ tự trong mảng', () => {
    expect(applyStateForJob([app(2, 5, 'PENDING', 2), app(1, 5, 'REJECTED', 1)], 5).state).toBe('applied');
  });
});
