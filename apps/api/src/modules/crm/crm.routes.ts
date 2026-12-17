import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { bulkEnquirySchema, phoneSchema, reviewSchema } from '@elite/validation';
import {
  BulkEnquiryModel,
  CheckoutSessionModel,
  CrmNoteModel,
  CrmTaskModel,
  LeadModel,
  MembershipPlanModel,
  OrderModel,
  ProductModel,
  ReferralModel,
  ReviewModel,
  SupportTicketModel,
  UserModel,
  WalletTransactionModel,
} from '../../database/models/index.js';
import { optionalAuth, requireAuth, requirePermission } from '../../middlewares/auth.js';
import { recordAudit } from '../../middlewares/audit.js';
import { AppError, asyncHandler } from '../../middlewares/errorHandler.js';
import { validateBody } from '../../middlewares/validate.js';
import { emitRealtime } from '../../events/socket.js';
import { dispatchNotification } from '../platform/notificationDispatch.js';
import { loadSiteInfo } from '../cms/siteContent.js';
import { crmRulesSchema, loadCrmRules, loadCustomers, loadFollowUps, ordersFilter, saveCrmRules } from './customerBook.js';

export const customersRouter = Router();
export const crmRouter = Router();

// ==================== CUSTOMERS & LOYALTY ====================
customersRouter.get(
  '/',
  requireAuth,
  requirePermission('customers:view'),
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = { roleCode: 'CUSTOMER' };
    if (req.query.tag) filter.tags = req.query.tag;
    if (req.query.q) {
      const regex = new RegExp(String(req.query.q), 'i');
      filter.$or = [{ name: regex }, { phone: regex }, { contactPhone: regex }, { email: regex }];
    }
    const users = await UserModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();

    const orderAgg = await OrderModel.aggregate([
      { $match: { status: { $nin: ['CANCELLED', 'REFUNDED'] } } },
      { $group: { _id: '$customerPhone', orderCount: { $sum: 1 }, totalSpentPaise: { $sum: '$totalPaise' }, lastOrderAt: { $max: '$createdAt' } } },
    ]);
    const statsByPhone = new Map(orderAgg.map((a) => [a._id, a]));
    // Fingerprint accounts have no verified number, so their orders are counted by account.
    const accountAgg = await OrderModel.aggregate([
      { $match: { userId: { $in: users.filter((u) => !u.phone).map((u) => u._id) }, status: { $nin: ['CANCELLED', 'REFUNDED'] } } },
      { $group: { _id: '$userId', orderCount: { $sum: 1 }, totalSpentPaise: { $sum: '$totalPaise' }, lastOrderAt: { $max: '$createdAt' } } },
    ]);
    const statsByAccount = new Map(accountAgg.map((a) => [String(a._id), a]));

    const enriched = users.map((u) => {
      const st = u.phone ? statsByPhone.get(u.phone) : statsByAccount.get(String(u._id));
      return {
        ...u,
        phone: u.phone || u.contactPhone,
        orderCount: st?.orderCount || 0,
        lifetimeValuePaise: st?.totalSpentPaise || 0,
        lastOrderAt: st?.lastOrderAt || null,
      };
    });

    res.json({ success: true, data: enriched });
  })
);

customersRouter.patch(
  '/:id',
  requireAuth,
  requirePermission('customers:edit'),
  asyncHandler(async (req, res) => {
    const { tags, isBlocked } = req.body;
    const updated = await UserModel.findByIdAndUpdate(
      req.params.id,
      { ...(tags ? { tags } : {}), ...(typeof isBlocked === 'boolean' ? { isBlocked } : {}) },
      { new: true }
    ).lean();
    await recordAudit({ req, action: 'CUSTOMER_UPDATE', module: 'customers', entityId: String(req.params.id), updatedValue: req.body });
    res.json({ success: true, data: updated });
  })
);

// Public memberships list
customersRouter.get(
  '/memberships',
  asyncHandler(async (_req, res) => {
    const plans = await MembershipPlanModel.find({ isActive: true }).sort({ pricePaise: 1 }).lean();
    res.json({ success: true, data: plans });
  })
);

// Customer wallet ledger & referrals
customersRouter.get(
  '/wallet/my',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [transactions, referrals, user] = await Promise.all([
      WalletTransactionModel.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(30).lean(),
      ReferralModel.find({ referrerId: req.user!.id }).populate('refereeId', 'name createdAt').lean(),
      UserModel.findById(req.user!.id).select('walletBalancePaise loyaltyPoints referralCode membershipPlan').lean(),
    ]);
    res.json({ success: true, data: { user, transactions, referrals } });
  })
);

