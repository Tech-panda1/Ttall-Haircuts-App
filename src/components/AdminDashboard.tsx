
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import './AdminDashboard.css'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faUsers,
  faScissors,
  faCalendarDays,
  faCircleCheck,
  faMoneyBillWave,
  faCalendarCheck,
  faSun,
  faUserPlus,
  faUserCheck,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import RevenueAnalytics from './RevenueAnalytics'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from 'recharts'

type AdminDashboardProps = {
  userName: string
  onSwitchToBarber: () => void
}

type DashboardStats = {
  customers: number
  barbers: number
  bookings: number
  completed: number
  totalRevenue: number
  monthlyRevenue: number
  dailyRevenue: number
}

type BarberPerformance = {
  barberId: string
  barberName: string
  totalBookings: number
  completedBookings: number
  revenue: number
}

type CustomerAnalytics = {
  totalCustomers: number
  newCustomersThisMonth: number
  returningCustomers: number
}

type CustomerGrowthMonth = {
  month: string
  customers: number
}

type CustomerActivityMonth = {
  month: string
  bookings: number
}

function AdminDashboard({
  userName,
  onSwitchToBarber,
}: AdminDashboardProps) {

  const [stats, setStats] = useState<DashboardStats>({
    customers: 0,
    barbers: 0,
    bookings: 0,
    completed: 0,
    totalRevenue: 0,
    monthlyRevenue: 0,
    dailyRevenue: 0,
  })

  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  const [barberPerformance, setBarberPerformance] =
    useState<BarberPerformance[]>([])

  const [customerAnalytics, setCustomerAnalytics] =
    useState<CustomerAnalytics>({
      totalCustomers: 0,
      newCustomersThisMonth: 0,
      returningCustomers: 0,
    })

  const [customerGrowth, setCustomerGrowth] =
    useState<CustomerGrowthMonth[]>([])

  const [customerActivity, setCustomerActivity] =
    useState<CustomerActivityMonth[]>([])

  // Load manager dashboard statistics
  const loadDashboardStats = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage('')

    const [
      customersResult,
      customerRegistrationsResult,
      barbersResult,
      bookingsResult,
      completedResult,
      completedBookingsResult,
      servicesResult,
      barberDetailsResult,
      barberBookingsResult,
    ] = await Promise.all([
      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'customer'),

      supabase
        .from('profiles')
        .select('id, created_at')
        .eq('role', 'customer'),

      supabase
        .from('barbers')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true),

      supabase
        .from('bookings')
        .select('id', { count: 'exact', head: true }),

      supabase
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'completed'),

      supabase
        .from('bookings')
        .select('service_id, appointment_start')
        .eq('status', 'completed'),

      supabase
        .from('services')
        .select('id, price'),

      supabase
        .from('barbers')
        .select('id, display_name')
        .eq('is_active', true),

      supabase
        .from('bookings')
        .select('barber_id, service_id, status, customer_id, created_at'),
    ])

    const error =
      customersResult.error ||
      customerRegistrationsResult.error ||
      barbersResult.error ||
      bookingsResult.error ||
      completedResult.error ||
      completedBookingsResult.error ||
      servicesResult.error ||
      barberDetailsResult.error ||
      barberBookingsResult.error

    if (error) {
      console.error('Manager statistics error:', error.message)
      setErrorMessage(error.message)
      setIsLoading(false)
      return
    }

    const servicePrices = new Map(
      (servicesResult.data || []).map((service) => [
        service.id,
        Number(service.price),
      ])
    )

    const now = new Date()

    const today = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    )

    const currentMonthStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      1
    )

    // CUSTOMER GROWTH: LAST SIX MONTHS

    const customerGrowthData: CustomerGrowthMonth[] = []

    for (let i = 5; i >= 0; i--) {
      const monthDate = new Date(
        now.getFullYear(),
        now.getMonth() - i,
        1
      )

      const nextMonthDate = new Date(
        now.getFullYear(),
        now.getMonth() - i + 1,
        1
      )

      const customersRegistered = (
        customerRegistrationsResult.data || []
      ).filter((customer) => {
        const registrationDate = new Date(customer.created_at)

        return registrationDate >= monthDate &&
          registrationDate < nextMonthDate
      }).length

      customerGrowthData.push({
        month: monthDate.toLocaleDateString('en-ZA', {
          month: 'short',
          year: '2-digit',
        }),
        customers: customersRegistered,
      })
    }

    // CUSTOMER ACTIVITY: LAST SIX MONTHS

    const customerActivityData: CustomerActivityMonth[] = []

    for (let i = 5; i >= 0; i--) {
      const monthDate = new Date(
        now.getFullYear(),
        now.getMonth() - i,
        1
      )

      const nextMonthDate = new Date(
        now.getFullYear(),
        now.getMonth() - i + 1,
        1
      )

      const monthlyBookings = (
        barberBookingsResult.data || []
      ).filter((booking) => {
        const bookingDate = new Date(booking.created_at)

        return bookingDate >= monthDate &&
          bookingDate < nextMonthDate
      }).length

      customerActivityData.push({
        month: monthDate.toLocaleDateString('en-ZA', {
          month: 'short',
          year: '2-digit',
        }),
        bookings: monthlyBookings,
      })
    }

    // NEW CUSTOMERS THIS MONTH

    const newCustomersThisMonth = (
      customerRegistrationsResult.data || []
    ).filter((customer) => {
      const registrationDate = new Date(customer.created_at)

      return registrationDate >= currentMonthStart &&
        registrationDate <= now
    }).length

    // RETURNING CUSTOMERS

    const customerBookingCounts = new Map<string, number>()

    ;(barberBookingsResult.data || []).forEach((booking) => {
      if (booking.customer_id) {
        customerBookingCounts.set(
          booking.customer_id,
          (customerBookingCounts.get(booking.customer_id) || 0) + 1
        )
      }
    })

    const returningCustomers = Array.from(
      customerBookingCounts.values()
    ).filter((count) => count > 1).length

    // REVENUE CALCULATIONS

    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    const monthStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      1
    )

    let totalRevenue = 0
    let monthlyRevenue = 0
    let dailyRevenue = 0

    ;(completedBookingsResult.data || []).forEach((booking) => {
      const price = servicePrices.get(booking.service_id) ?? 0
      const appointmentDate = new Date(booking.appointment_start)

      totalRevenue += price

      if (
        appointmentDate >= monthStart &&
        appointmentDate < new Date(
          now.getFullYear(),
          now.getMonth() + 1,
          1
        )
      ) {
        monthlyRevenue += price
      }

      if (
        appointmentDate >= today &&
        appointmentDate < tomorrow
      ) {
        dailyRevenue += price
      }
    })

    // BARBER PERFORMANCE

    const barberPerformanceData: BarberPerformance[] = (
      barberDetailsResult.data || []
    ).map((barber) => {
      const barberBookings = (barberBookingsResult.data || []).filter(
        (booking) => booking.barber_id === barber.id
      )

      const completedBarberBookings = barberBookings.filter(
        (booking) => booking.status === 'completed'
      )

      const revenue = completedBarberBookings.reduce(
        (total, booking) =>
          total + (servicePrices.get(booking.service_id) ?? 0),
        0
      )

      return {
        barberId: barber.id,
        barberName: barber.display_name,
        totalBookings: barberBookings.length,
        completedBookings: completedBarberBookings.length,
        revenue,
      }
    })

    // UPDATE DASHBOARD STATES

    setBarberPerformance(barberPerformanceData)

    setCustomerAnalytics({
      totalCustomers: customersResult.count ?? 0,
      newCustomersThisMonth,
      returningCustomers,
    })

    setCustomerGrowth(customerGrowthData)
    setCustomerActivity(customerActivityData)

    setStats({
      customers: customersResult.count ?? 0,
      barbers: barbersResult.count ?? 0,
      bookings: bookingsResult.count ?? 0,
      completed: completedResult.count ?? 0,
      totalRevenue,
      monthlyRevenue,
      dailyRevenue,
    })

    setIsLoading(false)
  }, [])

  useEffect(() => {
    loadDashboardStats()
  }, [loadDashboardStats])

  // Currency formatting
  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-ZA', {
      style: 'currency',
      currency: 'ZAR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)

  // Business overview cards
  const statCards: {
    label: string
    value: number | string
    icon: IconDefinition
    description: string
  }[] = [
    {
      label: 'Total Customers',
      value: stats.customers,
      icon: faUsers,
      description: 'Registered customer accounts',
    },
    {
      label: 'Active Barbers',
      value: stats.barbers,
      icon: faScissors,
      description: 'Currently active barbers',
    },
    {
      label: 'Total Bookings',
      value: stats.bookings,
      icon: faCalendarDays,
      description: 'All business appointments',
    },
    {
      label: 'Completed Bookings',
      value: stats.completed,
      icon: faCircleCheck,
      description: 'Successfully completed',
    },
    {
      label: 'Total Revenue',
      value: formatCurrency(stats.totalRevenue),
      icon: faMoneyBillWave,
      description: 'Revenue from all completed bookings',
    },
    {
      label: 'This Month',
      value: formatCurrency(stats.monthlyRevenue),
      icon: faCalendarCheck,
      description: 'Completed bookings this month',
    },
    {
      label: "Today's Revenue",
      value: formatCurrency(stats.dailyRevenue),
      icon: faSun,
      description: 'Completed bookings today',
    },
  ]

  return (
    <div className="admin-dashboard">
      <header className="admin-header">
        <div>
          <span className="admin-label">T-TALL HAIRCUTS RSA</span>
          <h1>Manager Dashboard</h1>
          <p>Welcome back, {userName}!</p>

          <button
            type="button"
            onClick={onSwitchToBarber}
            className="admin-switch-button"
          >
            <FontAwesomeIcon icon={faScissors} /> Switch to Barber Dashboard
          </button>
        </div>
      </header>

      <main className="admin-content">
        <div className="admin-section-heading">
          <div>
            <h2>Business Overview</h2>
            <p>Live statistics from your T-Tall Haircuts database.</p>
          </div>

          <button
            type="button"
            className="admin-refresh-button"
            onClick={loadDashboardStats}
            disabled={isLoading}
          >
            ↻ {isLoading ? 'Loading...' : 'Refresh'}
          </button>
        </div>

        {errorMessage && (
          <div className="admin-error-message">
            {errorMessage}
          </div>
        )}

        {isLoading ? (
          <div className="admin-loading">
            Loading business statistics...
          </div>
        ) : !errorMessage ? (
          <>
            {/* BUSINESS OVERVIEW CARDS */}

            <div className="admin-stat-grid">
              {statCards.map((card) => (
                <article className="admin-stat-card" key={card.label}>
                  <span className="admin-stat-icon">
                    <FontAwesomeIcon icon={card.icon} />
                  </span>

                  <p>{card.label}</p>

                  <h3>
                    {typeof card.value === 'number'
                      ? card.value.toLocaleString('en-ZA')
                      : card.value}
                  </h3>

                  <span>{card.description}</span>
                </article>
              ))}
            </div>

            {/* BARBER PERFORMANCE */}

            <section className="barber-performance-section">
              <div className="barber-performance-heading">
                <div>
                  <h2>Barber Performance</h2>
                  <p>
                    Compare bookings and completed appointments for each barber.
                  </p>
                </div>
              </div>

              <div className="barber-performance-chart">
                <ResponsiveContainer width="100%" height={320}>
                  <BarChart
                    data={barberPerformance}
                    margin={{
                      top: 20,
                      right: 20,
                      left: 10,
                      bottom: 10,
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#333"
                    />

                    <XAxis
                      dataKey="barberName"
                      stroke="#aaa"
                    />

                    <YAxis
                      stroke="#aaa"
                      allowDecimals={false}
                    />

                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#202020',
                        border: '1px solid #444',
                        borderRadius: '8px',
                        color: '#fff',
                      }}
                    />

                    <Bar
                      dataKey="totalBookings"
                      name="Total Bookings"
                      fill="#f28c28"
                      radius={[5, 5, 0, 0]}
                    />

                    <Bar
                      dataKey="completedBookings"
                      name="Completed Bookings"
                      fill="#4caf50"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* BARBER REVENUE BREAKDOWN */}

              <div className="barber-revenue-breakdown">
                <div className="barber-revenue-heading">
                  <h3>Barber Revenue Breakdown</h3>
                  <p>
                    Revenue generated by each barber from completed appointments.
                  </p>
                </div>

                <div className="barber-revenue-table-wrapper">
                  <table className="barber-revenue-table">
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Barber</th>
                        <th>Total Bookings</th>
                        <th>Completed</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>

                    <tbody>
                      {[...barberPerformance]
                        .sort((a, b) => b.revenue - a.revenue)
                        .map((barber, index) => (
                          <tr key={barber.barberId}>
                            <td>#{index + 1}</td>
                            <td>{barber.barberName}</td>
                            <td>{barber.totalBookings}</td>
                            <td>{barber.completedBookings}</td>
                            <td className="barber-revenue-value">
                              {formatCurrency(barber.revenue)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* CUSTOMER ANALYTICS */}

            <section className="customer-analytics-section">
              <div className="customer-analytics-heading">
                <div>
                  <h2>Customer Analytics</h2>
                  <p>
                    Understand customer registrations, retention and engagement.
                  </p>
                </div>
              </div>

              <div className="customer-summary-grid">
                <div className="customer-summary-card">
                  <div className="customer-summary-icon">
                    <FontAwesomeIcon icon={faUsers} />
                  </div>

                  <div>
                    <p>Total Customers</p>
                    <h3>{customerAnalytics.totalCustomers}</h3>
                    <span>Registered customers</span>
                  </div>
                </div>

                <div className="customer-summary-card">
                  <div className="customer-summary-icon">
                    <FontAwesomeIcon icon={faUserPlus} />
                  </div>

                  <div>
                    <p>New Customers This Month</p>
                    <h3>{customerAnalytics.newCustomersThisMonth}</h3>
                    <span>New registrations this month</span>
                  </div>
                </div>

                <div className="customer-summary-card">
                  <div className="customer-summary-icon">
                    <FontAwesomeIcon icon={faUserCheck} />
                  </div>

                  <div>
                    <p>Returning Customers</p>
                    <h3>{customerAnalytics.returningCustomers}</h3>
                    <span>Customers with multiple bookings</span>
                  </div>
                </div>
              </div>

              {/* CUSTOMER GROWTH CHART */}

              <div className="customer-growth-chart">
                <div className="customer-growth-heading">
                  <h3>Customer Growth</h3>
                  <p>
                    New customer registrations over the last six months.
                  </p>
                </div>

                <ResponsiveContainer width="100%" height={320}>
                  <LineChart data={customerGrowth}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#333333"
                    />

                    <XAxis
                      dataKey="month"
                      stroke="#aaaaaa"
                    />

                    <YAxis
                      stroke="#aaaaaa"
                      allowDecimals={false}
                    />

                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#202020',
                        border: '1px solid #444444',
                        borderRadius: '8px',
                        color: '#ffffff',
                      }}
                    />

                    <Legend />

                    <Line
                      type="monotone"
                      dataKey="customers"
                      name="New Customers"
                      stroke="#f28c28"
                      strokeWidth={3}
                      dot={{ r: 5 }}
                      activeDot={{ r: 7 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>



              {/* CUSTOMER ACTIVITY CHART */}

              <div className="customer-activity-chart">
                <div className="customer-activity-heading">
                  <h3>Customer Booking Activity</h3>
                  <p>
                    Total bookings made by customers over the last six months.
                  </p>
                </div>

                <ResponsiveContainer width="100%" height={320}>
                  <BarChart data={customerActivity}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#333333"
                    />

                    <XAxis
                      dataKey="month"
                      stroke="#aaaaaa"
                    />

                    <YAxis
                      stroke="#aaaaaa"
                      allowDecimals={false}
                    />

                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#202020',
                        border: '1px solid #444444',
                        borderRadius: '8px',
                        color: '#ffffff',
                      }}
                    />

                    <Legend />

                    <Bar
                      dataKey="bookings"
                      name="Customer Bookings"
                      fill="#f28c28"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>



            {/* REVENUE ANALYTICS */}

            <RevenueAnalytics />
          </>
        ) : null}
      </main>
    </div>
  )
}

export default AdminDashboard
