import { create } from 'zustand'

export interface DashboardStats {
  totalOrders: number
  revenue: number
  activeProfiles: number
  aiTokensUsed: number
  ordersChange: number
  revenueChange: number
  profilesChange: number
  tokensChange: number
}

export interface ChartData {
  lineChart: {
    labels: string[]
    data: number[]
  }
  barChart: {
    labels: string[]
    data: number[]
  }
}

export interface AutomationEvent {
  id: string
  type: 'ai_response' | 'shopify_order' | 'google_sheets' | 'whatsapp_sent' | 'campaign_sent' | 'flow_triggered'
  title: string
  description: string
  timestamp: Date
  icon: string
  color: string
}

export interface DashboardData {
  stats: DashboardStats
  recentOrders: number
  activeCampaigns: number
  aiAgents: number
  charts: ChartData
  liveEvents: AutomationEvent[]
}

interface OrganizationDashboardData {
  [orgId: string]: DashboardData
}

interface DashboardDataState {
  data: OrganizationDashboardData
  getCurrentData: (orgId: string) => DashboardData
  updateData: (orgId: string, data: Partial<DashboardData>) => void
}

// Helper function to generate live events
const generateLiveEvents = (orgId: string): AutomationEvent[] => {
  const now = new Date()
  
  const eventTemplates = {
    '1': [ // My Organization
      { type: 'ai_response' as const, title: 'AI Agent Responded', description: 'Customer inquiry about product availability answered', delay: 5000 },
      { type: 'whatsapp_sent' as const, title: 'WhatsApp Message Sent', description: 'Order confirmation sent to +1 555-0123', delay: 15000 },
      { type: 'shopify_order' as const, title: 'New Shopify Order', description: 'Order #1234 imported from Shopify store', delay: 30000 },
      { type: 'google_sheets' as const, title: 'Data Synced to Sheets', description: 'Customer data exported to Google Sheets', delay: 45000 },
      { type: 'flow_triggered' as const, title: 'Flow Triggered', description: 'Welcome sequence initiated for new customer', delay: 60000 },
    ],
    '2': [ // E-commerce Store
      { type: 'shopify_order' as const, title: 'Shopify Order Received', description: 'Order #5678 - $156.99 from returning customer', delay: 3000 },
      { type: 'ai_response' as const, title: 'AI Handled Support Ticket', description: 'Shipping inquiry resolved automatically', delay: 12000 },
      { type: 'campaign_sent' as const, title: 'Campaign Message Delivered', description: 'Flash Sale campaign sent to 450 customers', delay: 25000 },
      { type: 'whatsapp_sent' as const, title: 'Order Update Sent', description: 'Shipping notification sent via WhatsApp', delay: 40000 },
      { type: 'google_sheets' as const, title: 'Inventory Updated', description: 'Stock levels synced to inventory sheet', delay: 55000 },
      { type: 'flow_triggered' as const, title: 'Abandoned Cart Flow', description: 'Recovery message sent for cart worth $89', delay: 70000 },
    ],
    '3': [ // Marketing Agency
      { type: 'campaign_sent' as const, title: 'Campaign Launched', description: 'Client campaign sent to 120 prospects', delay: 8000 },
      { type: 'ai_response' as const, title: 'Lead Qualification', description: 'AI qualified new lead from website form', delay: 20000 },
      { type: 'whatsapp_sent' as const, title: 'Follow-up Sent', description: 'Automated follow-up to warm lead', delay: 35000 },
      { type: 'google_sheets' as const, title: 'Report Generated', description: 'Weekly performance report compiled', delay: 50000 },
      { type: 'flow_triggered' as const, title: 'Nurture Sequence Started', description: 'Drip campaign initiated for new subscriber', delay: 65000 },
    ],
  }
  
  const templates = eventTemplates[orgId as keyof typeof eventTemplates] || eventTemplates['1']
  
  return templates.map((template, index) => ({
    id: `${orgId}-event-${index}`,
    type: template.type,
    title: template.title,
    description: template.description,
    timestamp: new Date(now.getTime() - template.delay),
    icon: '',
    color: '',
  }))
}

// Sample data for each organization
const defaultDashboardData: OrganizationDashboardData = {
  '1': { // My Organization
    stats: {
      totalOrders: 156,
      revenue: 45678,
      activeProfiles: 3,
      aiTokensUsed: 12500,
      ordersChange: 12,
      revenueChange: 8,
      profilesChange: 0,
      tokensChange: 15,
    },
    recentOrders: 23,
    activeCampaigns: 2,
    aiAgents: 4,
    charts: {
      lineChart: {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        data: [120, 190, 150, 220, 180, 250, 210],
      },
      barChart: {
        labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
        data: [45, 62, 58, 73],
      },
    },
    liveEvents: generateLiveEvents('1'),
  },
  '2': { // E-commerce Store
    stats: {
      totalOrders: 342,
      revenue: 128950,
      activeProfiles: 5,
      aiTokensUsed: 28400,
      ordersChange: 24,
      revenueChange: 18,
      profilesChange: 2,
      tokensChange: 32,
    },
    recentOrders: 45,
    activeCampaigns: 5,
    aiAgents: 8,
    charts: {
      lineChart: {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        data: [280, 350, 320, 410, 380, 450, 420],
      },
      barChart: {
        labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
        data: [85, 102, 95, 118],
      },
    },
    liveEvents: generateLiveEvents('2'),
  },
  '3': { // Marketing Agency
    stats: {
      totalOrders: 89,
      revenue: 23400,
      activeProfiles: 2,
      aiTokensUsed: 8900,
      ordersChange: 8,
      revenueChange: -5,
      profilesChange: 1,
      tokensChange: 12,
    },
    recentOrders: 12,
    activeCampaigns: 3,
    aiAgents: 3,
    charts: {
      lineChart: {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        data: [65, 85, 75, 110, 95, 130, 115],
      },
      barChart: {
        labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
        data: [22, 28, 24, 35],
      },
    },
    liveEvents: generateLiveEvents('3'),
  },
}

// Load from localStorage or use defaults
const loadDashboardData = (): OrganizationDashboardData => {
  if (typeof window === 'undefined') return defaultDashboardData
  
  try {
    const stored = localStorage.getItem('dashboardData')
    if (stored) {
      return { ...defaultDashboardData, ...JSON.parse(stored) }
    }
  } catch (error) {
    console.error('Error loading dashboard data:', error)
  }
  
  return defaultDashboardData
}

// Save to localStorage
const saveDashboardData = (data: OrganizationDashboardData) => {
  if (typeof window === 'undefined') return
  
  try {
    localStorage.setItem('dashboardData', JSON.stringify(data))
  } catch (error) {
    console.error('Error saving dashboard data:', error)
  }
}

export const useDashboardDataStore = create<DashboardDataState>((set, get) => ({
  data: loadDashboardData(),
  
  getCurrentData: (orgId: string) => {
    const { data } = get()
    return data[orgId] || defaultDashboardData['1']
  },
  
  updateData: (orgId: string, newData: Partial<DashboardData>) => {
    set((state) => {
      const updatedData = {
        ...state.data,
        [orgId]: {
          ...state.data[orgId],
          ...newData,
        },
      }
      saveDashboardData(updatedData)
      return { data: updatedData }
    })
  },
}))

