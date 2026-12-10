import axios from 'axios';
import { Book, BookInfo, VisitorRecord, User, Purchase, BookPDF } from '@digital-library/types';

const API_BASE = '/api';

// Cache & Deduplication Stores
let booksCache: Book[] | null = null;
let booksPromise: Promise<Book[]> | null = null;

let visitorsCache: VisitorRecord[] | null = null;
let visitorsPromise: Promise<VisitorRecord[]> | null = null;

let recentBuyersCache: Purchase[] | null = null;
let recentBuyersPromise: Promise<Purchase[]> | null = null;

let myPurchasesCache: any = null;
let myPurchasesPromise: Promise<any> | null = null;

export const clearApiCaches = () => {
  booksCache = null;
  booksPromise = null;
  visitorsCache = null;
  visitorsPromise = null;
  recentBuyersCache = null;
  recentBuyersPromise = null;
  myPurchasesCache = null;
  myPurchasesPromise = null;
};

// Get Token from localStorage
export const getAuthToken = () => localStorage.getItem('dl_token');
export const setAuthToken = (token: string) => {
  localStorage.setItem('dl_token', token);
  clearApiCaches();
};
export const removeAuthToken = () => {
  localStorage.removeItem('dl_token');
  clearApiCaches();
};
export const getSavedUser = (): User | null => {
  const token = localStorage.getItem('dl_token');
  if (!token) return null;
  const u = localStorage.getItem('dl_user');
  try {
    return u ? JSON.parse(u) : null;
  } catch {
    return null;
  }
};
export const setSavedUser = (user: User) => {
  localStorage.setItem('dl_user', JSON.stringify(user));
  clearApiCaches();
};

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const publicAuthEndpoints = [
    '/auth/login',
    '/auth/register',
    '/auth/forgot-password',
    '/auth/forgot-password/send-otp',
    '/auth/forgot-password/verify-otp',
    '/auth/forgot-password/reset',
    '/auth/send-otp',
    '/auth/verify-otp',
    '/auth/social-login',
  ];

  const url = config.url || '';
  const isPublicAuth = publicAuthEndpoints.some((endpoint) => url.includes(endpoint));

  if (!isPublicAuth) {
    const token = getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } else {
    // Prevent stale or expired JWT tokens from attaching to public auth requests
    delete config.headers.Authorization;
  }
  return config;
});

// Strictly fetch from API with deduplication & caching
export const fetchBooks = async (
  params?: { search?: string; category?: string; maxPrice?: number },
  forceRefresh = false
): Promise<Book[]> => {
  if (!params && !forceRefresh && booksCache) return booksCache;
  if (!params && !forceRefresh && booksPromise) return booksPromise;

  const queryParams = forceRefresh ? { ...(params || {}), _t: Date.now() } : params;
  const req = api.get('/books', {
    params: queryParams,
    headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
  }).then((res) => {
    if (!params) booksCache = res.data;
    booksPromise = null;
    return res.data;
  }).catch((err) => {
    booksPromise = null;
    throw err;
  });

  if (!params && !forceRefresh) booksPromise = req;
  return req;
};

export const invalidateBooksCache = () => {
  booksCache = null;
  booksPromise = null;
};

export const fetchBookById = async (bookId: string): Promise<Book> => {
  const res = await api.get(`/books/${bookId}`, {
    params: { _t: Date.now() },
    headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
  });
  return res.data;
};

export const fetchBookPdfs = async (bookId: string): Promise<BookPDF[]> => {
  const res = await api.get(`/books/${bookId}/pdfs`);
  return res.data;
};

export const fetchBookInfos = async (): Promise<BookInfo[]> => {
  const res = await api.get('/book-info');
  return res.data;
};

export const fetchVisitorBook = async (params?: { name?: string; year?: number }) => {
  const res = await api.get('/visitors/book-format', { params });
  return res.data;
};

export const fetchVisitors = async (params?: { search?: string; name?: string; year?: number }): Promise<VisitorRecord[]> => {
  if (!params && visitorsCache) return visitorsCache;
  if (!params && visitorsPromise) return visitorsPromise;

  const req = api.get('/visitors', { params }).then((res) => {
    if (!params) visitorsCache = res.data;
    visitorsPromise = null;
    return res.data;
  }).catch((err) => {
    visitorsPromise = null;
    throw err;
  });

  if (!params) visitorsPromise = req;
  return req;
};

