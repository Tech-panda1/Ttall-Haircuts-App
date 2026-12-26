
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import './RevenueAnalytics.css'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faWallet,
  faChartLine,
  faTrophy,
} from '@fortawesome/free-solid-svg-icons'


type MonthlyData = {
  month: string
  revenue: number
  bookings: number
}

function RevenueAnalytics() {
  const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  const loadRevenueAnalytics = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage('')

    const [bookingsResult, servicesResult] = await Promise.all([
      supabase
        .from('bookings')
        .select('service_id, appointment_start')
        .eq('status', 'completed'),

      supabase
        .from('services')
        .select('id, price'),
    ])

    const error = bookingsResult.error || servicesResult.error

    if (error) {
      console.error('Revenue analytics error:', error.message)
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
    const firstMonth = new Date(
      now.getFullYear(),
      now.getMonth() - 5,
      1
    )

    const chartData: MonthlyData[] = []

    for (let i = 0; i < 6; i++) {
      const date = new Date(
        firstMonth.getFullYear(),
        firstMonth.getMonth() + i,
        1
      )

      chartData.push({
        month: date.toLocaleDateString('en-ZA', {
          month: 'short',
          year: '2-digit',
        }),
        revenue: 0,
        bookings: 0,
      })
    }

    ;(bookingsResult.data || []).forEach((booking) => {
      const appointmentDate = new Date(booking.appointment_start)

      const monthIndex =
        (appointmentDate.getFullYear() - firstMonth.getFullYear()) * 12 +
        appointmentDate.getMonth() -
        firstMonth.getMonth()

      if (monthIndex >= 0 && monthIndex < 6) {
        const price = servicePrices.get(booking.service_id) ?? 0

        chartData[monthIndex].revenue += price
        chartData[monthIndex].bookings += 1
      }
    })

    setMonthlyData(chartData)
    setIsLoading(false)
  }, [])

  useEffect(() => {
    void loadRevenueAnalytics()
  }, [loadRevenueAnalytics])

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-ZA', {
      style: 'currency',
      currency: 'ZAR',
      maximumFractionDigits: 0,
    }).format(amount)


  const sixMonthRevenue = monthlyData.reduce(
    (total, month) => total + month.revenue,
    0
  )

  const averageMonthlyRevenue = sixMonthRevenue / 6

  const bestRevenueMonth = monthlyData.reduce(
    (best, month) =>
      month.revenue > best.revenue ? month : best,
    monthlyData[0] || {
      month: 'No data',
      revenue: 0,
      bookings: 0,
    }
  )


  return (
    <section className="revenue-analytics">
      <div className="revenue-analytics-heading">
        <div>
          <span className="revenue-analytics-label">
            BUSINESS PERFORMANCE
          </span>
          <h2>Revenue Analytics</h2>
          <p>Track your revenue and completed bookings over the last six months.</p>
        </div>

        <button
          type="button"
          className="analytics-refresh-button"
          onClick={() => void loadRevenueAnalytics()}
          disabled={isLoading}
        >
          Refresh Data
        </button>
      </div>


<div className="revenue-summary-grid">
  <article className="revenue-summary-card">
    <span className="revenue-summary-icon">
      <FontAwesomeIcon icon={faWallet} />
    </span>
    <p>Six-Month Revenue</p>
    <h3>{formatCurrency(sixMonthRevenue)}</h3>
    <span>Total revenue over six months</span>
  </article>

  <article className="revenue-summary-card">
    <span className="revenue-summary-icon">
      <FontAwesomeIcon icon={faChartLine} />
    </span>
    <p>Average Monthly Revenue</p>
    <h3>{formatCurrency(averageMonthlyRevenue)}</h3>
    <span>Average per month</span>
  </article>

  <article className="revenue-summary-card">
    <span className="revenue-summary-icon">
      <FontAwesomeIcon icon={faTrophy} />
    </span>
    <p>Best Revenue Month</p>
    <h3>{formatCurrency(bestRevenueMonth.revenue)}</h3>
    <span>{bestRevenueMonth.month}</span>
  </article>
</div>


      {isLoading ? (
        <p className="analytics-loading">Loading revenue analytics...</p>
      ) : errorMessage ? (
        <p className="analytics-error">{errorMessage}</p>
      ) : (
        <div className="analytics-chart-grid">
          <div className="analytics-chart-card">
            <h3>Monthly Revenue</h3>
            <p>Revenue earned from completed bookings</p>

            <div className="analytics-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis dataKey="month" stroke="#aaa" />
                 <YAxis
                    stroke="#aaa"
                    domain={[0, (dataMax: number) => Math.max(dataMax, 100)]}
                    tickFormatter={(value) => `R${value}`}
                    allowDecimals={false}
                />
                  <Tooltip
                    formatter={(value) => [
                      formatCurrency(Number(value)),
                      'Revenue',
                    ]}
                    contentStyle={{
                      background: '#202020',
                      border: '1px solid #f28c28',
                      borderRadius: '8px',
                      color: '#fff',
                    }}
                  />
                  <Bar
                    dataKey="revenue"
                    fill="#f28c28"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="analytics-chart-card">
            <h3>Completed Bookings</h3>
            <p>Monthly completed appointment totals</p>

            <div className="analytics-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis dataKey="month" stroke="#aaa" />
                  <YAxis stroke="#aaa" allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      background: '#202020',
                      border: '1px solid #f28c28',
                      borderRadius: '8px',
                      color: '#fff',
                    }}
                  />
                  <Bar
                    dataKey="bookings"
                    name="Completed Bookings"
                    fill="#4caf50"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default RevenueAnalytics