// ==================== REVIEWS ====================
customersRouter.get(
  '/reviews',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const isStaff = req.user?.permissions.some((p) => ['*', 'reviews:moderate'].includes(p));
    const filter: Record<string, unknown> = {};
    if (req.query.productId) filter.productId = String(req.query.productId);
    // Reviews that nobody has checked yet are for staff only.
    if (!isStaff || req.query.publicOnly === 'true') filter.status = 'APPROVED';
    else if (req.query.status) filter.status = String(req.query.status);
    const reviews = await ReviewModel.find(filter)
      .select(isStaff ? '' : '-userId -orderId')
      .sort({ createdAt: -1 })
      .limit(isStaff ? 200 : 50)
      .lean();
    res.json({ success: true, data: reviews });
  })
);

customersRouter.post(
  '/reviews',
  requireAuth,
  validateBody(reviewSchema),
  asyncHandler(async (req, res) => {
    const product = await ProductModel.findById(req.body.productId).lean();
    if (!product) throw new AppError('Product not found', 404);
    const hasBought = await OrderModel.exists({
      userId: req.user!.id,
      'items.productId': product._id,
      status: 'DELIVERED',
    });
    const review = await ReviewModel.create({
      ...req.body,
      productName: product.name,
      userId: req.user!.id,
      customerName: req.user!.name,
      isVerifiedPurchase: Boolean(hasBought),
      status: 'PENDING',
    });
    res.status(201).json({ success: true, message: 'Review submitted for moderation', data: review });
  })
);

customersRouter.patch(
  '/reviews/:id/moderate',
  requireAuth,
  requirePermission('reviews:moderate'),
  asyncHandler(async (req, res) => {
    const { status, adminResponse } = req.body;
    if (status && !['PENDING', 'APPROVED', 'REJECTED'].includes(status)) throw new AppError('Unknown review status', 400);
    const review = await ReviewModel.findByIdAndUpdate(
      req.params.id,
      { ...(status ? { status } : {}), ...(adminResponse !== undefined ? { adminResponse } : {}) },
      { new: true }
    );
    if (!review) throw new AppError('Review not found', 404);

    // Recompute product ratingAvg & ratingCount from approved reviews
    const agg = await ReviewModel.aggregate([
      { $match: { productId: review.productId, status: 'APPROVED', isDemoData: { $ne: true } } },
      { $group: { _id: '$productId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    await ProductModel.findByIdAndUpdate(review.productId, {
      ratingAvg: agg[0] ? Math.round(agg[0].avg * 10) / 10 : 0,
      ratingCount: agg[0]?.count || 0,
    });

    res.json({ success: true, data: review });
  })
);

// ==================== SUPPORT TICKETS & BULK ENQUIRIES ====================
customersRouter.get(
  '/tickets',
  requireAuth,
  asyncHandler(async (req, res) => {
    const isStaff = req.user!.roleCode !== 'CUSTOMER';
    const filter: Record<string, unknown> = isStaff ? {} : { userId: req.user!.id };
    if (req.query.status && req.query.status !== 'ALL') filter.status = req.query.status;
    const tickets = await SupportTicketModel.find(filter).sort({ updatedAt: -1, createdAt: -1 }).limit(150).lean();
    res.json({ success: true, data: tickets });
  })
);

// Public customer lookup of their own tickets by phone or ticketNumber
customersRouter.get(
  '/tickets/lookup',
  asyncHandler(async (req, res) => {
    const phone = String(req.query.phone || '').replace(/\D/g, '').slice(-10);
    const ticketNumber = String(req.query.ticketNumber || '').trim().toUpperCase();
    if (!phone && !ticketNumber) {
      res.json({ success: true, data: [] });
      return;
    }
    const filter: Record<string, unknown> = ticketNumber
      ? { ticketNumber }
      : { customerPhone: new RegExp(`${phone}$`) };
    const tickets = await SupportTicketModel.find(filter).sort({ updatedAt: -1, createdAt: -1 }).limit(50).lean();
    res.json({ success: true, data: tickets });
  })
);

customersRouter.post(
  '/tickets',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const subject = String(req.body.subject || '').trim();
    const message = String(req.body.message || subject).trim();
    if (!subject) throw new AppError('Ticket subject is required', 400);

    const customerName = String(req.body.customerName || req.user?.name || 'Customer').trim();
    const customerPhone = String(req.body.customerPhone || req.user?.phone || '9000000001').replace(/\D/g, '').slice(-10) || '9000000001';

    let resolvedOrderId = undefined;
    const rawOrderRef = String(req.body.orderNumber || req.body.orderId || '').trim();
    if (rawOrderRef) {
      const matchedOrder = await OrderModel.findOne({ orderNumber: rawOrderRef.toUpperCase() }).select('_id').lean();
      if (matchedOrder) resolvedOrderId = matchedOrder._id;
    }

    const allowedCats = ['ORDER', 'QUALITY', 'DELIVERY', 'PAYMENT', 'REFUND', 'GENERAL'];
    const category = allowedCats.includes(String(req.body.category || '').toUpperCase())
      ? String(req.body.category).toUpperCase()
      : 'GENERAL';
    const allowedPrios = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
    const priority = allowedPrios.includes(String(req.body.priority || '').toUpperCase())
      ? String(req.body.priority).toUpperCase()
      : 'MEDIUM';

    const ticketNumber = `TKT-${Date.now().toString().slice(-6)}`;
    const ticket = await SupportTicketModel.create({
      ticketNumber,
      userId: req.user?.id,
      customerName,
      customerPhone,
      orderId: resolvedOrderId,
      category,
      priority,
      subject: rawOrderRef && !subject.includes(rawOrderRef) ? `[${rawOrderRef}] ${subject}` : subject,
      messages: [
        {
          senderRole: 'CUSTOMER',
          senderName: customerName,
          body: message,
        },
      ],
    });
    emitRealtime('ticket:created', { ticketNumber, subject: ticket.subject, customerName }, 'admin');
    await dispatchNotification({
      targetRole: 'ADMIN',
      eventType: 'TICKET_CREATED',
      title: `New Support Ticket ${ticketNumber}`,
      body: `${customerName} (${category}): ${subject}`,
      url: '/tickets',
    });
    res.status(201).json({ success: true, message: `Support ticket ${ticketNumber} created`, data: ticket });
  })
);

