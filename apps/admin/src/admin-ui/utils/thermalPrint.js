'use client';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Opens an isolated 80mm thermal POS Bill or Kitchen KOT slip and triggers print.
 * Supports both UI-mapped orders (`order.id`, `order.customer`, `order.amount`) and raw MongoDB orders (`order.orderNumber`, `order.totalPaise`).
 */
export function printThermalOrderSlip(order, mode = 'RECEIPT') {
  if (!order || typeof window === 'undefined') return;
  const win = window.open('', '_blank', 'width=400,height=680');
  if (!win) {
    window.print();
    return;
  }

  const orderId = order.id || order.orderNumber || order._id || 'ORDER';
  const customer = order.customer || order.customerName || 'Walk-in Customer';
  const phone = order.phone || order.customerPhone || '—';
  const address =
    typeof order.address === 'string'
      ? order.address
      : [order.address?.line1, order.address?.city, order.address?.pincode].filter(Boolean).join(', ') || 'Counter Pickup';
  const slot = order.slot || order.deliverySlotLabel || 'Immediate';
  const status = order.status || 'Confirmed';
  const otp = order.deliveryOtp || '';
  const paymentStatus = order.paymentStatus || order.paymentMethod || 'Paid';
  const amount =
    order.amount !== undefined && order.amount !== null
      ? Number(order.amount)
      : Math.round((Number(order.totalPaise) || 0) / 100);
  const discount =
    order.discount !== undefined
      ? Number(order.discount)
      : Math.round((Number(order.discountPaise) || 0) / 100);
  const deliveryFee =
    order.deliveryFee !== undefined
      ? Number(order.deliveryFee)
      : Math.round((Number(order.deliveryFeePaise) || 0) / 100);
  const subtotal = Math.max(0, amount + discount - deliveryFee);

  const items = Array.isArray(order.items) && order.items.length > 0
    ? order.items.map((it) => ({
        name: it.productName || it.name || 'Item',
        weight: it.weightLabel || it.weight || '500g',
        cut: it.cuttingStyleName || it.cut || 'Standard Cut',
        qty: Number(it.quantity || it.qty || 1),
        total: it.lineTotalPaise
          ? Math.round(it.lineTotalPaise / 100)
          : Number(it.unitPrice || it.price || 0) * Number(it.quantity || it.qty || 1),
      }))
    : [
        {
          name: order.item || 'Fresh Cut Order',
          weight: order.weight || '500g',
          cut: order.cut || 'Standard Cut',
          qty: Number(order.qty || 1),
          total: subtotal,
        },
      ];

  const isKot = mode === 'KOT';
  const itemsHtml = items
    .map(
      (it) => `
      <tr>
        <td style="padding:5px 0;vertical-align:top;">
          <div style="font-weight:700;">${escapeHtml(it.name)}</div>
          <div style="font-size:10px;color:#333;">${escapeHtml(it.weight)} · Cut: <b>${escapeHtml(it.cut)}</b></div>
        </td>
        <td style="padding:5px 6px;text-align:center;vertical-align:top;font-weight:700;">×${it.qty}</td>
        ${
          isKot
            ? ''
            : `<td style="padding:5px 0;text-align:right;vertical-align:top;font-weight:700;">₹${it.total.toLocaleString('en-IN')}</td>`
        }
      </tr>`
    )
    .join('');

  win.document.write(`<!doctype html><html><head><title>${isKot ? 'KOT' : 'POS'} ${escapeHtml(orderId)}</title>
    <style>
      @page { margin: 4mm; size: 80mm auto; }
      body { font-family: 'Courier New', Courier, monospace; font-size: 12px; margin: 0 auto; padding: 10px; width: 290px; color: #111; }
      hr { border: none; border-top: 1px dashed #222; margin: 8px 0; }
      table { width: 100%; border-collapse: collapse; }
      .row { display: flex; justify-content: space-between; margin: 2px 0; }
    </style>
  </head><body>
    <div style="text-align:center;">
      <div style="font-size:15px;font-weight:900;letter-spacing:0.5px;">ELITE NONVEG</div>
      <div style="font-size:10px;">${isKot ? 'BUTCHER KITCHEN ORDER TICKET (KOT)' : 'Hyderabad Fresh Cut & Cold-Chain'}</div>
      <div style="font-size:10px;">${new Date(order.createdAt || Date.now()).toLocaleString('en-IN')}</div>
    </div>
    <hr/>
    <div class="row"><span><strong>Order:</strong> ${escapeHtml(orderId)}</span><span>${escapeHtml(order.source || order.channel || 'POS')}</span></div>
    <div><strong>Stage:</strong> ${escapeHtml(status)}</div>
    <div><strong>Slot:</strong> ${escapeHtml(slot)}</div>
    ${otp ? `<div style="margin-top:4px;font-size:13px;font-weight:900;">POD OTP: ${escapeHtml(otp)}</div>` : ''}
    <hr/>
    <div><strong>Customer:</strong> ${escapeHtml(customer)}</div>
    <div><strong>Phone:</strong> ${escapeHtml(phone)}</div>
    ${!isKot ? `<div><strong>Address:</strong> ${escapeHtml(address)}</div>` : ''}
    ${order.rider ? `<div><strong>Rider:</strong> ${escapeHtml(order.rider)}</div>` : ''}
    <hr/>
    <table>
      <thead>
        <tr style="border-bottom:1px solid #222;font-size:10px;text-align:left;">
          <th style="padding-bottom:3px;">ITEM / CUT</th>
          <th style="padding-bottom:3px;text-align:center;">QTY</th>
          ${isKot ? '' : '<th style="padding-bottom:3px;text-align:right;">AMT</th>'}
        </tr>
      </thead>
      <tbody>${itemsHtml}</tbody>
    </table>
    ${order.note || order.customerNotes ? `<hr/><div><strong>Note:</strong> ${escapeHtml(order.note || order.customerNotes)}</div>` : ''}
    ${
      isKot
        ? ''
        : `<hr/>
           <div class="row"><span>Subtotal</span><span>₹${subtotal.toLocaleString('en-IN')}</span></div>
           ${deliveryFee > 0 ? `<div class="row"><span>Delivery Fee</span><span>₹${deliveryFee.toLocaleString('en-IN')}</span></div>` : ''}
           ${discount > 0 ? `<div class="row"><span>Discount</span><span>-₹${discount.toLocaleString('en-IN')}</span></div>` : ''}
           <div class="row" style="font-size:14px;font-weight:900;border-top:1px solid #222;padding-top:4px;margin-top:4px;">
             <span>TOTAL</span><span>₹${amount.toLocaleString('en-IN')}</span>
           </div>
           <div style="margin-top:4px;font-size:11px;"><strong>Payment:</strong> ${escapeHtml(paymentStatus)}</div>`
    }
    <hr/>
    <div style="text-align:center;font-size:10px;">Cut Fresh After Order · Keep Chilled 0–4°C</div>
    <script>window.onload=function(){window.print();}</script>
  </body></html>`);
  win.document.close();
}
