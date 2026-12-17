const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export const api = {
  login: (email, password, name) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    }),
  getDashboard: () => request('/dashboard'),
  getTopics: () => request('/topics'),
  getWords: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return request(`/words?${qs.toString()}`);
  },
  getWord: (id) => request(`/words/${id}`),
  updateProgress: (id, body) =>
    request(`/words/${id}/progress`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  getQuiz: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return request(`/quiz?${qs.toString()}`);
  },
  submitQuiz: (payload) =>
    request('/quiz/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getQuizHistory: () => request('/quiz/history'),
  getGrammar: (category) => request(category ? `/grammar?category=${category}` : '/grammar'),
};
