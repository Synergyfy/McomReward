import { Check, Minus, Loader2 } from "lucide-react"
import { useGetPurchasablePlans, type McomPlan } from "@/services/mcom-packages"

interface ComparisonTableProps {
  activeTab?: string;
}

export default function ComparisonTable({ activeTab = "standard" }: ComparisonTableProps) {
  const { data: plansData, isLoading, isError } = useGetPurchasablePlans()

  // Define features to compare
  const features = [
    "Monthly Points Allocation",
    "Max Campaigns",
    "Max Rewards per Campaign",
    "Edit Admin Rewards",
    "Edit Admin Campaigns",
    "Create Rewards from Scratch",
    "Create Campaigns from Scratch",
    "Advanced Analytics",
    "Team Members",
    "Support"
  ]

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground animate-pulse">Loading comparison data...</p>
      </div>
    )
  }

  if (isError || !plansData) {
    return (
      <div className="text-center py-20 text-red-500">
        Failed to load pricing table. Please try again later.
      </div>
    )
  }

  const plans = activeTab === 'seasonal'
    ? []
    : plansData
        .filter((p) => p.isActive !== false && p.name.toLowerCase().trim() !== "trial")
        .sort((a, b) => Number(a.quarterlyPrice ?? 0) - Number(b.quarterlyPrice ?? 0))

  if (plans.length === 0) {
    return (
      <div className="text-center py-20 text-muted-foreground">
        No plans available to compare right now.
      </div>
    )
  }

  const getFeatureValue = (plan: McomPlan, feature: string): string | boolean | number => {
    const config = plan.configuration
    const quotas = (config?.quotas ?? {}) as Record<string, number | boolean | undefined>
    const flags = (config?.featureFlags ?? {}) as Record<string, boolean | undefined>

    switch (feature) {
      case "Monthly Points Allocation": {
        const allowance = quotas.monthlyPointsAllowance
        return typeof allowance === 'number' ? `${allowance.toLocaleString()} pts` : "0 pts"
      }
      case "Max Campaigns": {
        const maxCampaigns = quotas.maxActiveCampaigns
        if (typeof maxCampaigns !== 'number') return 0
        return maxCampaigns === -1 ? "Unlimited" : maxCampaigns
      }
      case "Max Rewards per Campaign": {
        const maxRewards = quotas.maxRewardsPerCampaign
        if (typeof maxRewards !== 'number') return 0
        return maxRewards === -1 ? "Unlimited" : maxRewards
      }
      case "Edit Admin Rewards":
      case "Edit Admin Campaigns":
        return !!flags?.canEditAdminTemplates
      case "Create Rewards from Scratch":
      case "Create Campaigns from Scratch":
        return !!flags?.canCreateCampaignFromScratch
      case "Advanced Analytics":
        return !!flags?.hasAccessToAdvancedAnalytics
      case "Team Members": {
        const maxMembers = quotas.maxTeamMembers
        if (typeof maxMembers !== 'number') return 0
        return maxMembers === -1 ? "Unlimited" : maxMembers
      }
      case "Support": {
        const supportFeature = (plan.features ?? []).find((f) => f.toLowerCase().includes('support'))
        return supportFeature || "Email"
      }
      default:
        return false
    }
  }

  return (
    <div className="w-full fade-in">
      <h2 className="text-3xl font-bold mb-12 text-center text-balance">Compare All Features</h2>

      <div className="overflow-x-auto rounded-3xl border-2 border-border shadow-md">
        <table className="w-full">
          <thead>
            <tr className="bg-primary text-primary-foreground">
              <th className="px-6 py-4 text-left font-semibold">Feature</th>
              {plans.map((plan) => (
                <th key={plan.id} className="px-6 py-4 text-center font-semibold">
                  {plan.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {features.map((feature, idx) => (
              <tr
                key={feature}
                className={`transition-colors ${idx % 2 === 0 ? "bg-background" : "bg-muted/30"} hover:bg-muted/50`}
              >
                <td className="px-6 py-4 font-medium text-foreground">{feature}</td>
                {plans.map((plan) => (
                  <td key={plan.id} className="px-6 py-4 text-center">
                    {(() => {
                      const value = getFeatureValue(plan, feature)
                      if (typeof value === 'string' || typeof value === 'number') {
                        return <span className="text-sm font-medium text-foreground">{value}</span>
                      }
                      return value ? (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary/10">
                          <Check className="w-4 h-4 text-primary" strokeWidth={3} />
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-muted">
                          <Minus className="w-4 h-4 text-muted-foreground" strokeWidth={2} />
                        </span>
                      )
                    })()}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
