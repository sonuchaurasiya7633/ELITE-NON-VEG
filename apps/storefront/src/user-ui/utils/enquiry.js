/** Sends a form of the website to the team (admin panel: Customers > Leads). Throws with a text for the customer. */
export async function sendEnquiry(enquiry) {
  let response;
  try {
    response = await fetch('/api/v1/customers/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(enquiry),
    });
  } catch {
    throw new Error('Could not reach the server. Please check your connection and try again.');
  }
  const json = await response.json().catch(() => null);
  if (!response.ok) throw new Error(json?.errors?.[0]?.message || json?.message || 'Your message could not be sent. Please call us.');
}
