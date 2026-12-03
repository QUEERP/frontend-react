import { SubscriptionPageClient } from '@/components/dashboard/subscription-page-client'
import { useParams } from 'react-router-dom'

export default function SubscriptionPage() {
  const { businessId } = useParams()
  return <SubscriptionPageClient businessId={businessId as string} />
}

