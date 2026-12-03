import { Navigate } from 'react-router-dom';
import { getAuthenticatedRedirectUrl } from '@/lib/auth';

/**
 * Redirects logged-in users to their active business dashboard (or admin/create-business)
 * and unauthenticated users to /signin.
 */
export function AuthRedirect() {
  const destination = getAuthenticatedRedirectUrl() ?? '/signin';
  return <Navigate to={destination} replace />;
}

