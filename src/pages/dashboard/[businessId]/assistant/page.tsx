import { Link, useParams } from 'react-router-dom';
import { AssistantShell } from '@/components/assistant/AssistantShell';
import { useBusinessData } from '@/components/dashboard/business-data-provider';

export default function AssistantPage() {
  const { businessId } = useParams<{ businessId: string }>();
  const { business, loading } = useBusinessData();

  if (loading) {
    return null;
  }

  const allocatedModules = (business as { allocatedModules?: unknown } | null)?.allocatedModules;
  const isAssistantEnabled =
    Array.isArray(allocatedModules) && allocatedModules.includes('ai_assistant');

  if (!isAssistantEnabled) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-6 text-center shadow-xs">
        <h1 className="text-base font-semibold text-foreground">AI Assistant is not enabled</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          AI Assistant is not enabled for this business. Please contact your Subscription Admin to
          enable it.
        </p>
        {businessId && (
          <Link
            to={`/dashboard/${encodeURIComponent(businessId)}`}
            className="mt-4 inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
          >
            Back to Dashboard
          </Link>
        )}
      </div>
    );
  }

  return <AssistantShell businessId={businessId} />;
}
