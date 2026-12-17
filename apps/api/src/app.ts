import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { categoriesRouter, inventoryRouter, productsRouter } from './modules/catalog/catalog.routes.js';
import { storefrontRouter } from './modules/catalog/storefrontCatalog.js';
import { cartRouter, checkoutRouter, paymentsRouter } from './modules/commerce/commerce.routes.js';
import { crmRouter, customersRouter } from './modules/crm/crm.routes.js';
import {
  blogsRouter,
  cmsRouter,
  marketingRouter,
  mediaRouter,
  socialRouter,
} from './modules/growth/growth.routes.js';
import { deliveryRouter } from './modules/delivery/zones.js';
import { ordersRouter, ridersRouter, vendorsRouter } from './modules/operations/operations.routes.js';
import { seoRouter } from './modules/seo/seo.routes.js';
import { notificationsRouter } from './modules/platform/notifications.routes.js';
import { adminRouter, aiRouter, analyticsRouter, mapsRouter, settingsRouter } from './modules/platform/platform.routes.js';

export function createApp() {
  const app = express();
  // nginx and Next.js run on the same server and pass the visitor's address on. Without this every visitor
  // looks like 127.0.0.1 and they all share one request limit.
  app.set('trust proxy', 'loopback');

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  const allowedOrigins = new Set([
    env.storefrontUrl,
    env.adminUrl,
    env.riderUrl,
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:3002',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
    'http://127.0.0.1:3002',
  ]);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          allowedOrigins.has(origin) ||
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
          /^https:\/\/([a-z0-9-]+\.)?elitenonveg\.com$/i.test(origin) ||
          /\.devtunnels\.ms$/i.test(origin)
        ) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
    })
  );
  app.use(
    compression({
      filter: (req, res) => {
        if (req.path.includes('/notifications/stream')) return false;
        return compression.filter(req, res);
      },
    })
  );
  app.use(cookieParser());
  app.use(
    express.json({
      limit: '10mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }));

  app.use((req, _res, next) => {
    req.requestId = crypto.randomUUID();
    next();
  });

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.isProd ? 1500 : 20000,
    skip: (req) =>
      req.path.includes('/notifications/stream') ||
      // The website server asks for the search texts of every page it sends. Visitors behind it have their own address.
      (req.path.startsWith('/seo/') && req.method === 'GET' && /^(::1|(::ffff:)?127\.)/.test(req.ip || '')),
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api/v1', apiLimiter);

  // Health Check
  app.get('/health', (_req, res) => {
    res.json({
      success: true,
      service: 'elite-nonveg-api',
      timezone: env.timezone,
      timestamp: new Date().toISOString(),
    });
  });

  // OpenAPI 3.0 Specification endpoint
  app.get('/api/docs', (_req, res) => {
    res.json({
      openapi: '3.0.3',
      info: {
        title: 'Elite Nonveg Commerce & Operations API',
        version: '1.0.0',
        description: 'Versioned REST API for Customer Storefront, Super Admin Control Center, CRM, CMS, and Rider App.',
      },
      servers: [{ url: `${env.apiPublicUrl}/api/v1` }],
      paths: {
        '/auth/otp/request': { post: { summary: 'Request mobile/email OTP' } },
        '/auth/otp/verify': { post: { summary: 'Verify OTP and issue JWT' } },
        '/auth/admin/login': { post: { summary: 'Admin & Staff password login' } },
        '/products': { get: { summary: 'List & smart-search products with filters' }, post: { summary: 'Create product (RBAC)' } },
        '/storefront/catalog': { get: { summary: 'Website catalog: products, packs, cuts, stock, coupons and delivery zones' } },
        '/categories': { get: { summary: 'List categories & subcategories' } },
        '/cart': { get: { summary: 'Get server-hydrated cart with live pricing & cutting charges' } },
        '/checkout/place-order': { post: { summary: 'Server-validated checkout with atomic stock deduction & idempotency' } },
        '/orders': { get: { summary: 'List orders for Kanban Order Board (RBAC)' } },
        '/orders/{id}/status': { patch: { summary: 'Transition order status with state-machine validation' } },
        '/payments/razorpay/config': { get: { summary: 'Get active Razorpay public checkout config' } },
        '/payments/razorpay/create-order': { post: { summary: 'Create live Razorpay order & pending DB order' } },
        '/payments/razorpay/verify': { post: { summary: 'Verify Razorpay HMAC payment signature' } },
        '/payments/razorpay/failure': { post: { summary: 'Record failed or dismissed Razorpay payment' } },
        '/payments/webhook/razorpay': { post: { summary: 'Razorpay webhook receiver with HMAC-SHA256 verification' } },
        '/delivery/check-pincode/{pincode}': { get: { summary: 'Check pincode serviceability and available slots' } },
        '/riders/apply': { post: { summary: 'Public Rider Join Us onboarding application' } },
        '/cms/bootstrap': { get: { summary: 'Fetch dynamic homepage sections, banners, menus, FAQs, and settings' } },
        '/seo/page': { get: { summary: 'Title, description, structured data and main text of one website address' } },
        '/analytics/dashboard': { get: { summary: 'Real database-driven Super Admin KPI metrics' } },
        '/ai/assistant/customer': { post: { summary: 'Customer AI shopping & pre-booking assistant' } },
        '/ai/mcp/tools': { get: { summary: 'Scoped read-only MCP connector tools list' } },
      },
    });
  });

  // Mount Versioned REST APIs
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/categories', categoriesRouter);
  app.use('/api/v1/products', productsRouter);
  app.use('/api/v1/storefront', storefrontRouter);
  app.use('/api/v1/inventory', inventoryRouter);
  app.use('/api/v1/cart', cartRouter);
  app.use('/api/v1/checkout', checkoutRouter);
  app.use('/api/v1/payments', paymentsRouter);
  app.use('/api/v1/orders', ordersRouter);
  app.use('/api/v1/delivery', deliveryRouter);
  app.use('/api/v1/riders', ridersRouter);
  app.use('/api/v1/vendors', vendorsRouter);
  app.use('/api/v1/customers', customersRouter);
  app.use('/api/v1/crm', crmRouter);
  app.use('/api/v1/marketing', marketingRouter);
  app.use('/api/v1/social', socialRouter);
  app.use('/api/v1/seo', seoRouter);
  app.use('/api/v1/blogs', blogsRouter);
  app.use('/api/v1/cms', cmsRouter);
  app.use('/api/v1/media', mediaRouter);
  app.use('/api/v1/analytics', analyticsRouter);
  app.use('/api/v1/ai', aiRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/settings', settingsRouter);
  app.use('/api/v1/maps', mapsRouter);

  app.use((_req, res) => {
    res.status(404).json({ success: false, message: 'API route not found' });
  });

  app.use(errorHandler);
  return app;
}
