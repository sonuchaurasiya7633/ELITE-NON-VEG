import { customerFetch } from './customerAuth';

const path = '/ai/assistant/customer';

/** Asks the AI assistant on the server. Returns null when it has no answer, so the chat can use its own. */
export async function askAssistant({ message, history, isLoggedIn }) {
  const init = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history }),
  };
  const ask = () => fetch(`/api/v1${path}`, init);
  try {
    // With a login the assistant can also see the customer's own orders.
    const response = await (isLoggedIn ? customerFetch(path, init).catch(ask) : ask());
    const json = response.ok ? await response.json() : null;
    return json?.data?.reply ? json.data : null;
  } catch {
    return null;
  }
}
