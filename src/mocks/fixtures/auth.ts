export interface AssistantAuthUser {
  id: string;
  name: string | null;
  email: string | null;
  role: { id: string; name: string } | null;
  hasEmployeeProfile: boolean;
}

export interface AssistantAuthBusiness {
  id: string;
  name: string;
  isActive: boolean;
  subscription: {
    status: string | null;
    expiresAt: string | null;
    isActive: boolean;
  };
}

export interface AssistantBusinessOption {
  id: string;
  name: string;
  isActive: boolean;
  allocatedModules: string[];
  isOwner: boolean;
  roleName: string | null;
}

export interface AssistantMeResponse {
  assistantEnabledForBusiness: boolean;
  isOwner: boolean;
  user: AssistantAuthUser;
  business: AssistantAuthBusiness;
  allowedModules: string[];
  reasonCode?: string;
  reasonMessage?: string;
}

export interface AssistantLoginResponse extends AssistantMeResponse {
  success: true;
  businesses: AssistantBusinessOption[];
}

export const assistantBusinessesFixture: AssistantBusinessOption[] = [
  {
    id: 'biz-test-1',
    name: 'Testing Trading Co',
    isActive: true,
    allocatedModules: ['sales', 'procurement', 'inventory', 'ai_assistant'],
    isOwner: true,
    roleName: 'Owner',
  },
  {
    id: 'biz-test-2',
    name: 'Secondary Services Ltd',
    isActive: true,
    allocatedModules: ['sales'],
    isOwner: true,
    roleName: 'Owner',
  },
];

export const assistantMeFixture: AssistantMeResponse = {
  assistantEnabledForBusiness: true,
  isOwner: true,
  user: {
    id: 'user-owner-1',
    name: 'Testing Owner',
    email: 'owner@example.com',
    role: { id: 'role-admin', name: 'Admin' },
    hasEmployeeProfile: true,
  },
  business: {
    id: 'biz-test-1',
    name: 'Testing Trading Co',
    isActive: true,
    subscription: {
      status: 'ACTIVE',
      expiresAt: '2026-12-31T00:00:00.000Z',
      isActive: true,
    },
  },
  allowedModules: ['sales', 'procurement', 'inventory', 'ai_assistant'],
};

