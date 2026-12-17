/** The four steps of an open order, in the words of the shop. Each step has one button that moves the order on. */
export const OPEN_STEPS = [
  { id: 'new', title: 'New', hint: 'Accept these first' },
  { id: 'prepare', title: 'Preparing', hint: 'Cut, weigh and pack' },
  { id: 'ready', title: 'Ready', hint: 'Give it to a rider' },
  { id: 'way', title: 'On the way', hint: 'With the rider' },
];

const STEP_OF_STATUS = {
  'New Order': 'new',
  'On Hold': 'new',
  Confirmed: 'prepare',
  'Cutting/Preparing': 'prepare',
  Packed: 'ready',
  'Rider Assigned': 'way',
  'Out for Delivery': 'way',
  'Delivery Failed': 'way',
  'Awaiting Payment': 'unpaid',
};

/** "new", "prepare", "ready", "way", "unpaid" (online payment not finished) or "done". */
export const stepOf = (order) => STEP_OF_STATUS[order.status] || 'done';
export const isOpenOrder = (order) => OPEN_STEPS.some((step) => step.id === stepOf(order));

export const DEPARTMENT_NAMES = { MEAT: 'Meat & fish', GROCERY: 'Grocery', MIXED: 'Meat + Grocery' };

/** A mixed order belongs to both counters. */
export const isForDepartment = (order, department) => !department || order.department === department || order.department === 'MIXED';

export function timeAgo(date) {
  const minutes = Math.round((Date.now() - new Date(date).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
  return new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
