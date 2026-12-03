import React, { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Users,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Building2,
  Calendar,
  Lock,
  Zap,
  HelpCircle,
  Check,
  Mail,
  Phone,
  Globe,
  User,
  Send,
  Loader2,
  ChevronDown,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { COUNTRIES } from '@/lib/countries'
import {
  getCountryPhoneRule,
  cleanNationalDigits,
  CountryPhoneRule,
} from '@/lib/country-codes'
import { loadRazorpayScript } from '@/lib/razorpay'
import { Skeleton } from '@/components/ui/skeleton'
import { useBusinessData } from '@/components/dashboard/business-data-provider'
import { cn } from '@/lib/utils'

interface SubscriptionData {
  subscription: {
    id: string
    businessId: string
    status: 'ACTIVE' | 'EXPIRED' | 'INACTIVE'
    startDate: string | null
    expiresAt: string | null
    planName: string | null
    notes: string | null
    remainingDays: number | null
    isExpired: boolean
    isActive: boolean
    freeTrialUsed?: boolean
    growthTrialUsed?: boolean
  }
  quota: {
    maxUsers: number
    usersCount: number
    availableSeats: number
    isLimitReached: boolean
  }
  business: {
    id: string
    name: string
    ownerId: string
    isActive: boolean
  }
}

export function SubscriptionPageClient({ businessId }: { businessId: string }) {
  const navigate = useNavigate()
  const { business, role } = useBusinessData()
  const [data, setData] = useState<SubscriptionData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  // Contact Sales modal state
  const [isContactSalesOpen, setIsContactSalesOpen] = useState(false)
  const [salesForm, setSalesForm] = useState({
    name: '',
    companyName: '',
    email: '',
    country: 'Saudi Arabia',
    message: '',
  })
  const [salesPhone, setSalesPhone] = useState('')
  const [salesSubmitting, setSalesSubmitting] = useState(false)
  const [salesSuccess, setSalesSuccess] = useState(false)

  // Current phone configuration dynamically derived from selected country
  const currentPhoneRule: CountryPhoneRule = useMemo(() => {
    return getCountryPhoneRule(salesForm.country)
  }, [salesForm.country])

  // Handle country switch: updates country and automatically clamps existing digits to new country limit
  const handleCountryChange = (newCountry: string) => {
    const newRule = getCountryPhoneRule(newCountry)
    setSalesForm((prev) => ({ ...prev, country: newCountry }))
    setSalesPhone((prev) => cleanNationalDigits(prev, newRule.dialCode, newRule.maxLength))
  }

  // Handle phone input change: accepts only digits and caps at the country's max length
  const handleSalesPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const sanitized = cleanNationalDigits(e.target.value, currentPhoneRule.dialCode, currentPhoneRule.maxLength)
    setSalesPhone(sanitized)
  }

  const handleOpenContactSales = () => {
    const biz = (data?.business as any) || (business as any) || {}
    const settings = biz.settings || (business as any)?.settings || {}
    const owner = biz.owner || (business as any)?.owner || {}

    const initialCountry =
      biz?.country ||
      settings?.country ||
      (business as any)?.country ||
      'Saudi Arabia'
    const rule = getCountryPhoneRule(initialCountry)
    const initialRawPhone =
      settings?.phone?.trim() ||
      biz?.billingPhone?.trim() ||
      biz?.phone?.trim() ||
      (business as any)?.phone?.trim() ||
      ''
    const initialDigits = cleanNationalDigits(initialRawPhone, rule.dialCode, rule.maxLength)

    const initialEmail =
      settings?.email?.trim() ||
      biz?.billingEmail?.trim() ||
      owner?.email?.trim() ||
      biz?.email?.trim() ||
      ''

    setSalesForm({
      name: owner?.name || '',
      companyName: settings?.companyName || biz?.name || business?.name || '',
      email: initialEmail,
      country: rule.country,
      message: '',
    })
    setSalesPhone(initialDigits)
    setSalesSuccess(false)
    setIsContactSalesOpen(true)
  }

  const handleContactSalesSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (
      !salesForm.name.trim() ||
      !salesForm.companyName.trim() ||
      !salesForm.email.trim() ||
      !salesPhone.trim() ||
      !salesForm.country.trim()
    ) {
      toast.error('Please fill in all required fields.')
      return
    }

    if (salesPhone.length < currentPhoneRule.minLength) {
      toast.error(
        `Please enter a valid ${currentPhoneRule.maxLength}-digit phone number for ${currentPhoneRule.country}.`
      )
      return
    }

    const fullPhoneNumber = `${currentPhoneRule.dialCode} ${salesPhone.trim()}`

    setSalesSubmitting(true)
    try {
      const res = await fetch(`${API_ROOT}/contact-sales`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'contact_sales',
          name: salesForm.name.trim(),
          companyName: salesForm.companyName.trim(),
          email: salesForm.email.trim(),
          phone: fullPhoneNumber,
          country: salesForm.country.trim(),
          message:
            salesForm.message?.trim() ||
            `Enterprise consultation inquiry from business: ${business?.name || 'Customer'} (ID: ${businessId})`,
        }),
      })

      const result = await res.json()
      if (!res.ok || !result.success) {
        throw new Error(result.message || 'Failed to submit sales inquiry.')
      }

      setSalesSuccess(true)
      toast.success('Your enterprise inquiry has been emailed to queerp@queinfotech.com!')
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong. Please try again.')
    } finally {
      setSalesSubmitting(false)
    }
  }

  const API_BASE = useMemo(() => {
    const envBase = (import.meta.env.VITE_API_BASE || '').trim();
    if (envBase) return envBase.replace(/\/$/, '');
    if (typeof window !== 'undefined') {
      const host = window.location.hostname;
      if (host === 'localhost' || host === '127.0.0.1') {
        return 'http://localhost:5002';
      }
      return '';
    }
    return '';
  }, []);
  const API_ROOT = useMemo(() => (API_BASE.endsWith('/api') ? API_BASE : `${API_BASE}/api`), [API_BASE]);

  const getCookie = (name: string) => {
    if (typeof document === 'undefined') return ''
    const match = document.cookie.match(
      new RegExp('(?:^|; )' + name.replace(/([$?*|{}\\]\\^])/g, '\\$1') + '=([^;]*)'),
    )
    if (match) return decodeURIComponent(match[1])
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(name) || ''
      }
    } catch { }
    return ''
  }

  const fetchSubscription = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true)
      const token = getCookie('token') || getCookie('accessToken') || localStorage.getItem('token')
      if (!token) return

      const res = await fetch(`${API_ROOT}/business/${businessId}/subscription`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Business-Id': businessId,
        },
      })

      if (!res.ok) {
        throw new Error('Failed to load subscription details')
      }

      const payload = await res.json()
      if (payload?.success && payload.data) {
        setData(payload.data)
        if (showToast) {
          toast.success('Subscription details refreshed')
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Error loading subscription details')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchSubscription(false)
  }, [businessId])

  // ── FREE TRIAL MODAL STATE ──────────────────────────────────────────────────
  const [isFreeTrialModalOpen, setIsFreeTrialModalOpen] = useState(false)
  const [freeTrialSubmitting, setFreeTrialSubmitting] = useState(false)

  // ── RAZORPAY PAYMENT MODAL STATE (Growth Plan / Custom Tier) ───────────────────
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [selectedPaymentTier, setSelectedPaymentTier] = useState<any | null>(null)
  const [razorpayConfig, setRazorpayConfig] = useState<{
    isConfigured: boolean
    keyId: string
    currency: string
    growthAmount: number
    currencySymbol: string
  } | null>(null)
  const [payForm, setPayForm] = useState({
    name: '',
    email: '',
    country: 'India',
  })
  const [payPhone, setPayPhone] = useState('')
  const [paymentProcessing, setPaymentProcessing] = useState(false)
  const [paymentVerifying, setPaymentVerifying] = useState(false)

  const payPhoneRule: CountryPhoneRule = useMemo(() => {
    return getCountryPhoneRule(payForm.country)
  }, [payForm.country])

  const handlePayCountryChange = (newCountry: string) => {
    const newRule = getCountryPhoneRule(newCountry)
    setPayForm((prev) => ({ ...prev, country: newCountry }))
    setPayPhone((prev) => cleanNationalDigits(prev, newRule.dialCode, newRule.maxLength))
  }

  const handlePayPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const sanitized = cleanNationalDigits(e.target.value, payPhoneRule.dialCode, payPhoneRule.maxLength)
    setPayPhone(sanitized)
  }

  const handleOpenFreeTrialModal = () => {
    setIsFreeTrialModalOpen(true)
  }

  const handleConfirmFreeTrial = async () => {
    setFreeTrialSubmitting(true)
    try {
      const token =
        getCookie('token') ||
        getCookie('accessToken') ||
        (typeof window !== 'undefined' ? localStorage.getItem('token') : '')
      const res = await fetch(`${API_ROOT}/subscription-payment/activate-free`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Business-Id': businessId,
        },
        body: JSON.stringify({ businessId }),
      })

      const result = await res.json()
      if (!res.ok || !result.success) {
        throw new Error(result.message || 'Failed to activate free trial.')
      }

      toast.success('Free Trial (90-Day) activated successfully!')
      setIsFreeTrialModalOpen(false)
      fetchSubscription(true)
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong.')
    } finally {
      setFreeTrialSubmitting(false)
    }
  }

  const handleActivateGrowthTrial = async (targetPlanKey = 'growth') => {
    try {
      setPaymentProcessing(true)
      const token =
        getCookie('token') ||
        getCookie('accessToken') ||
        (typeof window !== 'undefined' ? localStorage.getItem('token') : '')

      const res = await fetch(`${API_ROOT}/subscription-payment/activate-growth-trial`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Business-Id': businessId,
        },
        body: JSON.stringify({ businessId, planKey: targetPlanKey }),
      })

      const result = await res.json()
      if (!res.ok || !result.success) {
        throw new Error(result.message || 'Failed to activate trial.')
      }

      toast.success(result.message || 'Free Trial activated! You now have full operational access.')
      fetchSubscription(true)
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong activating trial.')
    } finally {
      setPaymentProcessing(false)
    }
  }

  const handleOpenPaymentModal = async (targetTier?: any) => {
    if (targetTier) {
      setSelectedPaymentTier(targetTier)
    } else {
      setSelectedPaymentTier({
        name: 'Growth Plan',
        planKey: 'growth',
        priceUsd: 7,
        durationDays: 30,
        maxUsers: 5,
        usersLimit: 'Allows up to 5 users (1 Admin + 4 team members)',
      })
    }
    const biz = (data?.business as any) || (business as any) || {}
    const settings = biz.settings || (business as any)?.settings || {}
    const owner = biz.owner || (business as any)?.owner || {}

    // Priority for Email: Settings email -> billingEmail -> owner email -> biz email
    let initialEmail =
      settings?.email?.trim() ||
      biz?.billingEmail?.trim() ||
      owner?.email?.trim() ||
      biz?.email?.trim() ||
      ''

    // Priority for Name: Settings companyName -> legalName -> owner name -> biz name
    let initialName =
      settings?.companyName?.trim() ||
      biz?.legalName?.trim() ||
      owner?.name?.trim() ||
      biz?.name?.trim() ||
      ''

    const initialCountry =
      biz?.country ||
      settings?.country ||
      (business as any)?.country ||
      'India'
    const rule = getCountryPhoneRule(initialCountry)

    const initialRawPhone =
      settings?.phone?.trim() ||
      biz?.billingPhone?.trim() ||
      biz?.phone?.trim() ||
      (business as any)?.phone?.trim() ||
      ''
    const initialDigits = cleanNationalDigits(initialRawPhone, rule.dialCode, rule.maxLength)

    setPayForm({
      name: initialName,
      email: initialEmail,
      country: rule.country,
    })
    setPayPhone(initialDigits)
    setIsPaymentModalOpen(true)

    // Also fetch settings directly from /api/settings if email was not already present
    try {
      const token =
        getCookie('token') ||
        getCookie('accessToken') ||
        (typeof window !== 'undefined' ? localStorage.getItem('token') : '')
      const setRes = await fetch(`${API_ROOT}/settings`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Business-Id': businessId,
        },
      })
      const setResult = await setRes.json()
      if (setResult?.success && setResult?.data) {
        const sData = setResult.data
        if (sData.email) {
          setPayForm((prev) => ({
            ...prev,
            email: sData.email.trim(),
            name: prev.name || sData.companyName || prev.name,
          }))
        }
        if (sData.phone) {
          setPayPhone((prevPhone) => prevPhone || cleanNationalDigits(sData.phone, rule.dialCode, rule.maxLength))
        }
      }
    } catch {
      // ignore
    }

    try {
      const res = await fetch(`${API_ROOT}/subscription-payment/config`)
      const cfg = await res.json()
      if (cfg?.success && cfg.data) {
        setRazorpayConfig(cfg.data)
      }
    } catch {
      // ignore
    }
  }

  const handleProceedToRazorpay = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!payForm.name.trim() || !payForm.email.trim() || !payPhone.trim() || !payForm.country.trim()) {
      toast.error('Please fill in all required billing fields.')
      return
    }

    if (payPhone.length < payPhoneRule.minLength) {
      toast.error(
        `Please enter a valid ${payPhoneRule.maxLength}-digit phone number for ${payPhoneRule.country}.`
      )
      return
    }

    setPaymentProcessing(true)

    try {
      // 1. Ensure Razorpay SDK script is loaded
      const isScriptLoaded = await loadRazorpayScript()
      if (!isScriptLoaded || !(window as any).Razorpay) {
        throw new Error('Failed to load Razorpay payment SDK. Please check your internet connection.')
      }

      const token =
        getCookie('token') ||
        getCookie('accessToken') ||
        (typeof window !== 'undefined' ? localStorage.getItem('token') : '')

      const planKeyToUse = selectedPaymentTier?.planKey || 'growth'
      const planNameToUse = selectedPaymentTier?.name || 'Growth Plan'

      // 2. Create Razorpay order on backend
      const orderRes = await fetch(`${API_ROOT}/subscription-payment/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Business-Id': businessId,
        },
        body: JSON.stringify({
          businessId,
          planKey: planKeyToUse,
          billingDetails: {
            name: payForm.name.trim(),
            email: payForm.email.trim(),
            phone: `${payPhoneRule.dialCode} ${payPhone.trim()}`,
            country: payForm.country.trim(),
          },
        }),
      })

      const orderResult = await orderRes.json()
      if (!orderRes.ok || !orderResult.success) {
        throw new Error(orderResult.message || 'Failed to initiate Razorpay order.')
      }

      const orderData = orderResult.data

      // 3. Open Razorpay Checkout popup
      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Que ERP',
        description: `${orderData.planName || planNameToUse} (${orderData.durationText || 'Subscription'}) - ${orderData.businessName || business?.name || ''}`,
        order_id: orderData.orderId,
        prefill: {
          name: payForm.name.trim(),
          email: payForm.email.trim(),
          contact: `${payPhoneRule.dialCode}${payPhone.trim()}`,
        },
        theme: {
          color: '#2563eb',
        },
        modal: {
          ondismiss: () => {
            toast.info('Payment window was closed.')
            setPaymentProcessing(false)
          },
        },
        handler: async function (response: any) {
          try {
            setPaymentVerifying(true)
            const verifyRes = await fetch(`${API_ROOT}/subscription-payment/verify-payment`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
                'X-Business-Id': businessId,
              },
              body: JSON.stringify({
                businessId,
                planKey: planKeyToUse,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            })

            const verifyResult = await verifyRes.json()
            if (!verifyRes.ok || !verifyResult.success) {
              throw new Error(verifyResult.message || 'Payment signature verification failed.')
            }

            toast.success(verifyResult.message || `Payment confirmed! Your ${planNameToUse} is now active.`)
            setIsPaymentModalOpen(false)
            fetchSubscription(true)
          } catch (err: any) {
            toast.error(err.message || 'Failed to verify payment with server.')
          } finally {
            setPaymentVerifying(false)
            setPaymentProcessing(false)
          }
        },
      }

      const rzp = new (window as any).Razorpay(options)
      rzp.on('payment.failed', function (resp: any) {
        toast.error(`Payment failed: ${resp.error?.description || 'Transaction unsuccessful'}`)
        setPaymentProcessing(false)
      })
      rzp.open()
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong launching payment.')
      setPaymentProcessing(false)
    }
  }

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—'
    try {
      return new Date(dateStr).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    } catch {
      return dateStr
    }
  }

  const status = data?.subscription?.status || 'INACTIVE'
  const isExpired = data?.subscription?.isExpired || false
  const remainingDays = data?.subscription?.remainingDays ?? null
  const rawPlanName = data?.subscription?.planName || ''
  const isPlanActive = status === 'ACTIVE' && !isExpired && Boolean(rawPlanName)
  const planName = rawPlanName || (status === 'ACTIVE' ? 'Active Plan' : 'No Active Plan')
  const maxUsers = data?.quota?.maxUsers ?? 5
  const usersCount = data?.quota?.usersCount ?? 1
  const isLimitReached = data?.quota?.isLimitReached ?? (usersCount >= maxUsers)
  const seatPercentage = maxUsers === Infinity ? 20 : Math.min(100, Math.round((usersCount / maxUsers) * 100))

  const isFreePlanActive =
    isPlanActive &&
    (rawPlanName.toLowerCase().includes('90-day') || rawPlanName.toLowerCase().includes('free trial'))
  const isGrowthPlanActive =
    isPlanActive &&
    (rawPlanName.toLowerCase().includes('growth') ||
      rawPlanName.toLowerCase().includes('7') ||
      rawPlanName.toLowerCase().includes('standard'))
  const isEnterpriseActive =
    isPlanActive &&
    (rawPlanName.toLowerCase().includes('enterprise') || rawPlanName.toLowerCase().includes('custom'))

  const rawAvailablePlans: any[] = (data as any)?.availablePlans || []
  const isAllocatedOnly: boolean = Boolean((data as any)?.isAllocatedOnly)
  const activePlanKey = (data as any)?.subscription?.planKey || ''

  const plans = useMemo(() => {
    if (Array.isArray(rawAvailablePlans) && rawAvailablePlans.length > 0) {
      return rawAvailablePlans.map((tier, idx) => {
        const isCurrent =
          isPlanActive &&
          (activePlanKey === tier.planKey ||
            (rawPlanName && rawPlanName.toLowerCase().includes(tier.name.toLowerCase())))
        const priceNum = Number(tier.priceUsd) || 0
        const isCustomPrice = tier.interval === 'custom' && priceNum === 0
        const priceText = isCustomPrice ? 'Custom' : priceNum === 0 ? '$0' : `$${priceNum}`
        const periodText =
          tier.interval === 'custom'
            ? 'Tailored for your scale'
            : tier.interval === 'one_time'
              ? `for ${tier.durationDays} days`
              : `/ ${tier.interval || 'month'} per business`

        const usersLimitText =
          tier.maxUsers >= 999999
            ? 'Unlimited users & entities'
            : `Up to ${tier.maxUsers} Users`

        const isMiddleTier = tier.planKey !== 'free_trial' && tier.planKey !== 'enterprise'
        const shouldHighlight =
          tier.planKey === 'growth' ||
          (isAllocatedOnly && isMiddleTier) ||
          tier.sortOrder === 2 ||
          (rawAvailablePlans.length === 3 && idx === 1)

        return {
          id: tier.id,
          name: tier.name,
          planKey: tier.planKey,
          tagline: tier.tagline || (tier.planKey === 'growth' ? 'Complete ERP Power' : tier.planKey === 'free_trial' ? '90-Day Exploration' : ''),
          price: priceText,
          period: periodText,
          priceUsd: priceNum,
          usersLimit: usersLimitText,
          maxUsers: tier.maxUsers,
          durationDays: tier.durationDays,
          trialDays: tier.trialDays || 0,
          current: isCurrent,
          highlight: shouldHighlight,
          interval: tier.interval,
          features: Array.isArray(tier.features) && tier.features.length > 0
            ? tier.features
            : ['Full System Access', 'Standard ERP modules'],
          raw: tier,
        }
      })
    }

    return [
      {
        id: 'free_trial',
        name: 'Free Trial',
        planKey: 'free_trial',
        tagline: '90-Day Exploration',
        price: '$0',
        period: 'for 90 days',
        priceUsd: 0,
        usersLimit: 'Up to 3 Users',
        maxUsers: 3,
        durationDays: 90,
        trialDays: 90,
        current: isFreePlanActive,
        highlight: false,
        interval: 'one_time',
        features: [
          '90 Days Full System Access',
          'Up to 3 Users included',
          'Standard ERP modules',
          'Basic reporting',
        ],
      },
      {
        id: 'growth',
        name: 'Growth Plan',
        planKey: 'growth',
        tagline: 'Complete ERP Power',
        price: '$7',
        period: '/ month per business',
        priceUsd: 7,
        usersLimit: '1 - 5 Users (Admin + 4 team members)',
        maxUsers: 5,
        durationDays: 30,
        trialDays: 7,
        current: isGrowthPlanActive,
        highlight: true,
        interval: 'month',
        features: [
          '1 - 5 Users included (Admin + 4 team members)',
          '7 Days Free Trial included',
          'All ERP modules & advanced workflows',
          'Automated invoicing & vendor billing',
          'Multi-warehouse inventory & tracking',
          'Double-entry ledger & financial reports',
        ],
      },
      {
        id: 'enterprise',
        name: 'Enterprise',
        planKey: 'enterprise',
        tagline: 'Custom Corporate Scale',
        price: 'Custom',
        period: 'Tailored for your scale',
        priceUsd: 0,
        usersLimit: 'Unlimited users & entities',
        maxUsers: 999999,
        durationDays: 365,
        trialDays: 0,
        current: isEnterpriseActive,
        highlight: false,
        interval: 'custom',
        features: [
          'Unlimited users & businesses',
          'Custom API & Webhooks',
          'Dedicated account manager & 24/7 support',
          'Custom enterprise workflows',
        ],
      },
    ]
  }, [rawAvailablePlans, isPlanActive, activePlanKey, rawPlanName, isFreePlanActive, isGrowthPlanActive, isEnterpriseActive])

  if (loading) {
    return (
      <div className="flex flex-col gap-6 p-4 md:p-8 max-w-6xl mx-auto w-full">
        <div className="flex items-center justify-between">
          <Skeleton className="h-9 w-48" />
          <Skeleton className="h-9 w-32" />
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-svh flex-col gap-8 bg-background px-4 pb-12 pt-2 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400 flex items-center justify-center shadow-xs">
              <CreditCard className="size-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Subscription & License Management
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                Manage your business license, active subscription tier, and user seat quota.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchSubscription(true)}
            disabled={refreshing}
            className="rounded-xl text-xs gap-1.5"
          >
            <RefreshCw className={cn("size-3.5", refreshing && "animate-spin")} />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => navigate(`/dashboard/${businessId}/users`)}
            className="rounded-xl text-xs bg-blue-600 hover:bg-blue-700 text-white gap-1.5"
          >
            <Users className="size-3.5" />
            Manage Users
          </Button>
        </div>
      </div>

      {/* Status Alert if Expired or Limit Reached */}
      {isExpired && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="size-5 text-rose-600 shrink-0" />
            <div className="text-sm">
              <span className="font-bold">Subscription Expired:</span> Your business license expired on{' '}
              {formatDate(data?.subscription?.expiresAt)}. Please renew to maintain full operational access.
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => (window.location.href = '/#pricing')}
            className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs shrink-0 font-bold"
          >
            Renew License
          </Button>
        </div>
      )}

      {isLimitReached && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Users className="size-5 text-amber-600 shrink-0" />
            <div className="text-sm">
              <span className="font-bold">User Limit Reached (5/5 Seats):</span> Your current plan allows up to{' '}
              {maxUsers} users (1 Admin + 4 team members). All {usersCount} seats are currently assigned.
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => (window.location.href = '/#pricing')}
            className="bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs shrink-0 font-bold"
          >
            Upgrade Plan
          </Button>
        </div>
      )}

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Active Plan */}
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Current Plan
            </CardDescription>
            <Sparkles className="size-4 text-indigo-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black text-foreground">{planName}</span>
              <Badge
                variant="outline"
                className={cn(
                  "font-bold text-[11px]",
                  status === 'ACTIVE'
                    ? "bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "bg-rose-100 text-rose-700 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300"
                )}
              >
                {status}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {data?.subscription?.notes || 'QueErp Business License'}
            </p>
          </CardContent>
        </Card>

        {/* Card 2: User Quota */}
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Team Seats Quota
            </CardDescription>
            <Users className="size-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between mb-2">
              <span className="text-2xl font-black text-foreground">
                {usersCount} / {maxUsers === Infinity ? '∞' : maxUsers}{' '}
                <span className="text-xs font-medium text-muted-foreground">Seats</span>
              </span>
              <span className="text-xs font-bold text-muted-foreground">
                {maxUsers === Infinity ? 'Unlimited' : `${seatPercentage}% utilized`}
              </span>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  isLimitReached ? "bg-amber-500" : "bg-blue-600"
                )}
                style={{ width: `${maxUsers === Infinity ? 15 : seatPercentage}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              1 Admin ({data?.business?.name || 'Owner'}) + {Math.max(0, usersCount - 1)} members added
            </p>
          </CardContent>
        </Card>

        {/* Card 3: License Validity */}
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              License Validity
            </CardDescription>
            <Calendar className="size-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-foreground">
                {remainingDays !== null ? `${remainingDays} Days` : 'Active'}
              </span>
              <span className="text-xs font-medium text-muted-foreground">remaining</span>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Expires on: <strong>{formatDate(data?.subscription?.expiresAt)}</strong>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Plan Details & Features Matrix */}
      <Card className="rounded-2xl border-border bg-card shadow-xs">
        <CardHeader className="border-b border-border/60 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                Available Subscription Tiers
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Review your plan benefits or explore scaling your business with multi-user enterprise capabilities.
              </CardDescription>
            </div>
            {isAllocatedOnly && (
              <Badge className="bg-indigo-600 text-white font-bold text-[10px] uppercase tracking-wider self-start sm:self-auto">
                Custom Allocation Active
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="pt-6">
          {isAllocatedOnly && (
            <div className="p-3.5 px-4 mb-6 rounded-xl bg-indigo-50/70 border border-indigo-200 dark:bg-indigo-950/40 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <Sparkles className="size-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>
                  <strong>Custom Plan Allocation:</strong> The platform administrator has allocated specific subscription plan(s) to your business. Only your approved packages are available below.
                </span>
              </div>
            </div>
          )}

          <div className={cn("grid grid-cols-1 gap-6", plans.length === 4 ? "md:grid-cols-2 lg:grid-cols-4" : plans.length >= 5 ? "md:grid-cols-2 lg:grid-cols-3" : "md:grid-cols-3")}>
            {plans.map((p, idx) => (
              <div
                key={idx}
                className={cn(
                  "p-6 rounded-2xl border transition-all flex flex-col justify-between relative",
                  p.current
                    ? "border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/10 dark:bg-emerald-950/10"
                    : p.highlight
                      ? "border-blue-400/80 bg-blue-50/10 dark:bg-blue-950/10"
                      : "border-border bg-card"
                )}
              >
                {p.current && (
                  <Badge className="absolute -top-3 left-6 bg-emerald-600 text-white font-bold text-[10px] uppercase tracking-wider">
                    Current Active Plan
                  </Badge>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="text-xl font-bold text-foreground">{p.name}</h3>
                    {p.highlight && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                        {p.planKey === 'growth' ? 'Most Popular' : isAllocatedOnly ? 'Allocated Plan' : 'Recommended'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mb-4">{p.tagline}</p>

                  <div className="flex items-baseline gap-1 mb-2">
                    <span className="text-3xl font-black text-foreground">{p.price}</span>
                    <span className="text-xs font-semibold text-muted-foreground">{p.period}</span>
                  </div>

                  <div className="py-2.5 px-3 rounded-xl bg-muted/60 text-xs font-bold text-foreground mb-5 flex items-center gap-2">
                    <Users className="size-3.5 text-blue-600" />
                    <span>{p.usersLimit}</span>
                  </div>

                  <div className="space-y-2.5 border-t border-border/60 pt-4">
                    {p.features.map((feat: string, fIdx: number) => (
                      <div key={fIdx} className="flex items-start gap-2 text-xs">
                        <CheckCircle2 className="size-3.5 text-emerald-600 mt-0.5 shrink-0" />
                        <span className="text-muted-foreground leading-snug">{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-6 mt-4 border-t border-border/60">
                  {p.current ? (
                    p.priceUsd > 0 ? (
                      <div className="flex flex-col gap-2">
                        <Button
                          disabled
                          className="w-full rounded-xl bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 font-bold cursor-default"
                        >
                          Active on this Business
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenPaymentModal(p)}
                          className="w-full rounded-xl text-xs font-semibold text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 gap-1.5 cursor-pointer"
                        >
                          <CreditCard className="size-3.5" />
                          Renew / Extend ({p.price})
                        </Button>
                      </div>
                    ) : (
                      <Button
                        disabled
                        className="w-full rounded-xl bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 font-bold cursor-default"
                      >
                        Active on this Business
                      </Button>
                    )
                  ) : p.priceUsd > 0 ? (
                    <div className="flex flex-col gap-2">
                      <Button
                        onClick={() => handleOpenPaymentModal(p)}
                        className="w-full rounded-xl font-bold bg-blue-600 hover:bg-blue-700 text-white gap-2 cursor-pointer shadow-sm"
                      >
                        <span>Choose {p.name} ({p.price}/mo)</span>
                        <ArrowRight className="size-4" />
                      </Button>
                      {p.trialDays > 0 && (
                        <Button
                          variant="outline"
                          onClick={() => handleActivateGrowthTrial(p.planKey)}
                          disabled={paymentProcessing}
                          className="w-full rounded-xl text-xs font-bold border-blue-300 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                        >
                          Start {p.trialDays}-Day Free Trial
                        </Button>
                      )}
                    </div>
                  ) : p.planKey === 'free_trial' ? (
                    data?.subscription?.freeTrialUsed ? (
                      <Button
                        disabled
                        className="w-full rounded-xl bg-muted text-muted-foreground font-semibold cursor-not-allowed"
                      >
                        90-Day Free Trial Used
                      </Button>
                    ) : (
                      <Button
                        onClick={handleOpenFreeTrialModal}
                        className="w-full rounded-xl font-bold bg-blue-600 hover:bg-blue-700 text-white gap-2 cursor-pointer shadow-sm"
                      >
                        <span>Start 90-Day Free Trial</span>
                        <ArrowRight className="size-4" />
                      </Button>
                    )
                  ) : (
                    <Button
                      onClick={handleOpenContactSales}
                      className="w-full rounded-xl font-bold bg-blue-600 hover:bg-blue-700 text-white gap-2 cursor-pointer shadow-sm"
                    >
                      <span>Contact Sales</span>
                      <ArrowRight className="size-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ── MODAL: CONTACT SALES (Enterprise Tier) ──────────────────────────────── */}
      <Dialog open={isContactSalesOpen} onOpenChange={setIsContactSalesOpen}>
        <DialogContent className="sm:max-w-lg rounded-2xl border-border bg-card p-0 overflow-hidden shadow-2xl">
          <div className="bg-gradient-to-r from-slate-900 to-blue-950 p-6 text-white">
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-500/30 text-blue-200 border border-blue-400/30">
                Enterprise Consultation
              </span>
            </div>
            <DialogTitle className="text-2xl font-black text-white">Contact Sales Team</DialogTitle>
            <DialogDescription className="text-slate-300 text-sm mt-1">
              Speak with our enterprise solutions architect to build a custom ERP plan for your organization.
            </DialogDescription>
          </div>

          {salesSuccess ? (
            <div className="p-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-inner">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>
              <h4 className="text-xl font-bold text-foreground">Inquiry Received!</h4>
              <p className="text-sm text-muted-foreground leading-relaxed max-w-sm mx-auto">
                Thank you, <strong>{salesForm.name}</strong>. Your enterprise consultation request has been delivered to our management team at <strong>queerp@queinfotech.com</strong>.
              </p>
              <p className="text-xs text-muted-foreground/80">
                A confirmation copy has been sent to <strong>{salesForm.email}</strong>. Our enterprise solutions team will contact you shortly.
              </p>
              <Button
                onClick={() => setIsContactSalesOpen(false)}
                className="w-full mt-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer"
              >
                Close
              </Button>
            </div>
          ) : (
            <form onSubmit={handleContactSalesSubmit} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="sales-name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Full Name <span className="text-rose-500">*</span>
                </Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="sales-name"
                    required
                    placeholder="e.g. John Vance"
                    value={salesForm.name}
                    onChange={(e) => setSalesForm({ ...salesForm, name: e.target.value })}
                    className="pl-9 h-10 rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sales-company" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Company Name <span className="text-rose-500">*</span>
                </Label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="sales-company"
                    required
                    placeholder="e.g. Vance Trading LLC"
                    value={salesForm.companyName}
                    onChange={(e) => setSalesForm({ ...salesForm, companyName: e.target.value })}
                    className="pl-9 h-10 rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sales-email" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Email Address <span className="text-rose-500">*</span>
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="sales-email"
                    type="email"
                    required
                    placeholder="alex@company.com"
                    value={salesForm.email}
                    onChange={(e) => setSalesForm({ ...salesForm, email: e.target.value })}
                    className="pl-9 h-10 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sales-country" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Country <span className="text-rose-500">*</span>
                  </Label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <select
                      id="sales-country"
                      required
                      value={salesForm.country}
                      onChange={(e) => handleCountryChange(e.target.value)}
                      className="w-full pl-9 pr-8 h-10 rounded-xl border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer appearance-none transition-all"
                    >
                      <option value="" disabled>
                        Select Country
                      </option>
                      <optgroup label="Popular Countries">
                        <option value="Saudi Arabia">Saudi Arabia (+966)</option>
                        <option value="United Arab Emirates">United Arab Emirates (+971)</option>
                        <option value="India">India (+91)</option>
                        <option value="Qatar">Qatar (+974)</option>
                        <option value="Kuwait">Kuwait (+965)</option>
                        <option value="Bahrain">Bahrain (+973)</option>
                        <option value="Oman">Oman (+968)</option>
                        <option value="United States">United States (+1)</option>
                        <option value="United Kingdom">United Kingdom (+44)</option>
                        <option value="Canada">Canada (+1)</option>
                        <option value="Australia">Australia (+61)</option>
                        <option value="Singapore">Singapore (+65)</option>
                      </optgroup>
                      <optgroup label="All Countries (A-Z)">
                        {COUNTRIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="sales-phone" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Phone Number <span className="text-rose-500">*</span>
                    </Label>
                    <span className="text-[11px] font-mono font-medium">
                      {salesPhone.length === currentPhoneRule.maxLength ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                          <Check className="w-3 h-3" /> {salesPhone.length}/{currentPhoneRule.maxLength}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          {salesPhone.length}/{currentPhoneRule.maxLength} digits
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="flex rounded-xl border border-input overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 bg-background transition-all">
                    {/* Country Dial Code Prefix Badge */}
                    <div className="flex items-center gap-1.5 px-3 bg-muted/60 border-r border-input text-foreground font-semibold text-xs select-none shrink-0">
                      <span className="text-base leading-none" role="img" aria-label={currentPhoneRule.country}>
                        {currentPhoneRule.flag}
                      </span>
                      <span className="font-mono text-sm tracking-tight text-foreground">
                        {currentPhoneRule.dialCode}
                      </span>
                    </div>

                    {/* Numeric Input */}
                    <input
                      id="sales-phone"
                      type="tel"
                      inputMode="numeric"
                      required
                      placeholder={`e.g. ${currentPhoneRule.placeholder}`}
                      value={salesPhone}
                      maxLength={currentPhoneRule.maxLength}
                      onChange={handleSalesPhoneChange}
                      className="w-full h-10 px-3 bg-transparent text-foreground placeholder:text-muted-foreground/60 text-sm font-mono tracking-wider focus:outline-none"
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Limit: {currentPhoneRule.maxLength} digits for {currentPhoneRule.country} ({currentPhoneRule.dialCode})
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sales-message" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Specific Requirements (Optional)
                </Label>
                <textarea
                  id="sales-message"
                  rows={2}
                  placeholder="Tell us about your team size, custom workflows, or enterprise needs..."
                  value={salesForm.message}
                  onChange={(e) => setSalesForm({ ...salesForm, message: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={salesSubmitting}
                  className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold gap-2 shadow-md cursor-pointer"
                >
                  {salesSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sending to Sales Team...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Submit Sales Inquiry
                    </>
                  )}
                </Button>
                <p className="text-[11px] text-center text-muted-foreground mt-2">
                  Inquiry is delivered directly to <strong>queerp@queinfotech.com</strong>
                </p>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ── MODAL: ACTIVATE FREE TRIAL (No payment required) ────────────── */}
      <Dialog open={isFreeTrialModalOpen} onOpenChange={setIsFreeTrialModalOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl border-border bg-card p-0 overflow-hidden shadow-2xl">
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 p-6 text-white">
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/20 text-white border border-white/30">
                90-Day Free Trial
              </span>
            </div>
            <DialogTitle className="text-xl font-black text-white">
              Activate 90-Day Free Trial
            </DialogTitle>
            <DialogDescription className="text-emerald-100 text-xs mt-1">
              Zero setup fees or credit card required. Instant full access for your business.
            </DialogDescription>
          </div>

          <div className="p-6 space-y-4">
            <div className="p-4 rounded-xl bg-muted/60 border border-border text-xs space-y-2.5">
              <div className="flex items-center justify-between font-semibold text-foreground">
                <span>Selected Plan:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">Free Trial</span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Validity Duration:</span>
                <span className="font-bold text-foreground">90 Days Full Access</span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Team Seat Quota:</span>
                <span className="font-bold text-foreground">Up to 3 Users</span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground border-t border-border/60 pt-2">
                <span>Payment Amount:</span>
                <span className="font-black text-emerald-600 text-sm">$0.00 (Free)</span>
              </div>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              Your business will immediately receive full ERP access for 90 days. No credit card or payment gateway is required.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                type="button"
                onClick={() => setIsFreeTrialModalOpen(false)}
                disabled={freeTrialSubmitting}
                className="rounded-xl text-xs"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleConfirmFreeTrial}
                disabled={freeTrialSubmitting}
                className="rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-2 cursor-pointer shadow-sm"
              >
                {freeTrialSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Activating Free Trial...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirm & Activate Free Trial
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: RAZORPAY PAYMENT (Growth Plan / Custom Tier) ────────────────── */}
      <Dialog open={isPaymentModalOpen} onOpenChange={setIsPaymentModalOpen}>
        <DialogContent className="sm:max-w-lg rounded-2xl border-border bg-card p-0 overflow-hidden shadow-2xl">
          <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 p-6 text-white">
            <div className="flex items-center justify-between mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/20 text-white border border-white/30">
                {selectedPaymentTier?.durationDays ? `${selectedPaymentTier.durationDays} Days Access` : '1 Month Access (30 Days)'}
              </span>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-blue-100 bg-black/20 px-2 py-0.5 rounded-md">
                <Lock className="w-3 h-3" /> Razorpay Secure
              </span>
            </div>
            <DialogTitle className="text-xl font-black text-white">
              Activate {selectedPaymentTier?.name || 'Growth Plan'}
            </DialogTitle>
            <DialogDescription className="text-blue-100 text-xs mt-1">
              Fill up your details and complete payment to activate multi-user ERP power for your business.
            </DialogDescription>
          </div>

          <form onSubmit={handleProceedToRazorpay} className="p-6 space-y-4">
            {razorpayConfig && !razorpayConfig.isConfigured && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-bold">Razorpay Keys Setup:</span> Please set your <code className="bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded font-mono">RAZORPAY_KEY_ID</code> and <code className="bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded font-mono">RAZORPAY_KEY_SECRET</code> in <code className="font-mono font-semibold">backend/.env</code> to accept payments.
                </div>
              </div>
            )}

            {/* Plan Summary Box */}
            <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-foreground">
                  {selectedPaymentTier?.name || 'Growth Plan'} ({selectedPaymentTier?.durationDays || 30}-Day Package)
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {selectedPaymentTier?.usersLimit || 'Allows up to 5 users (1 Admin + 4 team members)'}
                </p>
              </div>
              <div className="text-right">
                <div className="text-xl font-black text-blue-600 dark:text-blue-400">
                  ${selectedPaymentTier?.priceUsd > 0 ? selectedPaymentTier.priceUsd : 7}{' '}
                  <span className="text-xs font-normal text-muted-foreground">
                    /{selectedPaymentTier?.interval || 'mo'}
                  </span>
                </div>
                <div className="text-[10px] text-muted-foreground">
                  ${selectedPaymentTier?.priceUsd > 0 ? selectedPaymentTier.priceUsd : 7}.00 USD
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Full Name <span className="text-rose-500">*</span>
              </Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="pay-name"
                  required
                  placeholder="e.g. John Doe"
                  value={payForm.name}
                  onChange={(e) => setPayForm({ ...payForm, name: e.target.value })}
                  className="pl-9 h-10 rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-email" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Email Address <span className="text-rose-500">*</span>
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="pay-email"
                  type="email"
                  required
                  placeholder="john@example.com"
                  value={payForm.email}
                  onChange={(e) => setPayForm({ ...payForm, email: e.target.value })}
                  className="pl-9 h-10 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pay-country" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Country <span className="text-rose-500">*</span>
                </Label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                  <select
                    id="pay-country"
                    required
                    value={payForm.country}
                    onChange={(e) => handlePayCountryChange(e.target.value)}
                    className="w-full pl-9 pr-8 h-10 rounded-xl border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer appearance-none transition-all"
                  >
                    <optgroup label="Popular Countries">
                      <option value="India">India (+91)</option>
                      <option value="Saudi Arabia">Saudi Arabia (+966)</option>
                      <option value="United Arab Emirates">United Arab Emirates (+971)</option>
                      <option value="Qatar">Qatar (+974)</option>
                      <option value="Kuwait">Kuwait (+965)</option>
                      <option value="Bahrain">Bahrain (+973)</option>
                      <option value="Oman">Oman (+968)</option>
                      <option value="United States">United States (+1)</option>
                      <option value="United Kingdom">United Kingdom (+44)</option>
                      <option value="Canada">Canada (+1)</option>
                      <option value="Australia">Australia (+61)</option>
                      <option value="Singapore">Singapore (+65)</option>
                    </optgroup>
                    <optgroup label="All Countries (A-Z)">
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="pay-phone" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Phone Number <span className="text-rose-500">*</span>
                  </Label>
                  <span className="text-[11px] font-mono font-medium">
                    {payPhone.length === payPhoneRule.maxLength ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                        <Check className="w-3 h-3" /> {payPhone.length}/{payPhoneRule.maxLength}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        {payPhone.length}/{payPhoneRule.maxLength} digits
                      </span>
                    )}
                  </span>
                </div>

                <div className="flex rounded-xl border border-input overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 bg-background transition-all">
                  <div className="flex items-center gap-1 px-2.5 bg-muted/60 border-r border-input text-foreground font-semibold text-xs select-none shrink-0">
                    <span className="text-sm">{payPhoneRule.flag}</span>
                    <span className="font-mono text-xs">{payPhoneRule.dialCode}</span>
                  </div>
                  <input
                    id="pay-phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    placeholder={`e.g. ${payPhoneRule.placeholder}`}
                    value={payPhone}
                    maxLength={payPhoneRule.maxLength}
                    onChange={handlePayPhoneChange}
                    className="w-full h-10 px-3 bg-transparent text-foreground placeholder:text-muted-foreground/60 text-sm font-mono tracking-wider focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                disabled={paymentProcessing || paymentVerifying}
                className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold gap-2 shadow-md cursor-pointer"
              >
                {paymentProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Opening Razorpay Checkout...
                  </>
                ) : paymentVerifying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Confirming Payment with Razorpay...
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4" />
                    Pay ${selectedPaymentTier?.priceUsd > 0 ? selectedPaymentTier.priceUsd : 7}.00 USD with Razorpay
                  </>
                )}
              </Button>
              <p className="text-[11px] text-center text-muted-foreground mt-2 flex items-center justify-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Payments processed securely via Razorpay (UPI, Cards, NetBanking)
              </p>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

