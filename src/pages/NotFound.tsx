import { CloudOff } from 'lucide-react';
import { Link } from 'react-router';

import { EmptyState } from '@/components/common/EmptyState';
import { PageTitle } from '@/components/common/PageTitle';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <>
      <PageTitle title="Page not found" />
      <EmptyState
        icon={CloudOff}
        title="Page not found"
        description="This page doesn't exist."
        action={
          <Button asChild>
            <Link to="/">Go to the dashboard</Link>
          </Button>
        }
      />
    </>
  );
}
