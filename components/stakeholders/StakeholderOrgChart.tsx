'use client'

import { Tree, TreeNode } from 'react-organizational-chart'

interface StakeholderOrgChartProps {
  distributable: number
  stakeholders: Array<{
    staff: { id: string; name?: string; email?: string }
    stakeholder_pct?: number
    stakeholder_amount?: number
  }>
  formatMoney: (value: number) => string
}

export default function StakeholderOrgChart({
  distributable,
  stakeholders,
  formatMoney
}: StakeholderOrgChartProps) {
  if (!stakeholders.length) {
    return (
      <div className="text-center text-sm text-gray-500 dark:text-gray-400">
        No stakeholders to display for this month.
      </div>
    )
  }

  return (
    <div className="flex justify-center overflow-x-auto">
      <Tree
        lineWidth="2px"
        lineColor="rgba(238, 42, 123, 0.5)"
        lineBorderRadius="12px"
        label={
          <div className="px-5 py-3 rounded-2xl bg-primary/10 border border-primary/30 text-primary font-semibold shadow-sm">
            Panddo
          </div>
        }
      >
        <TreeNode
          label={
            <div className="px-4 py-3 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-sm">
              <div className="text-sm font-semibold text-gray-900 dark:text-white">Stakeholders</div>
              <div className="text-xs text-gray-500 dark:text-gray-400">
                Distributable: {formatMoney(distributable)}
              </div>
            </div>
          }
        >
          {stakeholders.map((row) => (
            <TreeNode
              key={row.staff.id}
              label={
                <div className="px-4 py-3 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-sm min-w-[180px]">
                  <div className="text-sm font-semibold text-gray-900 dark:text-white">
                    {row.staff?.name}
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">{row.staff?.email}</div>
                  <div className="mt-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400">
                    {Number(row.stakeholder_pct || 0).toFixed(2)}%
                  </div>
                  <div className="text-sm font-semibold text-primary mt-2">
                    Share: {formatMoney((distributable * (row.stakeholder_pct || 0)) / 100)}
                  </div>
                </div>
              }
            />
          ))}
        </TreeNode>
      </Tree>
    </div>
  )
}