// Admin update ticket status, priority, or send staff reply
customersRouter.patch(
  '/tickets/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user!.roleCode === 'CUSTOMER') throw new AppError('Staff permission required', 403);
    const ticket = await SupportTicketModel.findById(req.params.id);
    if (!ticket) throw new AppError('Ticket not found', 404);

    if (req.body.status) ticket.status = req.body.status;
    if (req.body.priority) ticket.priority = req.body.priority;
    if (req.body.reply && String(req.body.reply).trim()) {
      ticket.messages.push({
        senderRole: 'STAFF',
        senderName: req.user!.name || 'Support Team',
        body: String(req.body.reply).trim(),
        isInternal: Boolean(req.body.isInternal),
      });
      if (ticket.status === 'OPEN' && !req.body.status) {
        ticket.status = 'IN_PROGRESS';
      }
    }
    await ticket.save();
    emitRealtime('ticket:updated', { ticketNumber: ticket.ticketNumber, status: ticket.status }, 'admin');
    await dispatchNotification({
      targetRole: 'CUSTOMER',
      userId: ticket.userId ? String(ticket.userId) : undefined,
      phone: ticket.customerPhone,
      eventType: 'TICKET_UPDATED',
      title: `Support Reply • ${ticket.ticketNumber}`,
      body: req.body.reply ? String(req.body.reply).trim().slice(0, 120) : `Ticket status updated to ${ticket.status}`,
      url: '/support',
    });
    await recordAudit({
      req,
      action: 'TICKET_UPDATE',
      module: 'support',
      entityId: String(ticket._id),
      updatedValue: { status: ticket.status, priority: ticket.priority },
    });
    res.json({ success: true, data: ticket });
  })
);

// Customer or staff follow-up reply on a ticket
customersRouter.post(
  '/tickets/:id/reply',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const body = String(req.body.message || req.body.body || '').trim();
    if (!body) throw new AppError('Reply message is required', 400);
    const ticket = await SupportTicketModel.findById(req.params.id);
    if (!ticket) throw new AppError('Ticket not found', 404);

    const isStaff = Boolean(req.user && req.user.roleCode !== 'CUSTOMER');
    ticket.messages.push({
      senderRole: isStaff ? 'STAFF' : 'CUSTOMER',
      senderName: req.body.senderName || req.user?.name || ticket.customerName,
      body,
    });
    if (!isStaff && ticket.status === 'WAITING_CUSTOMER') {
      ticket.status = 'IN_PROGRESS';
    }
    await ticket.save();
    res.json({ success: true, data: ticket });
  })
);

