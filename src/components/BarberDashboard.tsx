
import { useCallback, useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBell } from '@fortawesome/free-solid-svg-icons'
import './BarberDashboard.css'

type DashboardTab = 'overview' | 'requests' | 'appointments' | 'completed' | 'notifications'

type BarberBooking = {
  booking_id: string
  customer_name: string
  service_name: string
  service_price: number
  appointment_start: string
  appointment_end: string
  status: string
  customer_notes: string | null
  created_at: string
}

type BarberNotification = {
  id: string
  user_id: string
  booking_id: string | null
  title: string
  message: string
  is_read: boolean
  created_at: string
}


type BarberDashboardProps = {
  onSwitchToManager?: () => void
}

function BarberDashboard({
  onSwitchToManager,
}: BarberDashboardProps) {

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview')
  const [bookings, setBookings] = useState<BarberBooking[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null)
  const [actionMessage, setActionMessage] = useState('')
  // Barber notifications
  const [notifications, setNotifications] = useState<BarberNotification[]>([])
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(true)
  const [notificationError, setNotificationError] = useState('')
  const [isNotificationSoundEnabled, setIsNotificationSoundEnabled] = useState(true)
  // Play a bell sound when a new notification arrives
const playNotificationSound = useCallback(() => {
  if (!isNotificationSoundEnabled) return

  try {
    const audioContext = new window.AudioContext()

    const playBellTone = (
      frequency: number,
      startTime: number,
      duration: number
    ) => {
      const oscillator = audioContext.createOscillator()
      const gainNode = audioContext.createGain()

      oscillator.type = 'sine'
      oscillator.frequency.value = frequency

      gainNode.gain.setValueAtTime(0.0001, startTime)
      gainNode.gain.exponentialRampToValueAtTime(0.18, startTime + 0.02)
      gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)

      oscillator.connect(gainNode)
      gainNode.connect(audioContext.destination)

      oscillator.start(startTime)
      oscillator.stop(startTime + duration)
    }

    const now = audioContext.currentTime

    playBellTone(880, now, 0.7)
    playBellTone(1174.66, now + 0.15, 0.8)

    window.setTimeout(() => {
      void audioContext.close()
    }, 1500)
  } catch (error) {
    console.error('Notification sound error:', error)
  }
}, [isNotificationSoundEnabled])
  // Supabase Realtime notification subscription
  const notificationChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)




// Log out the barber
const handleLogout = async () => {
  const { error } = await supabase.auth.signOut()

  if (error) {
    console.error('Barber logout error:', error.message)
    alert('Unable to log out. Please try again.')
    return
  }
}



  // Load bookings assigned to the logged-in barber
  const loadBookings = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage('')

    const { data, error } = await supabase.rpc('get_barber_bookings')

    if (error) {
      console.error('Barber bookings loading error:', error.message)
      setErrorMessage(error.message)
      setIsLoading(false)
      return
    }

    setBookings((data || []) as BarberBooking[])
    setIsLoading(false)
  }, [])


// Load notifications for the logged-in barber
const loadNotifications = useCallback(async () => {
  setIsLoadingNotifications(true)
  setNotificationError('')

  const { data: { user }, error: userError } = await supabase.auth.getUser()

  if (userError || !user) {
    setNotificationError('Unable to identify the logged-in barber.')
    setIsLoadingNotifications(false)
    return
  }

  const { data, error } = await supabase
    .from('notifications')
    .select('id, user_id, booking_id, title, message, is_read, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Barber notifications loading error:', error.message)
    setNotificationError('Unable to load notifications.')
    setIsLoadingNotifications(false)
    return
  }

  setNotifications((data || []) as BarberNotification[])
  setIsLoadingNotifications(false)
}, [])

// Mark a notification as read
const markNotificationAsRead = useCallback(async (notificationId: string) => {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)

  if (error) {
    console.error('Mark notification as read error:', error.message)
    setActionMessage('Unable to mark notification as read.')
    return
  }

  setNotifications((currentNotifications) =>
    currentNotifications.map((notification) =>
      notification.id === notificationId
        ? { ...notification, is_read: true }
        : notification
    )
  )

  setActionMessage('Notification marked as read.')
}, [])










  // Confirm or reject a pending booking
