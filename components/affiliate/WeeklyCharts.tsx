'use client'

import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'
import useSWR from 'swr'
import { useAffiliateStore } from '@/store/affiliateStore'

// Register ChartJS components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json())

interface WeeklyChartsProps {
  dateRange: string
  customStartDate?: string
  customEndDate?: string
}

export default function WeeklyCharts({ dateRange, customStartDate, customEndDate }: WeeklyChartsProps) {
  const { token, isAdmin, isLoading: authLoading } = useAffiliateStore()

  // Build query string
  const buildQueryString = () => {
    if (dateRange === 'custom' && customStartDate && customEndDate) {
      return `range=custom&startDate=${customStartDate}&endDate=${customEndDate}`
    }
    return `range=${dateRange}`
  }

  // Fetch chart data based on date range
  const { data: chartData } = useSWR(
    token && !isAdmin && !authLoading ? [`/api/affiliate/charts?${buildQueryString()}`, token] : null,
    ([url, token]) => fetcher(url, token)
  )

  // Determine labels based on range
  let labels: string[] = []
  let chartTitle = 'Weekly'
  
  if (dateRange === 'custom' && chartData?.labels) {
    labels = chartData.labels
    chartTitle = 'Custom Range'
  } else if (dateRange === '7d') {
    labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    chartTitle = 'Weekly'
  } else if (dateRange === '30d') {
    labels = ['Week 1', 'Week 2', 'Week 3', 'Week 4']
    chartTitle = 'Monthly'
  } else if (dateRange === '90d') {
    labels = ['Month 1', 'Month 2', 'Month 3']
    chartTitle = 'Quarterly'
  } else {
    labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    chartTitle = 'Weekly'
  }

  // Use fetched data or fallback to placeholder
  const visitorsDataValues = chartData?.visitors || labels.map(() => 0)
  const uniqueVisitorsDataValues = chartData?.uniqueVisitors || labels.map(() => 0)
  const installsDataValues = chartData?.installs || labels.map(() => 0)
  const activePlansDataValues = chartData?.activePlans || labels.map(() => 0)
  
  const visitorsData = {
    labels,
    datasets: [
      {
        label: 'Total Visitors',
        data: visitorsDataValues,
        borderColor: '#ee2a7b',
        backgroundColor: 'rgba(238, 42, 123, 0.1)',
        fill: true,
        tension: 0.4,
        borderWidth: 3,
        pointRadius: 5,
        pointHoverRadius: 7,
        pointBackgroundColor: '#ee2a7b',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
      },
      {
        label: 'Unique Visitors',
        data: uniqueVisitorsDataValues,
        borderColor: '#7dd4ce',
        backgroundColor: 'rgba(125, 212, 206, 0.1)',
        fill: true,
        tension: 0.4,
        borderWidth: 3,
        pointRadius: 5,
        pointHoverRadius: 7,
        pointBackgroundColor: '#7dd4ce',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
      },
    ],
  }

  const conversionsData = {
    labels,
    datasets: [
      {
        label: 'Installs',
        data: installsDataValues,
        borderColor: '#ee2a7b',
        backgroundColor: 'rgba(238, 42, 123, 0.1)',
        fill: true,
        tension: 0.4,
        borderWidth: 3,
        pointRadius: 5,
        pointHoverRadius: 7,
        pointBackgroundColor: '#ee2a7b',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
      },
      {
        label: 'Active Plans',
        data: activePlansDataValues,
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        fill: true,
        tension: 0.4,
        borderWidth: 3,
        pointRadius: 5,
        pointHoverRadius: 7,
        pointBackgroundColor: '#10b981',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
      },
    ],
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          usePointStyle: true,
          padding: 20,
          font: {
            size: 13,
            weight: '500' as const,
          },
        },
      },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        padding: 12,
        borderRadius: 8,
        titleFont: {
          size: 14,
          weight: '600' as const,
        },
        bodyFont: {
          size: 13,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(0, 0, 0, 0.05)',
          drawBorder: false,
        },
        ticks: {
          font: {
            size: 12,
          },
        },
      },
      x: {
        grid: {
          display: false,
        },
        ticks: {
          font: {
            size: 12,
          },
        },
      },
    },
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 mt-6 md:mt-8">
      {/* Visitors Chart */}
      <div className="relative overflow-hidden rounded-2xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-6 shadow-lg">
        <div className="mb-4">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
            {chartTitle} Visitors
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Track your visitor trends over time
          </p>
        </div>
        <div className="h-[300px]">
          <Line data={visitorsData} options={options} />
        </div>
      </div>

      {/* Conversions Chart */}
      <div className="relative overflow-hidden rounded-2xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-6 shadow-lg">
        <div className="mb-4">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
            {chartTitle} Conversions
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Monitor your conversion performance
          </p>
        </div>
        <div className="h-[300px]">
          <Line data={conversionsData} options={options} />
        </div>
      </div>
    </div>
  )
}

