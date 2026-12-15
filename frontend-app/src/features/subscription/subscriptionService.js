import axiosClient from '../../services/axiosClient';

// Gói dịch vụ Pro / Premium (thanh toán giả lập). Mọi hàm trả về response.data ({ code, message, data }).
const subscriptionService = {
  // audience: 'CANDIDATE' | 'EMPLOYER' (công khai, không cần đăng nhập)
  getPlans: async (audience) => (await axiosClient.get('/subscriptions/plans', { params: { audience } })).data,
  getMine: async () => (await axiosClient.get('/subscriptions/me')).data,
  getMyTransactions: async () => (await axiosClient.get('/subscriptions/me/transactions')).data,
  checkout: async (tier, months) => (await axiosClient.post('/subscriptions/checkout', { tier, months })).data,
  getCheckout: async (id) => (await axiosClient.get(`/subscriptions/checkout/${id}`)).data,
  pay: async (id) => (await axiosClient.post(`/subscriptions/checkout/${id}/pay`)).data,
  cancel: async (id) => (await axiosClient.post(`/subscriptions/checkout/${id}/cancel`)).data,
};

export default subscriptionService;