export const fetchRecentBuyers = async (): Promise<Purchase[]> => {
  if (recentBuyersCache) return recentBuyersCache;
  if (recentBuyersPromise) return recentBuyersPromise;

  recentBuyersPromise = api.get('/orders/recent-buyers', {
    params: { _t: Date.now() },
    headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
  }).then((res) => {
    recentBuyersCache = res.data;
    recentBuyersPromise = null;
    return res.data;
  }).catch((err) => {
    recentBuyersPromise = null;
    throw err;
  });

  return recentBuyersPromise;
};

export const fetchMyPurchases = async () => {
  if (myPurchasesCache) return myPurchasesCache;
  if (myPurchasesPromise) return myPurchasesPromise;

  myPurchasesPromise = api.get('/orders/my-purchases', {
    params: { _t: Date.now() },
    headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
  }).then((res) => {
    myPurchasesCache = res.data;
    myPurchasesPromise = null;
    return res.data;
  }).catch((err) => {
    myPurchasesPromise = null;
    throw err;
  });

  return myPurchasesPromise;
};

export const loginWithEmail = async (email: string, password: string) => {
  const cleanEmail = (email || '').trim();
  const res = await api.post('/auth/login', { email: cleanEmail, password });
  return res.data;
};

export const registerWithEmail = async (name: string, email: string, password: string) => {
  const cleanName = (name || '').trim();
  const cleanEmail = (email || '').trim();
  const res = await api.post('/auth/register', { name: cleanName, email: cleanEmail, password });
  return res.data;
};

export const socialLogin = async (provider: 'google' | 'microsoft' | 'apple' | 'facebook') => {
  const res = await api.post('/auth/social-login', { provider });
  return res.data;
};

export const forgotPassword = async (email: string, newPassword: string) => {
  const cleanEmail = (email || '').trim();
  const res = await api.post('/auth/forgot-password', { email: cleanEmail, newPassword });
  return res.data;
};

export const sendPasswordResetOtp = async (email: string) => {
  const cleanEmail = (email || '').trim();
  const res = await api.post('/auth/forgot-password/send-otp', { email: cleanEmail });
  return res.data;
};

export const verifyPasswordResetOtp = async (email: string, otp: string) => {
  const cleanEmail = (email || '').trim();
  const cleanOtp = (otp || '').trim();
  const res = await api.post('/auth/forgot-password/verify-otp', { email: cleanEmail, otp: cleanOtp });
  return res.data;
};

export const resetPasswordWithOtp = async (email: string, otp: string, newPassword: string) => {
  const cleanEmail = (email || '').trim();
  const cleanOtp = (otp || '').trim();
  const res = await api.post('/auth/forgot-password/reset', { email: cleanEmail, otp: cleanOtp, newPassword });
  return res.data;
};

export const changePassword = async (currentPassword: string, newPassword: string) => {
  const res = await api.post('/auth/change-password', { currentPassword, newPassword });
  return res.data;
};

let pricingCache: any = null;
let pricingPromise: Promise<any> | null = null;

export const fetchUserPricing = async (timezone?: string) => {
  if (pricingCache) return pricingCache;
  if (pricingPromise) return pricingPromise;

  pricingPromise = api
    .get('/orders/pricing', { params: timezone ? { tz: timezone } : undefined })
    .then((res) => {
      pricingCache = res.data;
      pricingPromise = null;
      return res.data;
    })
    .catch(() => {
      pricingPromise = null;
      return null;
    });

  return pricingPromise;
};

export const createRazorpayOrder = async (
  bookIdOrData: string | { bookId?: string; amount?: number; currency?: string; receipt?: string; timezone?: string }
) => {
  const payload = typeof bookIdOrData === 'string' ? { bookId: bookIdOrData } : bookIdOrData;
  const res = await api.post('/create-order', payload);
  return res.data;
};

export const createOrder = createRazorpayOrder;

export const verifyRazorpayPayment = async (paymentData: any) => {
  const res = await api.post('/verify-payment', paymentData);
  clearApiCaches();
  return res.data;
};

export const verifyPayment = verifyRazorpayPayment;

export const fetchSiteViews = async (): Promise<number> => {
  try {
    const res = await api.get('/stats/views');
    return res.data.views;
  } catch (err) {
    console.error('Failed to fetch site views', err);
    return 0;
  }
};

export const recordSiteVisit = async (): Promise<number> => {
  try {
    const res = await api.post('/stats/visit');
    if (res.data && typeof res.data.views === 'number') {
      localStorage.setItem('dl_site_views', res.data.views.toString());
      return res.data.views;
    }
  } catch (err) {
    // API is offline or proxy unreachable, use resilient local store
  }

  const stored = localStorage.getItem('dl_site_views');
  const count = stored ? parseInt(stored, 10) + 1 : 1;
  localStorage.setItem('dl_site_views', count.toString());
  return count;
};

export default api;
