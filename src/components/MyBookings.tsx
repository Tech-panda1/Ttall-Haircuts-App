
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import './MyBookings.css'

type Booking = {
  id: string
  barber_id: string
  service_id: string
  appointment_start: string
  appointment_end: string
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rejected'
  customer_notes: string | null
  serviceName: string
  servicePrice: number | null
  barberName: string
  barberImage: string | null
}

function MyBookings() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true

    const loadBookings = async () => {
      setErrorMessage('')

      const { data: userData, error: userError } =
        await supabase.auth.getUser()

      if (userError || !userData.user) {
        if (isMounted) {
          setErrorMessage('Please log in to view your appointments.')
          setIsLoading(false)
        }
        return
      }

      const { data: bookingData, error: bookingError } = await supabase
        .from('bookings')
        .select(
          'id, barber_id, service_id, appointment_start, appointment_end, status, customer_notes'
        )
        .eq('customer_id', userData.user.id)
        .order('appointment_start', { ascending: false })

      if (bookingError) {
        console.error('Bookings loading error:', bookingError.message)

        if (isMounted) {
          setErrorMessage('We could not load your appointments. Please try again.')
          setIsLoading(false)
        }
        return
      }

      const rows = bookingData ?? []

      if (rows.length === 0) {
        if (isMounted) {
          setBookings([])
          setIsLoading(false)
        }
        return
      }

      const serviceIds = [...new Set(rows.map((booking) => booking.service_id))]
      const barberIds = [...new Set(rows.map((booking) => booking.barber_id))]

      const [servicesResult, barbersResult] = await Promise.all([
        supabase
          .from('services')
          .select('id, name, price')
          .in('id', serviceIds),

        supabase
          .from('barbers')
          .select('id, display_name, avatar_url')
          .in('id', barberIds),
      ])

      if (servicesResult.error || barbersResult.error) {
        console.error(
          'Booking details loading error:',
          servicesResult.error?.message || barbersResult.error?.message
        )

        if (isMounted) {
          setErrorMessage('We could not load your booking details.')
          setIsLoading(false)
        }
        return
      }

      const combinedBookings: Booking[] = rows.map((booking) => {
        const service = servicesResult.data?.find(
          (item) => item.id === booking.service_id
        )

        const barber = barbersResult.data?.find(
          (item) => item.id === booking.barber_id
        )

        return {
          ...booking,
          status: booking.status as Booking['status'],
          serviceName: service?.name || 'Service unavailable',
          servicePrice: service?.price ?? null,
          barberName: barber?.display_name || 'Barber unavailable',
          barberImage: barber?.avatar_url || null,
        }
      })

      if (isMounted) {
        setBookings(combinedBookings)
        setIsLoading(false)
      }
    }

    void loadBookings()

    const channel = supabase
      .channel('customer-bookings')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bookings',
        },
        () => {
          void loadBookings()
        }
      )
      .subscribe()

    return () => {
      isMounted = false
      void supabase.removeChannel(channel)
    }
  }, [])

  const formatPrice = (price: number | null) => {
    if (price === null) return 'Price unavailable'

    return new Intl.NumberFormat('en-ZA', {
      style: 'currency',
      currency: 'ZAR',
      maximumFractionDigits: 0,
    }).format(price)
  }

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat('en-ZA', {
      timeZone: 'Africa/Johannesburg',
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(date))

  const formatTime = (date: string) =>
    new Intl.DateTimeFormat('en-ZA', {
      timeZone: 'Africa/Johannesburg',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(date))

  const getStatusLabel = (status: Booking['status']) => {
    const labels: Record<Booking['status'], string> = {
      pending: 'Pending',
      confirmed: 'Confirmed',
      completed: 'Completed',
      cancelled: 'Cancelled',
      rejected: 'Rejected',
    }

    return labels[status]
  }

  const upcomingBookings = bookings.filter(
    (booking) =>
      new Date(booking.appointment_start).getTime() >= Date.now() &&
      ['pending', 'confirmed'].includes(booking.status)
  )

  const pastBookings = bookings.filter(
    (booking) =>
      !upcomingBookings.some((upcoming) => upcoming.id === booking.id)
  )

  const renderBooking = (booking: Booking) => (
    <article className="my-booking-card" key={booking.id}>
      <div className="my-booking-card-top">
        <div>
          <span className="my-booking-reference">BOOKING REFERENCE</span>
          <p>#{booking.id.slice(0, 8).toUpperCase()}</p>
        </div>

        <span className={`my-booking-status status-${booking.status}`}>
          {getStatusLabel(booking.status)}
        </span>
      </div>

      <div className="my-booking-main">
        {booking.barberImage ? (
          <img
            className="my-booking-barber-image"
            src={booking.barberImage}
            alt={booking.barberName}
          />
        ) : (
          <div className="my-booking-barber-placeholder">✂</div>
        )}

        <div className="my-booking-details">
          <h3>{booking.serviceName}</h3>
          <p>With {booking.barberName}</p>
          <strong>{formatPrice(booking.servicePrice)}</strong>
        </div>
      </div>

      <div className="my-booking-date-time">
        <div>
          <span>APPOINTMENT DATE</span>
          <strong>{formatDate(booking.appointment_start)}</strong>
        </div>

        <div>
          <span>APPOINTMENT TIME</span>
          <strong>{formatTime(booking.appointment_start)}</strong>
        </div>
      </div>

      {booking.customer_notes && (
        <div className="my-booking-notes">
          <span>YOUR NOTES</span>
          <p>{booking.customer_notes}</p>
        </div>
      )}
    </article>
  )

  return (
    <section className="my-bookings-section">
      <div className="my-bookings-heading">
        <span>YOUR APPOINTMENTS</span>
        <h2>My Bookings</h2>
        <p>Keep track of your barber appointments.</p>
      </div>

      {isLoading && (
        <p className="my-bookings-message">Loading your appointments...</p>
      )}

      {errorMessage && (
        <p className="my-bookings-error" role="alert">
          {errorMessage}
        </p>
      )}

      {!isLoading && !errorMessage && (
        <>
          <div className="my-bookings-group">
            <div className="my-bookings-group-heading">
              <h3>Upcoming Appointments</h3>
              <span>{upcomingBookings.length}</span>
            </div>

            {upcomingBookings.length === 0 ? (
              <p className="my-bookings-message">
                You don't have any upcoming appointments yet.
              </p>
            ) : (
              upcomingBookings.map(renderBooking)
            )}
          </div>

          <div className="my-bookings-group">
            <div className="my-bookings-group-heading">
              <h3>Booking History</h3>
              <span>{pastBookings.length}</span>
            </div>

            {pastBookings.length === 0 ? (
              <p className="my-bookings-message">
                Your booking history will appear here.
              </p>
            ) : (
              pastBookings.map(renderBooking)
            )}
          </div>
        </>
      )}
    </section>
  )
}

export default MyBookings