// Confirm, reject or complete a booking
const updateBookingStatus = async (
  bookingId: string,
  newStatus: 'confirmed' | 'rejected' | 'completed'
) => {
  setUpdatingBookingId(bookingId)
  setActionMessage('')

  const { error } = await supabase.rpc('update_barber_booking_status', {
    p_booking_id: bookingId,
    p_new_status: newStatus,
  })

  if (error) {
    console.error('Booking status update error:', error.message)
    setActionMessage(error.message)
    setUpdatingBookingId(null)
    return
  }

  await loadBookings()

  setActionMessage(
    newStatus === 'confirmed'
      ? 'Booking confirmed successfully.'
      : newStatus === 'rejected'
        ? 'Booking rejected successfully.'
        : 'Appointment marked as completed successfully.'
  )

  setUpdatingBookingId(null)
}



useEffect(() => {
  loadBookings()
  loadNotifications()

  let isActive = true

  const setupNotificationSubscription = async () => {
    const { data: { user }, error } = await supabase.auth.getUser()

    if (!isActive || error || !user) {
      return
    }

    const channel = supabase
      .channel(`barber-notifications-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
          (payload) => {
          const newNotification = payload.new as BarberNotification

          playNotificationSound()

          setNotifications((currentNotifications) => {
            if (currentNotifications.some(
              (notification) => notification.id === newNotification.id
            )) {
              return currentNotifications
            }

            return [newNotification, ...currentNotifications]
          })
        }
      )
      .subscribe()

    if (isActive) {
      notificationChannelRef.current = channel
    } else {
      await supabase.removeChannel(channel)
    }
  }

  setupNotificationSubscription()

  return () => {
    isActive = false

    if (notificationChannelRef.current) {
      supabase.removeChannel(notificationChannelRef.current)
      notificationChannelRef.current = null
    }
  }
}, [loadBookings, loadNotifications, playNotificationSound])

  const navigation = [
    { id: 'overview', label: 'Overview', icon: '⌂' },
    { id: 'requests', label: 'Booking Requests', icon: '◷' },
    { id: 'appointments', label: 'My Appointments', icon: '▣' },
    { id: 'completed', label: 'Completed', icon: '✓' },
    { id: 'notifications', label: 'Notifications', icon: <FontAwesomeIcon icon={faBell} /> },
  ] as const

  const pendingBookings = bookings.filter(
    (booking) => booking.status === 'pending'
  )

  const upcomingBookings = bookings.filter(
    (booking) =>
      booking.status === 'confirmed' &&
      new Date(booking.appointment_start) >= new Date()
  )

  const completedBookings = bookings.filter(
    (booking) => booking.status === 'completed'
  )

// Count unread notifications
const unreadNotificationCount = notifications.filter(
  (notification) => !notification.is_read
).length





// Today's confirmed appointments (South African time)
const todayDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Johannesburg',
}).format(new Date())

const todayAppointments = bookings
  .filter((booking) => {
    const appointmentDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Johannesburg',
    }).format(new Date(booking.appointment_start))

    return (
      booking.status === 'confirmed' &&
      appointmentDate === todayDate
    )
  })
  .sort(
    (a, b) =>
      new Date(a.appointment_start).getTime() -
      new Date(b.appointment_start).getTime()
  )




  const displayedBookings = bookings.filter((booking) => {
    if (activeTab === 'requests') {
      return booking.status === 'pending'
    }

    if (activeTab === 'appointments') {
      return booking.status === 'confirmed'
    }

    if (activeTab === 'completed') {
      return booking.status === 'completed'
    }

    return false
  })

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-ZA', {
      timeZone: 'Africa/Johannesburg',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const formatTime = (date: string) => {
    return new Date(date).toLocaleTimeString('en-ZA', {
      timeZone: 'Africa/Johannesburg',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-ZA', {
      style: 'currency',
      currency: 'ZAR',
      maximumFractionDigits: 0,
    }).format(price)
  }

  return (
    <main className="barber-dashboard">
      <aside className="barber-sidebar">
        <div className="barber-brand">
          <img src="/images/wttall.png" alt="T-Tall Haircuts" />
          <div>
            <strong>T-TALL</strong>
            <span>HAIRCUTS RSA</span>
          </div>
        </div>

        <div className="barber-sidebar-label">WORKSPACE</div>

      <nav className="barber-navigation">
        {navigation.map((item) => (
          <button
            key={item.id}
            type="button"
            className={activeTab === item.id ? 'active' : ''}
            onClick={() => {
              setActiveTab(item.id)
              setActionMessage('')
            }}
          >

        <span className="barber-nav-icon">
          {item.id === 'notifications' ? (
            <FontAwesomeIcon icon={faBell} />
          ) : (
            item.icon
          )}
        </span>

            <span>{item.label}</span>

            {item.id === 'notifications' && unreadNotificationCount > 0 && (
              <span className="barber-nav-notification-badge">
                {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
              </span>
            )}
          </button>
        ))}
      </nav>

        <div className="barber-sidebar-bottom">
          <span className="barber-online-dot" />
          Barber workspace
        </div>

            <button
              type="button"
              className="barber-logout-button"
              onClick={handleLogout}
            >
              Log Out
            </button>

      </aside>

      <section className="barber-main">
        <header className="barber-topbar">
          <div>
            <span className="barber-eyebrow">T-TALL HAIRCUTS RSA</span>
            <h1>
              {activeTab === 'overview' && 'Dashboard Overview'}
              {activeTab === 'requests' && 'Booking Requests'}
              {activeTab === 'appointments' && 'My Appointments'}
              {activeTab === 'completed' && 'Completed Appointments'}
              {activeTab === 'notifications' && 'Notifications'}
            </h1>
          </div>


          {onSwitchToManager && (
            <button
              type="button"
              className="barber-manager-switch"
              onClick={onSwitchToManager}
            >
              Manager Dashboard
            </button>
          )}


          <div className="barber-profile">
            <div className="barber-avatar">B</div>
            <div>
              <strong>Barber Account</strong>
              <span>Staff workspace</span>
            </div>
          </div>
        </header>

        <div className="barber-content">
          {activeTab === 'overview' && (
            <>
              <div className="barber-welcome">
                <div>
                  <span>WELCOME BACK</span>
                  <h2>Your workspace starts here.</h2>
                  <p>
                    Manage customer appointments and keep your bookings organised.
                  </p>
                </div>
                <div className="barber-welcome-icon">✂</div>
              </div>

              <div className="barber-section-heading">
                <div>
                  <h2>Appointment Overview</h2>
                  <p>Your live booking statistics.</p>
                </div>


            <button
              type="button"
              className="barber-sound-toggle"
              onClick={() => setIsNotificationSoundEnabled((current) => !current)}
            >
              <FontAwesomeIcon icon={faBell} />
              Sound: {isNotificationSoundEnabled ? 'ON' : 'OFF'}
            </button>



                <button
                  type="button"
                  className="barber-refresh-button"
                  onClick={loadBookings}
                >
                  ↻ Refresh
                </button>
              </div>

              {isLoading ? (
                <div className="barber-empty-state">
                  <h2>Loading bookings...</h2>
                  <p>Please wait while we retrieve your appointments.</p>
                </div>
              ) : errorMessage ? (
                <div className="barber-empty-state">
                  <h2>Could not load bookings</h2>
                  <p>{errorMessage}</p>
                </div>
                          ) : (
                <>
                <div className="barber-stat-grid">
                  <article className="barber-stat-card">
                    <span className="barber-stat-icon">◷</span>
                    <p>Pending Requests</p>
                    <h3>{pendingBookings.length}</h3>
                    <span>Awaiting your response</span>
                  </article>

                  <article className="barber-stat-card">
                    <span className="barber-stat-icon">▣</span>
                    <p>Upcoming Appointments</p>
                    <h3>{upcomingBookings.length}</h3>
                    <span>Confirmed bookings</span>
                  </article>

                  <article className="barber-stat-card">
                    <span className="barber-stat-icon">✓</span>
                    <p>Completed Appointments</p>
                    <h3>{completedBookings.length}</h3>
                    <span>Successfully completed</span>
                  </article>
                </div>

                {/* TODAY'S APPOINTMENTS */}

                <div className="barber-section-heading">
                  <div>
                    <h2>Today's Appointments</h2>
                    <p>Your confirmed appointments for today.</p>
                  </div>

                  <span className="today-appointments-count">
                    {todayAppointments.length} Appointments
                  </span>
                </div>

                {todayAppointments.length === 0 ? (
                  <div className="today-appointments-empty">
                    <h3>No appointments scheduled for today</h3>
                    <p>Your schedule is currently clear.</p>
                  </div>
                ) : (
                  <div className="today-appointments-list">
                    {todayAppointments.map((booking) => (
                      <article
                        className="today-appointment-card"
                        key={booking.booking_id}
                      >
                        <div className="today-appointment-time">
                          <strong>
                            {formatTime(booking.appointment_start)}
                          </strong>
                          <span>
                            {formatTime(booking.appointment_end)}
                          </span>
                        </div>

                        <div className="today-appointment-details">
                          <h3>{booking.customer_name}</h3>
                          <p>{booking.service_name}</p>
                        </div>

                        <span className="barber-status confirmed">
                          Confirmed
                        </span>
                      </article>
                    ))}
                  </div>
                               )}

                </>
              )}

              <div className="barber-section-heading">
                <div>
                  <h2>Booking Management</h2>
                  <p>Choose a section to manage your appointments.</p>
                </div>
              </div>

              <div className="barber-quick-actions">
                <button type="button" onClick={() => setActiveTab('requests')}>
                  <span>◷</span>
                  <strong>Review Requests</strong>
                  <small>{pendingBookings.length} pending requests</small>
                  <b>→</b>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('appointments')}
                >
                  <span>▣</span>
                  <strong>My Appointments</strong>
                  <small>{upcomingBookings.length} upcoming appointments</small>
                  <b>→</b>
                </button>
              </div>
            </>
          )}

          {activeTab !== 'overview' && activeTab !== 'notifications' && (
            <>
              <div className="barber-section-heading">
                <div>
                  <h2>
                    {activeTab === 'requests' && 'Customer Requests'}
                    {activeTab === 'appointments' && 'Upcoming Appointments'}
                    {activeTab === 'completed' && 'Appointment History'}
                  </h2>
                  <p>Bookings assigned to your barber account.</p>
                </div>

                <button
                  type="button"
                  className="barber-refresh-button"
                  onClick={loadBookings}
                >
                  ↻ Refresh
                </button>
              </div>

              {/* Booking action feedback message */}
              {actionMessage && (
                <div className="barber-action-message">
                  {actionMessage}
                </div>
              )}

              {isLoading ? (
                <div className="barber-empty-state">
                  <h2>Loading bookings...</h2>
                  <p>Please wait while we retrieve your appointments.</p>
                </div>
              ) : errorMessage ? (
                <div className="barber-empty-state">
                  <h2>Could not load bookings</h2>
                  <p>{errorMessage}</p>
                  <button
                    type="button"
                    className="barber-refresh-button"
                    onClick={loadBookings}
                  >
                    Try again
                  </button>
                </div>
              ) : displayedBookings.length === 0 ? (
                <div className="barber-empty-state">
                  <span>✂</span>
                  <h2>No bookings found</h2>
                  <p>There are currently no bookings in this section.</p>
                </div>
              ) : (
                <div className="barber-booking-list">
                  {displayedBookings.map((booking) => (
                    <article
                      className="barber-booking-card"
                      key={booking.booking_id}
                    >
                      <div className="barber-booking-header">
                        <div>
                          <span className="barber-booking-reference">
                            BOOKING #{booking.booking_id.slice(0, 8)}
                          </span>
                          <h3>{booking.customer_name}</h3>
                        </div>

                        <span className={`barber-status ${booking.status}`}>
                          {booking.status.replace('_', ' ')}
                        </span>
                      </div>

                      <div className="barber-booking-details">
                        <p>
                          <strong>Service:</strong> {booking.service_name}
                        </p>

                        <p>
                          <strong>Price:</strong>{' '}
                          {formatPrice(Number(booking.service_price))}
                        </p>

                        <p>
                          <strong>Date:</strong>{' '}
                          {formatDate(booking.appointment_start)}
                        </p>

                        <p>
                          <strong>Time:</strong>{' '}
                          {formatTime(booking.appointment_start)}
                          {' – '}
                          {formatTime(booking.appointment_end)}
                        </p>

                        {booking.customer_notes && (
                          <p>
                            <strong>Customer notes:</strong>{' '}
                            {booking.customer_notes}
                          </p>
                        )}
                      </div>

                      {/* Confirm and reject pending bookings */}
                      {booking.status === 'pending' && (
                        <div className="barber-booking-actions">
                          <button
                            type="button"
                            disabled={
                              updatingBookingId === booking.booking_id
                            }
                            onClick={() =>
                              updateBookingStatus(
                                booking.booking_id,
                                'confirmed'
                              )
                            }
                          >
                            {updatingBookingId === booking.booking_id
                              ? 'Updating...'
                              : 'Confirm Booking'}
                          </button>

                          <button
                            type="button"
                            disabled={
                              updatingBookingId === booking.booking_id
                            }
                            onClick={() =>
                              updateBookingStatus(
                                booking.booking_id,
                                'rejected'
                              )
                            }
                          >
                            {updatingBookingId === booking.booking_id
                              ? 'Updating...'
                              : 'Reject Booking'}
                          </button>
                        </div>
                      )}


                      {/* Complete confirmed appointments */}
                      {booking.status === 'confirmed' && (
                        <div className="barber-booking-actions">
                          <button
                            type="button"
                            className="complete-appointment-button"
                            disabled={
                              updatingBookingId === booking.booking_id
                            }
                            onClick={() =>
                              updateBookingStatus(
                                booking.booking_id,
                                'completed'
                              )
                            }
                          >
                            {updatingBookingId === booking.booking_id
                              ? 'Updating...'
                              : 'Complete Appointment'}
                          </button>
                        </div>
                      )}


                    </article>
                  ))}
                </div>
              )}
            </>
          )}


          {activeTab === 'notifications' && (
            <div className="barber-notifications">
          <div className="barber-page-heading">
              <div>
                <h1>Notifications</h1>
                <p>Stay updated on your booking activity.</p>
              </div>

              <div className="barber-notification-actions">
                <span className="barber-notification-count">
                  {unreadNotificationCount} unread
                </span>

                <button
                  type="button"
                  className="barber-refresh-notifications"
                  onClick={loadNotifications}
                  disabled={isLoadingNotifications}
                >
                  <FontAwesomeIcon icon={faBell} />
                  {isLoadingNotifications ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>
            </div>

              {isLoadingNotifications ? (
                <div className="barber-empty-state">
                  Loading notifications...
                </div>
              ) : notificationError ? (
                <div className="barber-empty-state">
                  {notificationError}
                </div>
              ) : notifications.length === 0 ? (
                <div className="barber-empty-state">
                  <h3>No notifications yet</h3>
                  <p>New booking notifications will appear here.</p>
                </div>
              ) : (
                <div className="barber-notification-list">
                  {notifications.map((notification) => (
                    <div
                      key={notification.id}
                      className={`barber-notification-item ${
                        notification.is_read ? '' : 'unread'
                      }`}
                    >
                      <div className="barber-notification-details">
                        <h3>{notification.title}</h3>
                        <p>{notification.message}</p>
                        <span>
                          {new Date(notification.created_at).toLocaleString('en-ZA')}
                        </span>
                      </div>

                      {!notification.is_read && (
                        <button
                          className="barber-mark-read-button"
                          onClick={() => markNotificationAsRead(notification.id)}
                        >
                          Mark as read
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}



        </div>
      </section>
    </main>
  )
}

export default BarberDashboard
