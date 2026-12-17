import { ZipAdminClient } from '../../components/ZipAdminClient';

export default function RoutePage() {
  return <ZipAdminClient initialModule="crm" initialSubTab="customers" />;
}
