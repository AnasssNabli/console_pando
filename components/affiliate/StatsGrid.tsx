'use client'

import { AffiliateStats } from '@/types/affiliate'
import { Icon } from '@iconify/react'

interface StatsGridProps {
  stats: AffiliateStats
}


export default function StatsGrid({ stats }: StatsGridProps) {
  const statsData = [
    {
      title: 'Total Visitors',
      value: stats.totalVisitors.toLocaleString(),
      change: stats.clicksChange,
      icon: 'solar:users-group-two-rounded-bold-duotone',
      gradient: 'from-primary/20 to-primary/10',
      iconBg: 'bg-primary'
    },
    {
      title: 'Unique Visitors',
      value: stats.uniqueVisitors.toLocaleString(),
      icon: 'solar:user-bold-duotone',
      gradient: 'from-primary/20 to-primary/10',
      iconBg: 'bg-primary'
    },
    {
      title: 'Installs',
      value: stats.totalInstalls.toLocaleString(),
      change: stats.installsChange,
      conversion: stats.installConversionRate,
      icon: 'solar:download-minimalistic-bold-duotone',
      gradient: 'from-primary/20 to-primary/10',
      iconBg: 'bg-primary'
    },
    {
      title: 'Active Plans',
      value: stats.totalActivePlans.toLocaleString(),
      change: stats.activePlansChange,
      conversion: stats.activePlanConversionRate,
      icon: 'solar:star-bold-duotone',
      gradient: 'from-primary/20 to-primary/10',
      iconBg: 'bg-primary'
    },
    {
      title: 'Total Revenue',
      value: `$${stats.totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      change: stats.revenueChange,
      icon: 'solar:dollar-minimalistic-bold-duotone',
      gradient: 'from-primary/20 to-primary/10',
      iconBg: 'bg-primary'
    },
    {
      title: 'Your Commissions',
      value: `$${stats.totalCommission.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      change: stats.commissionChange,
      subtitle: `$${stats.commissionThisMonth.toFixed(2)} this month`,
      icon: 'solar:wallet-money-bold-duotone',
      gradient: 'from-primary/20 to-primary/10',
      iconBg: 'bg-primary',
      highlight: true
    }
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
      {statsData.map((stat, index) => (
        <div
          key={index}
          className={`relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-4 transition-all duration-300 hover:shadow-xl hover:scale-[1.01] ${
            stat.highlight ? 'ring-1 ring-primary/50 shadow-lg shadow-primary/20' : 'shadow-md'
          }`}
          style={{
            backdropFilter: 'blur(16px) saturate(150%)',
            WebkitBackdropFilter: 'blur(16px) saturate(150%)',
          }}
        >
          {/* Gradient overlay */}
          <div className={`absolute inset-0 bg-gradient-to-br ${stat.gradient} opacity-50`} />
          
          <div className="relative z-10 flex items-center gap-4">
            {/* Icon */}
            <div className={`p-3 rounded-xl ${stat.iconBg} shadow-md flex-shrink-0`}>
              <Icon icon={stat.icon} className="text-2xl text-white" />
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                {stat.title}
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {stat.value}
              </p>
              
              {/* Progress bar for conversion */}
              {stat.conversion !== undefined && (
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">Conversion</span>
                  <div className="flex-1 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(stat.conversion, 100)}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap">
                    {stat.conversion.toFixed(2)}%
                  </span>
                </div>
              )}

              {stat.subtitle && !stat.conversion && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 font-medium">
                  {stat.subtitle}
                </p>
              )}
            </div>

            {/* Badge */}
            {stat.change !== undefined && (
              <div
                className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg backdrop-blur-sm flex-shrink-0 ${
                  stat.change > 0
                    ? 'bg-green-500/20 text-green-600 dark:text-green-400'
                    : stat.change < 0
                    ? 'bg-red-500/20 text-red-600 dark:text-red-400'
                    : 'bg-gray-500/20 text-gray-600 dark:text-gray-400'
                }`}
              >
                <Icon
                  icon={
                    stat.change > 0
                      ? 'solar:arrow-up-bold'
                      : stat.change < 0
                      ? 'solar:arrow-down-bold'
                      : 'solar:minus-square-bold'
                  }
                  className="text-sm"
                />
                {Math.abs(stat.change).toFixed(1)}%
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

