export default function PageSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="space-y-2">
        <div className="h-8 bg-slate-200 rounded-lg w-48"></div>
        <div className="h-4 bg-slate-100 rounded-lg w-96"></div>
      </div>

      {/* Stats Cards Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white rounded-2xl p-6 space-y-3 border border-slate-200">
            <div className="h-4 bg-slate-100 rounded w-24"></div>
            <div className="h-8 bg-slate-200 rounded w-16"></div>
          </div>
        ))}
      </div>

      {/* Main Content Skeleton */}
      <div className="bg-white rounded-2xl p-6 space-y-4 border border-slate-200">
        <div className="h-6 bg-slate-200 rounded w-32"></div>
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-20 bg-slate-100 rounded-lg"></div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function TableSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 bg-slate-200 rounded-lg w-48"></div>
          <div className="h-4 bg-slate-100 rounded-lg w-96"></div>
        </div>
        <div className="h-10 bg-slate-200 rounded-lg w-32"></div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="bg-white rounded-xl p-4 space-y-2 border border-slate-200">
            <div className="h-4 bg-slate-100 rounded w-20"></div>
            <div className="h-8 bg-slate-200 rounded w-12"></div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl p-4 border border-slate-200">
        <div className="h-10 bg-slate-100 rounded-lg"></div>
      </div>

      <div className="bg-white rounded-2xl overflow-hidden border border-slate-200">
        <div className="p-4 border-b border-slate-100">
          <div className="flex gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-4 bg-slate-200 rounded flex-1"></div>
            ))}
          </div>
        </div>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div key={i} className="p-4 border-b border-slate-100 flex gap-4">
            {[1, 2, 3, 4, 5, 6].map((j) => (
              <div key={j} className="h-6 bg-slate-100 rounded flex-1"></div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export function ChatSkeleton() {
  return (
    <div className="flex flex-col h-[calc(100vh-100px)] animate-pulse">
      <div className="mb-4 space-y-2">
        <div className="h-8 bg-slate-200 rounded-lg w-32"></div>
        <div className="h-4 bg-slate-100 rounded-lg w-64"></div>
      </div>

      <div className="flex-1 bg-white rounded-2xl overflow-hidden flex border border-slate-200">
        {/* Left Panel */}
        <div className="w-80 border-r border-slate-200 flex flex-col">
          <div className="p-4 border-b border-slate-100">
            <div className="h-9 bg-slate-100 rounded-lg"></div>
          </div>
          <div className="p-4 border-b border-slate-100">
            <div className="h-9 bg-slate-100 rounded-lg"></div>
          </div>
          <div className="flex-1 space-y-1">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="p-4 border-b border-slate-100 flex gap-3">
                <div className="w-12 h-12 bg-slate-200 rounded-full"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-slate-200 rounded w-32"></div>
                  <div className="h-3 bg-slate-100 rounded w-48"></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Middle Panel */}
        <div className="flex-1 flex flex-col">
          <div className="p-4 border-b border-slate-100 flex gap-3">
            <div className="w-10 h-10 bg-slate-200 rounded-full"></div>
            <div className="flex-1 space-y-2">
              <div className="h-4 bg-slate-200 rounded w-32"></div>
              <div className="h-3 bg-slate-100 rounded w-20"></div>
            </div>
          </div>
          
          <div className="flex-1 p-4 bg-slate-50 space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}>
                <div className="h-16 bg-slate-100 rounded-2xl w-64"></div>
              </div>
            ))}
          </div>

          <div className="p-4 border-t border-slate-100">
            <div className="h-12 bg-slate-100 rounded-2xl"></div>
          </div>
        </div>

        {/* Right Panel */}
        <div className="w-80 border-l border-slate-200 p-6 space-y-6">
          <div className="text-center space-y-3">
            <div className="w-24 h-24 bg-slate-200 rounded-full mx-auto"></div>
            <div className="h-6 bg-slate-200 rounded w-32 mx-auto"></div>
            <div className="h-4 bg-slate-100 rounded w-40 mx-auto"></div>
          </div>
          {[1, 2, 3].map((i) => (
            <div key={i} className="p-3 bg-slate-50 rounded-lg space-y-2">
              <div className="h-4 bg-slate-100 rounded w-24"></div>
              <div className="h-4 bg-slate-200 rounded w-32"></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
