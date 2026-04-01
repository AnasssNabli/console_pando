'use client'

import { ActivityItem } from '@/types/affiliate'
import { Icon } from '@iconify/react'
import useSWR from 'swr'
import { useAffiliateStore } from '@/store/affiliateStore'

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  }).then((res) => res.json())

export default function ActivityFeed() {
  const { token, isAdmin, isLoading: authLoading } = useAffiliateStore()

  const { data, error, isLoading } = useSWR(
    token && !isAdmin && !authLoading ? ['/api/affiliate/activity?limit=20', token] : null,
    ([url, token]) => fetcher(url, token),
    {
      refreshInterval: 15000 // Refresh every 15 seconds
    }
  )

  if (isLoading) {
    return (
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Live Activity Feed
        </h3>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse flex gap-3">
              <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700" />
              <div className="flex-1">
                <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-2" />
                <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (error || !data?.success) {
    return (
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Live Activity Feed
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Failed to load activity feed
        </p>
      </div>
    )
  }

  const activities: ActivityItem[] = data.activity || []

  return (
    <div>
      <div className="flex items-center justify-between mb-4 sticky top-0 bg-white/95 dark:bg-gray-900/95 backdrop-blur-xl pb-3 border-b border-gray-200/50 dark:border-white/10">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
          Live Activity
        </h3>
        <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
          <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse-dot" />
          Live
        </div>
      </div>

      {activities.length === 0 ? (
        <div className="text-center py-8">
          <Icon
            icon="solar:chart-bold-duotone"
            className="text-5xl text-gray-300 dark:text-gray-600 mx-auto mb-3"
          />
          <p className="text-sm text-gray-500 dark:text-gray-400">
            No activity yet
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {activities.map((activity) => (
            <div
              key={activity.id}
              className="flex gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-smooth animate-slide-in"
            >
              <div
                className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                  activity.type === 'install'
                    ? 'bg-green-500/10 text-green-500'
                    : activity.type === 'click'
                    ? 'bg-blue-500/10 text-blue-500'
                    : 'bg-primary/10 text-primary'
                }`}
              >
                <Icon
                  icon={
                    activity.type === 'install'
                      ? 'solar:download-minimalistic-bold'
                      : activity.type === 'click'
                      ? 'solar:cursor-bold'
                      : 'solar:star-bold'
                  }
                  className="text-lg"
                />
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-gray-900 dark:text-white leading-snug">
                  {activity.title}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-1">
                  {activity.description || activity.timeAgo}
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                  {activity.timeAgo}
                </p>

                {activity.type === 'active_plan' && activity.commission && (
                  <div className="mt-1.5 text-xs">
                    <span className="text-primary font-semibold">
                      +${activity.commission.toFixed(2)}
                    </span>
                  </div>
                )}

                {activity.type === 'click' && activity.location && (
                  <div className="mt-1 flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                    <Icon icon="solar:map-point-bold-duotone" className="text-xs" />
                    <span className="truncate">{activity.location}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

