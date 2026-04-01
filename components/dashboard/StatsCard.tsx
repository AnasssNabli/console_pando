import { ReactNode } from 'react'
import { TrendingUp, TrendingDown } from 'lucide-react'

interface StatsCardProps {
  title: string
  value: string
  icon: ReactNode
  trend?: string
  trendUp?: boolean
}

export default function StatsCard({ title, value, icon, trend, trendUp }: StatsCardProps) {
  return (
    <div className="glass-card rounded-2xl p-6 transition-smooth group">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">{title}</p>
          <h3 className="text-3xl font-bold mt-2 text-gray-900 dark:text-white">{value}</h3>
          {trend && (
            <div className="flex items-center gap-1 mt-2">
              {trendUp ? (
                <TrendingUp className="w-4 h-4 text-green-500" />
              ) : (
                <TrendingDown className="w-4 h-4 text-red-500" />
              )}
              <span className={`text-sm font-medium ${trendUp ? 'text-green-500' : 'text-red-500'}`}>
                {trend}
              </span>
            </div>
          )}
        </div>
        <div className="p-3 bg-primary/20 backdrop-blur-sm rounded-xl text-primary group-hover:scale-110 transition-smooth">
          {icon}
        </div>
      </div>
    </div>
  )
}

