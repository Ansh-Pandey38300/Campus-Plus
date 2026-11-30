const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'
).replace(/\/+$/, '');

const TOKEN_KEY = 'campus_plus_token';

// Shared API request handler.
async function request(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  const contentType = response.headers.get('content-type') || '';

  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message =
      typeof data === 'object' && data !== null
        ? data.message || data.error
        : '';

    throw new Error(
      message || `Request failed with status ${response.status}.`,
    );
  }

  return data;
}

// Attach the logged-in user's JWT.
function authHeaders() {
  const token = localStorage.getItem(TOKEN_KEY);

  if (!token) {
    throw new Error('Please sign in to continue.');
  }

  return {
    Authorization: `Bearer ${token}`,
  };
}

// ==========================================
// Authentication APIs
// ==========================================

export function registerUser({ name, email, password }) {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export function loginUser({ email, password }) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

// Password reset APIs.
export function forgotPassword(email) {
  return request('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function verifyResetOtp(email, otp) {
  return request('/api/auth/verify-reset-otp', {
    method: 'POST',
    body: JSON.stringify({ email, otp }),
  });
}

export function resetPassword(resetToken, newPassword) {
  return request('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ resetToken, newPassword }),
  });
}

export function getCurrentUser(token) {
  return request('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function checkAdminAccess(token) {
  return request('/api/admin/check', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// ==========================================
// Request APIs
// ==========================================

export function getRequestCategories() {
  return request('/api/requests/categories');
}

export function getRequests() {
  return request('/api/requests');
}

export function getRequestById(requestId) {
  return request(`/api/requests/${encodeURIComponent(requestId)}`);
}

export function getPickupLocations() {
  return request('/api/requests/pickup-locations');
}

export function createRequest(payload) {
  return request('/api/requests', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

// ==========================================
// Seller Item APIs
// ==========================================

export function getSellerItemCategories() {
  return getRequestCategories();
}

export function getSellerItems(category) {
  const query = category
    ? `?category=${encodeURIComponent(category)}`
    : '';

  return request(`/api/seller-items${query}`);
}

export function getMySellerItems() {
  return request('/api/seller-items/my', {
    headers: authHeaders(),
  });
}

export function createSellerItem(payload) {
  return request('/api/seller-items', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

// ==========================================
// Offer APIs
// ==========================================

export function getOffersForRequest(requestId) {
  return request(
    `/api/offers/requests/${encodeURIComponent(requestId)}`,
    {
      headers: authHeaders(),
    }
  );
}

export function getMyOfferForRequest(requestId) {
  return request(
    `/api/offers/requests/${encodeURIComponent(requestId)}/mine`,
    {
      headers: authHeaders(),
    }
  );
}

export function submitOffer(requestId, payload) {
  return request(
    `/api/offers/requests/${encodeURIComponent(requestId)}`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    }
  );
}

export function getOfferHistory(offerId) {
  return request(
    `/api/offers/${encodeURIComponent(offerId)}/history`,
    {
      headers: authHeaders(),
    }
  );
}

export function selectOffer(offerId) {
  return request(
    `/api/offers/${encodeURIComponent(offerId)}/select`,
    {
      method: 'POST',
      headers: authHeaders(),
    }
  );
}

// ==========================================
// Deal APIs
// ==========================================

export function getDealDetails(dealId) {
  return request(
    `/api/deals/${encodeURIComponent(dealId)}`,
    {
      headers: authHeaders(),
    }
  );
}

export function getMyDeals() {
  return request('/api/deals/my', {
    headers: authHeaders(),
  });
}

// ==========================================
// Razorpay Payment APIs
// ==========================================

export function createRazorpayOrder(dealId) {
  return request(
    `/api/deals/${encodeURIComponent(dealId)}/create-order`,
    {
      method: 'POST',
      headers: authHeaders(),
    }
  );
}

export function verifyRazorpayPayment(dealId, paymentResponse) {
  return request(
    `/api/deals/${encodeURIComponent(dealId)}/verify-payment`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(paymentResponse),
    }
  );
}

// ==========================================
// Handover APIs
// ==========================================

export function markDealHandedOver(dealId) {
  return request(
    `/api/deals/${encodeURIComponent(dealId)}/handover`,
    {
      method: 'POST',
      headers: authHeaders(),
    }
  );
}

export function confirmDealHandover(dealId) {
  return request(
    `/api/deals/${encodeURIComponent(dealId)}/confirm-handover`,
    {
      method: 'POST',
      headers: authHeaders(),
    }
  );
}

// ==========================================
// Legacy Offline Payment APIs
// ==========================================

export function markPaymentCompleted(dealId, paymentMethod) {
  return request(
    `/api/deals/${encodeURIComponent(dealId)}/payment-completed`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        payment_method: paymentMethod,
      }),
    }
  );
}

export function confirmPaymentReceived(dealId) {
  return request(
    `/api/deals/${encodeURIComponent(dealId)}/confirm-payment`,
    {
      method: 'POST',
      headers: authHeaders(),
    }
  );
}

// ==========================================
// Rating APIs
// ==========================================

export function getDealRating(dealId) {
  return request(
    `/api/ratings/deals/${encodeURIComponent(dealId)}`,
    {
      headers: authHeaders(),
    }
  );
}

export function getSellerRatings(sellerId) {
  return request(
    `/api/ratings/sellers/${encodeURIComponent(sellerId)}`,
    {
      headers: authHeaders(),
    }
  );
}

export function submitDealRating(payload) {
  return request('/api/ratings', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

// ==========================================
// Complaint APIs
// ==========================================

export function submitComplaint(payload) {
  return request('/api/complaints', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

// ==========================================
// Admin APIs
// ==========================================

export function getAdminComplaints() {
  return request('/api/admin/complaints', {
    headers: authHeaders(),
  });
}

export function moderateComplaint(complaintId, payload) {
  return request(
    `/api/admin/complaints/${complaintId}/moderate`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    }
  );
}

export function getAdminUsers(search = '') {
  const query = search
    ? `?search=${encodeURIComponent(search)}`
    : '';

  return request(`/api/admin/users${query}`, {
    headers: authHeaders(),
  });
}

export function unblockAdminUser(userId) {
  return request(
    `/api/admin/users/${encodeURIComponent(userId)}/unblock`,
    {
      method: 'PATCH',
      headers: authHeaders(),
    }
  );
}

export function getAdminReports() {
  return request('/api/admin/reports', {
    headers: authHeaders(),
  });
}

// ==========================================
// Notification APIs
// ==========================================

export function getNotifications(limit = 20, offset = 0) {
  return request(
    `/api/notifications?limit=${limit}&offset=${offset}`,
    {
      headers: authHeaders(),
    }
  );
}

export function getUnreadNotificationCount() {
  return request('/api/notifications/unread-count', {
    headers: authHeaders(),
  });
}

export function markNotificationAsRead(id) {
  return request(`/api/notifications/${id}/read`, {
    method: 'PATCH',
    headers: authHeaders(),
  });
}

export function markAllNotificationsAsRead() {
  return request('/api/notifications/read-all', {
    method: 'PATCH',
    headers: authHeaders(),
  });
}

// ==========================================
// Profile APIs
// ==========================================

export function getMyProfile() {
  return request('/api/profile/me', {
    headers: authHeaders(),
  });
}

// ==========================================
// DBMS Transaction Monitor APIs
// ==========================================

export function getDbmsTransactions(limit = 50) {
  return request(
    `/api/dbms/transactions?limit=${encodeURIComponent(limit)}`,
    {
      headers: authHeaders(),
    }
  );
}

export function getDbmsTransactionDetails(transactionId) {
  return request(
    `/api/dbms/transactions/${encodeURIComponent(transactionId)}`,
    {
      headers: authHeaders(),
    }
  );
}

export function getDbmsStatistics() {
  return request('/api/dbms/statistics', {
    headers: authHeaders(),
  });
}

export function getDbmsDatabaseInformation() {
  return request('/api/dbms/database', {
    headers: authHeaders(),
  });
}

// ==========================================
// Conflict Serializability API
// ==========================================

export function analyzeDbmsConflict(schedule) {
  return request('/api/dbms/analyze/conflict', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ schedule }),
  });
}

// ==========================================
// View Serializability API
// ==========================================

export function analyzeDbmsView(schedule) {
  return request('/api/dbms/analyze/view', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ schedule }),
  });
}

// ==========================================
// Two-Phase Locking API
// ==========================================

export function analyzeDbmsLocking(schedule) {
  return request('/api/dbms/analyze/locking', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ schedule }),
  });
}

// ==========================================
// Schedule Equivalence API
// ==========================================

export function analyzeDbmsEquivalence(scheduleA, scheduleB) {
  return request('/api/dbms/analyze/equivalence', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({
      scheduleA,
      scheduleB,
    }),
  });
}

// ==========================================
// Complete Schedule Analysis API
// ==========================================

export function analyzeDbmsSchedule(schedule) {
  return request('/api/dbms/analyze/schedule', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ schedule }),
  });
}