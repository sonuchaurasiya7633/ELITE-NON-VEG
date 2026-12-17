import { sendSeoFile } from '../../services/seo';

export const dynamic = 'force-dynamic';
export const GET = () => sendSeoFile('sitemap.xml');