// Contact, bulk order, supplier and job forms of the website. Each one becomes a lead for the team.
const ENQUIRY_LABELS = {
  CONTACT: 'Contact form',
  BULK: 'Bulk order',
  SUPPLIER: 'Supplier',
  JOB: 'Job application',
} as const;
const enquirySchema = z.object({
  kind: z.enum(['CONTACT', 'BULK', 'SUPPLIER', 'JOB']),
  name: z.string().trim().min(2, 'Enter your name').max(80),
  phone: z
    .string()
    .transform((value) => value.replace(/[\s-]/g, ''))
    .pipe(phoneSchema),
  email: z.string().trim().email('Enter a valid email address').optional().or(z.literal('')),
  topic: z.string().trim().max(120).default(''),
  message: z.string().trim().max(1500).default(''),
});
const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many messages. Please try again later or call us.' },
});

customersRouter.post(
  '/enquiries',
  enquiryLimiter,
  validateBody(enquirySchema),
  asyncHandler(async (req, res) => {
    const { kind, name, phone, email, topic, message } = req.body as z.infer<typeof enquirySchema>;
    const label = ENQUIRY_LABELS[kind];
    const lead = await LeadModel.create({
      name,
      phone: phone.slice(-10),
      email: email || undefined,
      source: kind === 'BULK' ? 'BULK_ENQUIRY' : 'CONTACT_FORM',
      stage: 'NEW_LEAD',
      interestedProducts: [label, topic].filter(Boolean),
      notes: message,
    });
    await dispatchNotification({
      targetRole: 'ADMIN',
      eventType: 'LEAD_CREATED',
      title: `New enquiry: ${label}`,
      body: `${name}${topic ? ` (${topic})` : ''}`,
      url: '/crm',
    });
    res.status(201).json({ success: true, message: 'Thank you! Our team will contact you soon.', data: { id: lead._id } });
  })
);

customersRouter.post(
  '/bulk-enquiries',
  validateBody(bulkEnquirySchema),
  asyncHandler(async (req, res) => {
    const enquiry = await BulkEnquiryModel.create(req.body);
    await LeadModel.create({
      name: `${req.body.contactName} (${req.body.businessName})`,
      phone: req.body.phone,
      email: req.body.email,
      source: 'BULK_ENQUIRY',
      stage: 'NEW_LEAD',
      interestedProducts: req.body.categories,
      notes: `Estimated ${req.body.estimatedOrderKg} kg (${req.body.frequency}). ${req.body.notes || ''}`,
    });
    res.status(201).json({ success: true, message: 'Bulk enquiry submitted. Our B2B team will contact you shortly.', data: enquiry });
  })
);

customersRouter.get(
  '/bulk-enquiries',
  requireAuth,
  requirePermission('crm:view'),
  asyncHandler(async (_req, res) => {
    const list = await BulkEnquiryModel.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, data: list });
  })
);

// ==================== CRM PIPELINE & ABANDONED CHECKOUTS ====================
crmRouter.get(
  '/overview',
  requireAuth,
  requirePermission('crm:view'),
  asyncHandler(async (_req, res) => {
    const [leads, tasks, abandoned] = await Promise.all([
      LeadModel.find().sort({ createdAt: -1 }).limit(100).lean(),
      CrmTaskModel.find().sort({ dueAt: 1, createdAt: -1 }).limit(50).lean(),
      CheckoutSessionModel.find({ status: { $in: ['ACTIVE', 'ABANDONED'] } }).sort({ updatedAt: -1 }).limit(50).lean(),
    ]);
    const pipelineCounts: Record<string, number> = {};
    for (const l of leads) pipelineCounts[l.stage] = (pipelineCounts[l.stage] || 0) + 1;

    res.json({ success: true, data: { leads, tasks, abandoned, pipelineCounts } });
  })
);

// ---- Today: what the team should do now
crmRouter.get(
  '/today',
  requireAuth,
  requirePermission('crm:view'),
  asyncHandler(async (_req, res) => {
    const [rules, site] = await Promise.all([loadCrmRules(), loadSiteInfo()]);
    const customers = await loadCustomers(rules);
    const stages = { NEW: 0, FIRST: 0, REPEAT: 0, VIP: 0, SLEEPING: 0 };
    for (const customer of customers) stages[customer.stage] += 1;
    const [followUps, openLeads, pendingReviews] = await Promise.all([
      loadFollowUps(customers, rules, site.name),
      LeadModel.countDocuments({ stage: { $in: OPEN_LEAD_STAGES } }),
      ReviewModel.countDocuments({ status: 'PENDING' }),
    ]);
    res.json({ success: true, data: { followUps, stages, customers: customers.length, openLeads, pendingReviews, rules } });
  })
);

