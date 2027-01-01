import { Settings } from 'lucide-react';
import { ModulePlaceholder } from '@/components/ui/ModulePlaceholder';
import { PageHeader } from '@/components/ui/PageHeader';

export default function SettingsPage() {
  return (
    <div className="page">
      <PageHeader title="Settings" description="Store settings will live here." />
      <ModulePlaceholder
        icon={<Settings size={26} />}
        title="Store settings"
        description="Store name, currency, contact details, delivery options and payment settings will be configured here."
        planned={[
          'Store profile: name, logo, contact details',
          'Currency, tax and delivery settings',
          'Payment method configuration',
          'Admin account and password',
        ]}
      />
    </div>
  );
}
