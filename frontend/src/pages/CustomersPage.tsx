import { Users } from 'lucide-react';
import { ModulePlaceholder } from '@/components/ui/ModulePlaceholder';
import { PageHeader } from '@/components/ui/PageHeader';

export default function CustomersPage() {
  return (
    <div className="page">
      <PageHeader title="Customers" description="Customer directory will live here." />
      <ModulePlaceholder
        icon={<Users size={26} />}
        title="Customers module"
        description="Customer accounts, addresses and order history will be added together with the orders schema."
        planned={[
          'customers + addresses tables',
          'Customer list with search and order counts',
          'Customer detail view with order history',
        ]}
      />
    </div>
  );
}