const doneSchema = z.object({
  id: z.string().min(3).max(200),
  customerKey: z.string().max(120).nullish(),
  note: z.string().trim().max(1000).default(''),
  leadId: z.string().nullish(),
  taskId: z.string().nullish(),
});

crmRouter.post(
  '/today/done',
  requireAuth,
  requirePermission('crm:manage'),
  validateBody(doneSchema),
  asyncHandler(async (req, res) => {
    const { id, customerKey, note, leadId, taskId } = req.body as z.infer<typeof doneSchema>;
    await CrmNoteModel.create({
      customerKey: customerKey || (leadId ? `lead:${leadId}` : 'none'),
      text: note || 'Follow-up done',
      actionId: id,
      actorName: req.user!.name,
    });
    if (taskId) await CrmTaskModel.updateOne({ _id: taskId }, { status: 'DONE' });
    if (leadId) {
      const lead = await LeadModel.findById(leadId);
      if (lead) {
        if (lead.stage === 'NEW_LEAD') lead.stage = 'CONTACTED';
        lead.nextFollowUpAt = undefined;
        lead.activities.push({ channel: 'FOLLOW_UP', summary: note || 'Follow-up done', actorName: req.user!.name });
        await lead.save();
      }
    }
    res.json({ success: true, message: 'Marked as done' });
  })
);

// ---- Customers
crmRouter.get(
  '/customers',
  requireAuth,
  requirePermission('crm:view', 'customers:view'),
  asyncHandler(async (_req, res) => {
    const rules = await loadCrmRules();
    res.json({ success: true, data: await loadCustomers(rules), meta: { rules } });
  })
);

async function findCustomer(key: string) {
  const customer = (await loadCustomers(await loadCrmRules())).find((c) => c.key === key);
  if (!customer) throw new AppError('Customer not found', 404);
  return customer;
}

crmRouter.get(
  '/customers/:key',
  requireAuth,
  requirePermission('crm:view', 'customers:view'),
  asyncHandler(async (req, res) => {
    const customer = await findCustomer(String(req.params.key));
    const phone = customer.phone.replace(/\D/g, '').slice(-10);
    // Tickets can be opened with any number, so for an account only its own tickets are certain.
    const own = customer.userId ? { userId: customer.userId } : { customerPhone: new RegExp(`${phone}$`) };
    const [orders, notes, tickets, reviews] = await Promise.all([
      OrderModel.find(ordersFilter(customer))
        .select('orderNumber status totalPaise createdAt items.productName items.quantity items.weightLabel')
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
      CrmNoteModel.find({ customerKey: customer.key }).sort({ createdAt: -1 }).limit(50).lean(),
      SupportTicketModel.find(own).select('ticketNumber subject status createdAt').sort({ createdAt: -1 }).limit(10).lean(),
      customer.userId ? ReviewModel.find({ userId: customer.userId }).sort({ createdAt: -1 }).limit(10).lean() : [],
    ]);
    res.json({ success: true, data: { customer, orders, notes, tickets, reviews } });
  })
);

crmRouter.post(
  '/customers/:key/notes',
  requireAuth,
  requirePermission('crm:manage', 'customers:edit'),
  asyncHandler(async (req, res) => {
    const text = String(req.body?.text || '').trim().slice(0, 1000);
    if (!text) throw new AppError('Write a note first', 400);
    const customer = await findCustomer(String(req.params.key));
    const note = await CrmNoteModel.create({ customerKey: customer.key, text, actorName: req.user!.name });
    res.status(201).json({ success: true, data: note });
  })
);

crmRouter.put(
  '/rules',
  requireAuth,
  requirePermission('crm:manage'),
  validateBody(crmRulesSchema),
  asyncHandler(async (req, res) => {
    const saved = await saveCrmRules(req.body, req.user!.id);
    await recordAudit({ req, action: 'CRM_RULES_UPDATE', module: 'crm', updatedValue: saved });
    res.json({ success: true, data: saved });
  })
);

