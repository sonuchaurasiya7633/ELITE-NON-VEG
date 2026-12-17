import { BarChart3, Bike, BookOpen, Boxes, Building2, ClipboardList, CreditCard, FileText, HelpCircle, Image, Layers, Map, MapPin, Menu, Plus, Target, Ticket, UserCheck, Users } from 'lucide-react';

/** Tabs of the modules. `needs`: the server permissions of which the login must have one. */
export const CMS_TABS = [
  { id: 'products', label: 'Products', icon: Boxes, needs: ['products:view', 'products:edit'] },
  { id: 'categories', label: 'Categories', icon: Layers, needs: ['categories:manage'] },
  { id: 'coupons', label: 'Coupons', icon: Ticket, needs: ['marketing:manage'] },
  { id: 'pages', label: 'Pages', icon: FileText, needs: ['cms:manage'] },
  { id: 'menus', label: 'Menus', icon: Menu, needs: ['cms:manage'] },
  { id: 'media', label: 'Banners & Photos', icon: Image, needs: ['cms:manage'] },
  { id: 'blog', label: 'Blog', icon: BookOpen, needs: ['blogs:manage'] },
  { id: 'faq', label: 'FAQs & Testimonials', icon: HelpCircle, needs: ['cms:manage'] },
  { id: 'business', label: 'Business Details', icon: Building2, needs: ['cms:manage'] },
];

export const SEO_TABS = [
  { id: 'overview', label: 'Score & To-do', needs: ['seo:view', 'seo:manage'] },
  { id: 'items', label: 'Page Texts', needs: ['seo:view', 'seo:manage'] },
  { id: 'answers', label: 'AI Answers', needs: ['seo:manage'] },
  { id: 'content', label: 'Article Ideas', needs: ['seo:view', 'seo:manage'] },
  { id: 'settings', label: 'Settings', needs: ['seo:manage'] },
];

export const CRM_TABS = [
  { id: 'today', label: 'Today', needs: ['crm:view'] },
  { id: 'leads', label: 'Leads', needs: ['crm:view'] },
  { id: 'customers', label: 'Customers', needs: ['crm:view', 'customers:view'] },
  { id: 'reviews', label: 'Reviews', needs: ['reviews:moderate'] },
];

export const ORDER_TABS = [
  { id: 'kanban', label: 'All Orders', icon: ClipboardList, needs: ['orders:view'] },
  { id: 'new', label: 'New Order', icon: Plus, needs: ['orders:create'] },
  { id: 'list', label: 'Payment Check', icon: CreditCard, needs: ['orders:view', 'payments:view'] },
];

export const GROCERY_TABS = [
  { id: 'orders', label: 'Grocery Orders', icon: ClipboardList, needs: ['orders:view'] },
  { id: 'items', label: 'Price & Stock', icon: Boxes, needs: ['products:view', 'products:edit'] },
];

export const DELIVERY_TABS = [
  { id: 'zones', label: 'Areas & PIN Codes', icon: MapPin, needs: ['delivery:view', 'delivery:manage'] },
  { id: 'riders', label: 'Riders & Cash', icon: Bike, needs: ['delivery:view', 'riders:manage'] },
  { id: 'requests', label: 'Rider Requests', icon: UserCheck, needs: ['riders:manage'] },
  { id: 'map', label: 'Live Map', icon: Map, needs: ['delivery:view'] },
];

export const ANALYTICS_TABS = [
  { id: 'business', label: 'Sales Report', icon: BarChart3, needs: ['analytics:view'] },
  { id: 'live', label: 'Website Visitors', icon: Users, needs: ['analytics:view'] },
  { id: 'audiences', label: 'Ad Audiences', icon: Target, needs: ['analytics:view'] },
];
