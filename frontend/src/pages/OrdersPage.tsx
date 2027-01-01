import { ShoppingCart } from 'lucide-react';
import { ModulePlaceholder } from '@/components/ui/ModulePlaceholder';
import { PageHeader } from '@/components/ui/PageHeader';

export default function OrdersPage() {
  return (
    <div className="page">
      <PageHeader title="Orders" description="Order management will live here." />
      <ModulePlaceholder
        icon={<ShoppingCart size={26} />}
        title="Orders module"
        description="Orders, order items, payment status and fulfilment actions will be modelled once the order requirements are defined."
        planned={[
          'orders + order_items tables and statuses',
          'Paginated order list with search and date filters',
          'Order detail view and status updates',
          'Printable invoice / packing slip',
        ]}
      />
    </div>
  );
}