// ---- Leads
const OPEN_LEAD_STAGES = ['NEW_LEAD', 'DROP_OFF', 'CONTACTED', 'FOLLOW_UP_SCHEDULED', 'INTERESTED'];
const LEAD_STAGES = [...OPEN_LEAD_STAGES, 'CONVERTED', 'LOST', 'CLOSED'];
const leadSchema = z.object({
  name: z.string().trim().min(2, 'Enter the name').max(80),
  phone: z
    .string()
    .transform((value) => value.replace(/[\s-]/g, ''))
    .pipe(phoneSchema),
  email: z.string().trim().email('Enter a valid email address').optional().or(z.literal('')),
  source: z.enum(['WEBSITE', 'WHATSAPP', 'PHONE', 'CONTACT_FORM', 'CAMPAIGN', 'BULK_ENQUIRY']).default('PHONE'),
  interest: z.string().trim().max(160).default(''),
  notes: z.string().trim().max(1500).default(''),
  nextFollowUpAt: z.string().optional(),
});

crmRouter.get(
  '/leads',
  requireAuth,
  requirePermission('crm:view'),
  asyncHandler(async (_req, res) => {
    const leads = await LeadModel.find().sort({ updatedAt: -1 }).limit(300).lean();
    res.json({ success: true, data: leads });
  })
);

crmRouter.post(
  '/leads',
  requireAuth,
  requirePermission('crm:manage'),
  validateBody(leadSchema),
  asyncHandler(async (req, res) => {
    const { interest, nextFollowUpAt, email, phone, ...rest } = req.body as z.infer<typeof leadSchema>;
    const lead = await LeadModel.create({
      ...rest,
      phone: phone.slice(-10),
      email: email || undefined,
      interestedProducts: interest ? [interest] : [],
      nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt) : undefined,
    });
    res.status(201).json({ success: true, data: lead });
  })
);

crmRouter.patch(
  '/leads/:id',
  requireAuth,
  requirePermission('crm:manage'),
  asyncHandler(async (req, res) => {
    const lead = await LeadModel.findById(req.params.id);
    if (!lead) throw new AppError('Lead not found', 404);
    const { stage, notes, nextFollowUpAt, activitySummary, channel } = req.body || {};
    if (stage) {
      if (!LEAD_STAGES.includes(stage)) throw new AppError('Unknown lead stage', 400);
      lead.stage = stage;
      if (!OPEN_LEAD_STAGES.includes(stage)) lead.nextFollowUpAt = undefined;
    }
    if (notes !== undefined) lead.notes = String(notes).slice(0, 1500);
    if (nextFollowUpAt !== undefined) lead.nextFollowUpAt = nextFollowUpAt ? new Date(nextFollowUpAt) : undefined;
    if (activitySummary) {
      lead.activities.push({
        channel: channel || 'NOTE',
        summary: String(activitySummary).slice(0, 1000),
        actorName: req.user!.name,
      });
    }
    await lead.save();
    res.json({ success: true, data: lead });
  })
);

crmRouter.delete(
  '/leads/:id',
  requireAuth,
  requirePermission('crm:manage'),
  asyncHandler(async (req, res) => {
    const lead = await LeadModel.findByIdAndDelete(req.params.id).lean();
    if (!lead) throw new AppError('Lead not found', 404);
    await recordAudit({ req, action: 'LEAD_DELETE', module: 'crm', entityId: String(lead._id), previousValue: lead.name });
    res.json({ success: true, message: 'Lead deleted' });
  })
);

// ---- Reminders
const taskSchema = z.object({
  title: z.string().trim().min(3, 'Write what has to be done').max(200),
  notes: z.string().trim().max(1000).default(''),
  dueAt: z.string().optional(),
  customerKey: z.string().max(120).nullish(),
});

crmRouter.post(
  '/tasks',
  requireAuth,
  requirePermission('crm:manage'),
  validateBody(taskSchema),
  asyncHandler(async (req, res) => {
    const { title, notes, dueAt, customerKey } = req.body as z.infer<typeof taskSchema>;
    const task = await CrmTaskModel.create({
      title,
      notes,
      dueAt: dueAt ? new Date(dueAt) : undefined,
      customerId: customerKey?.startsWith('user:') ? customerKey.slice(5) : undefined,
      assignedTo: req.user!.id,
      assignedToName: req.user!.name,
    });
    res.status(201).json({ success: true, data: task });
  })
);

crmRouter.patch(
  '/tasks/:id',
  requireAuth,
  requirePermission('crm:manage'),
  asyncHandler(async (req, res) => {
    const task = await CrmTaskModel.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ success: true, data: task });
  })
);
