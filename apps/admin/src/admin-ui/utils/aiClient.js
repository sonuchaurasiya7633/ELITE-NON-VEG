'use client';

const API_BASE = typeof window !== 'undefined' ? '/api/v1' : (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:5000/api/v1');

export async function generateWithAi({ task, prompt, context }) {
  try {
    const token = typeof window !== 'undefined' ? window.sessionStorage.getItem('elite_admin_token') : null;
    const res = await fetch(`${API_BASE}/ai/assistant/admin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        prompt: `${task ? `[${task}] ` : ''}${prompt || ''}${context ? ` | Context: ${JSON.stringify(context)}` : ''}`,
      }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data?.reply || json?.text || null;
  } catch {
    return null;
  }
}
