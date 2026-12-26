
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import BookingSection from './BookingSection'
import './CustomerDashboard.css'
import MyBookings from './MyBookings'
import Notifications from './Notifications'
import CustomerProfile from './CustomerProfile'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBell } from '@fortawesome/free-solid-svg-icons'




type Service = {
  id: string
  name: string
  description: string | null
  price: number
  duration_minutes: number
  image_url: string | null
}

type CustomerDashboardProps = {
  userName: string
}

function CustomerDashboard({ userName }: CustomerDashboardProps) {
  const [services, setServices] = useState<Service[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [showBooking, setShowBooking] = useState(false)
    const [showBookings, setShowBookings] = useState(false)
const [showNotifications, setShowNotifications] = useState(false)
const [showProfile, setShowProfile] = useState(false)
const [avatarUrl, setAvatarUrl] = useState('')
const [customerEmail, setCustomerEmail] = useState('')
 const [showAccountMenu, setShowAccountMenu] = useState(false)
 const accountMenuRef = useRef<HTMLDivElement>(null)

  // Load active services from Supabase.
  useEffect(() => {
    const loadServices = async () => {
      setIsLoading(true)
      setErrorMessage('')

      const { data, error } = await supabase
        .from('services')
        .select(
          'id, name, description, price, duration_minutes, image_url'
        )
        .eq('is_active', true)
        .order('name')

      if (error) {
        console.error('Services loading error:', error.message)
        setErrorMessage(
          'We could not load our services. Please try again.'
        )
      } else {
        setServices(data ?? [])
      }

      setIsLoading(false)
    }

    void loadServices()
  }, [])



// Load the customer's saved profile photo.
useEffect(() => {
  let isMounted = true

  const loadProfilePhoto = async () => {
    const { data: userData, error: userError } =
      await supabase.auth.getUser()

    if (userError || !userData.user) {
      console.error('User loading error:', userError?.message)
      return
    }

    if (isMounted) {
    setCustomerEmail(userData.user.email || '')
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('avatar_url')
      .eq('id', userData.user.id)
      .single()

    if (error) {
      console.error('Profile photo loading error:', error.message)
      return
    }

    if (data.avatar_url) {
      const { data: imageData, error: imageError } =
        await supabase.storage
          .from('customer-avatars')
          .createSignedUrl(data.avatar_url, 3600)

      if (imageError) {
        console.error('Photo URL error:', imageError.message)
        return
      }

      if (isMounted && imageData?.signedUrl) {
        setAvatarUrl(imageData.signedUrl)
      }
    }
  }

  void loadProfilePhoto()

  return () => {
    isMounted = false
  }
}, [])



// Close account dropdown when clicking outside or pressing Escape.
useEffect(() => {
  const handleOutsideClick = (event: MouseEvent) => {
    if (
      accountMenuRef.current &&
      !accountMenuRef.current.contains(event.target as Node)
    ) {
      setShowAccountMenu(false)
    }
  }

  const handleEscapeKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      setShowAccountMenu(false)
    }
  }

  document.addEventListener('mousedown', handleOutsideClick)
  document.addEventListener('keydown', handleEscapeKey)

  return () => {
    document.removeEventListener('mousedown', handleOutsideClick)
    document.removeEventListener('keydown', handleEscapeKey)
  }
}, [])



  // Format prices in South African Rand.
  const formatPrice = (price: number) =>
    new Intl.NumberFormat('en-ZA', {
      style: 'currency',
      currency: 'ZAR',
      maximumFractionDigits: 0,
    }).format(price)

  // Open the booking section.
  const openBooking = () => {
    setShowBooking(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }



if (showProfile) {
  return (
    <main className="customer-dashboard">
      <header className="dashboard-header">
        <div className="dashboard-greeting">
          <span>T-TALL HAIRCUTS</span>
          <h1>My Profile</h1>
          <p>Manage your personal information.</p>
        </div>

        <div className="dashboard-header-actions">
          <button
            type="button"
            onClick={() => setShowProfile(false)}
            aria-label="Back to dashboard"
          >
            ←
          </button>
        </div>
      </header>

      <CustomerProfile />
    </main>
  )
}


if (showNotifications) {
  return (
    <main className="customer-dashboard">
      <header className="dashboard-header">
        <div className="dashboard-greeting">
          <span>T-TALL HAIRCUTS</span>
          <h1>Notifications</h1>
          <p>Stay updated with your appointments.</p>
        </div>

        <div className="dashboard-header-actions">
          <button
            type="button"
            onClick={() => setShowNotifications(false)}
            aria-label="Back to dashboard"
          >
            ←
          </button>
        </div>
      </header>

      <Notifications />
    </main>
  )
}


  

if (showBookings) {
  return (
    <main className="customer-dashboard">
      <header className="dashboard-header">
        <div className="dashboard-greeting">
          <span>T-TALL HAIRCUTS</span>
          <h1>My Bookings</h1>
          <p>Manage and track your appointments.</p>
        </div>

        <div className="dashboard-header-actions">
          <button
            type="button"
            onClick={() => setShowBookings(false)}
            aria-label="Back to dashboard"
          >
            ←
          </button>
        </div>
      </header>

      <MyBookings />
    </main>
  )
}




  // Show the booking section when requested.
  if (showBooking) {
    return (
      <main className="customer-dashboard">
        <header className="dashboard-header">
          <div className="dashboard-greeting">
            <span>T-TALL HAIRCUTS</span>
            <h1>Your Appointment</h1>
            <p>Let's get you looking fresh.</p>
          </div>

          <div className="dashboard-header-actions">
            <button
              type="button"
              onClick={() => setShowBooking(false)}
              aria-label="Back to dashboard"
            >
              ←
            </button>
          </div>
        </header>

        <BookingSection />
      </main>
    )
  }

  return (
    <main className="customer-dashboard">

      {/* DASHBOARD HEADER */}
      <header className="dashboard-header">
        <div className="dashboard-greeting">
          <span>WELCOME BACK</span>
          <h1>Hello, {userName || 'Customer'}!</h1>
          <p>Ready for a fresh look?</p>
        </div>

        <div className="dashboard-header-actions">
            <button
              type="button"
              className="dashboard-bookings-button"
              onClick={() => setShowBookings(true)}
              aria-label="My Bookings"
              title="My Bookings"
          >
              BOOKINGS
          </button>

          <button
              type="button"
              className="dashboard-notification-button"
              onClick={() => setShowNotifications(true)}
              aria-label="Notifications"
              title="Notifications"
          >
              <FontAwesomeIcon icon={faBell} />
          </button>

        <div
        className="dashboard-account-menu"
        ref={accountMenuRef}
        >
        <button
            type="button"
            className="dashboard-profile-button"
            onClick={() => setShowAccountMenu(!showAccountMenu)}
            aria-label="Open account menu"
            aria-expanded={showAccountMenu}
            title="My Account"
        >
            {avatarUrl ? (
            <img
                src={avatarUrl}
                alt="Customer profile"
                className="dashboard-profile-image"
            />
            ) : (
            <span>{userName.charAt(0).toUpperCase() || 'C'}</span>
            )}
        </button>

        {showAccountMenu && (
            <div className="account-dropdown">
            <div className="account-dropdown-heading">
                <strong>{userName || 'Customer'}</strong>
                <span className="account-customer-email">
                    {customerEmail || 'Loading email...'}
                </span>
                <span>My Account</span>
             </div>

      <button
        type="button"
        onClick={() => {
          setShowProfile(true)
          setShowAccountMenu(false)
        }}
      >
        My Profile
      </button>

      <button
        type="button"
        onClick={() => {
          setShowBookings(true)
          setShowAccountMenu(false)
        }}
      >
        My Bookings
      </button>

            <button
                type="button"
                onClick={() => {
                setShowNotifications(true)
                setShowAccountMenu(false)
                }}
            >
                Notifications
            </button>

            <button
                type="button"
                onClick={() => {
                setShowProfile(true)
                setShowAccountMenu(false)
                }}
            >
                Change Password
            </button>

            <div className="account-dropdown-divider" />

            <button
                type="button"
                className="account-signout-button"
                onClick={async () => {
                    const { error } = await supabase.auth.signOut()

                    if (error) {
                    console.error('Sign out error:', error.message)
                    alert('Unable to sign out. Please try again.')
                    return
                    }

                    setShowAccountMenu(false)
                }}
                >
                Sign Out
                </button>
            </div>
        )}
        </div>

        </div>
      </header>

      {/* HERO SECTION */}
      <section className="dashboard-hero">
        <div className="dashboard-hero-content">
          <span>PREMIUM BARBER EXPERIENCE</span>

          <h2>
            ONLY AIMING
            <br />
            THE BEST
            <br />
            FOR YOUR HEADS.
          </h2>

          <p>T-Tall Haircuts — Look sharp. Feel confident.</p>

          <button
            type="button"
            className="dashboard-book-button"
            onClick={openBooking}
          >
            BOOK NOW →
          </button>
        </div>
      </section>

      {/* SERVICES SECTION */}
      <section className="dashboard-services">
        <div className="dashboard-section-heading">
          <div>
            <span>OUR SERVICES</span>
            <h2>Popular Services</h2>
          </div>

          <button
            type="button"
            className="dashboard-view-all"
            onClick={openBooking}
          >
            BOOK A SERVICE →
          </button>
        </div>

        {isLoading && <p>Loading services...</p>}

        {errorMessage && (
          <p role="alert">{errorMessage}</p>
        )}

        {!isLoading && !errorMessage && services.length === 0 && (
          <p>No services are currently available.</p>
        )}

        <div className="dashboard-service-grid">
          {services.map((service) => (
            <article
              className="dashboard-service-card"
              key={service.id}
            >
              <div className="service-card-image">
                {service.image_url ? (
                  <img
                    src={service.image_url}
                    alt={service.name}
                  />
                ) : (
                  <span>✂</span>
                )}
              </div>

              <div className="service-card-details">
                <h3>{service.name}</h3>

                <p>
                  {service.description ||
                    'Professional barber service.'}
                </p>

                <div className="service-card-footer">
                  <strong>{formatPrice(service.price)}</strong>
                  <span>{service.duration_minutes} min</span>
                </div>

                <button
                  type="button"
                  className="dashboard-service-book"
                  onClick={openBooking}
                >
                  BOOK THIS SERVICE →
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* BOOKING PROMOTION */}
      <section className="dashboard-booking-promo">
        <div>
          <span>YOUR NEXT FRESH LOOK</span>
          <h2>Ready for your next haircut?</h2>
          <p>
            Choose your favourite barber and secure your appointment.
          </p>
        </div>

        <button
          type="button"
          className="dashboard-book-button"
          onClick={openBooking}
        >
          FIND AN APPOINTMENT →
        </button>
      </section>

    </main>
  )
}

export default CustomerDashboard
