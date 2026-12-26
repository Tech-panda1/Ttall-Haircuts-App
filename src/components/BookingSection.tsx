
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import './BookingSection.css'
import CustomDropdown from './CustomDropdown'

type Service = {
  id: string
  name: string
  description: string | null
  price: number
  duration_minutes: number
}

type Barber = {
  id: string
  display_name: string
  bio: string | null
  avatar_url: string | null
}

type AvailableSlot = {
  appointment_start: string
}

function BookingSection() {
  const [services, setServices] = useState<Service[]>([])
  const [barbers, setBarbers] = useState<Barber[]>([])

  const [selectedService, setSelectedService] = useState('')
  const [selectedBarber, setSelectedBarber] = useState('')
  const [appointmentDate, setAppointmentDate] = useState('')
  const [selectedTime, setSelectedTime] = useState('')
  const [customerNotes, setCustomerNotes] = useState('')

  const [availableSlots, setAvailableSlots] = useState<string[]>([])

  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingSlots, setIsLoadingSlots] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [errorMessage, setErrorMessage] = useState('')
  const [availabilityError, setAvailabilityError] = useState('')
  const [bookingMessage, setBookingMessage] = useState('')
  const [showSuccessPopup, setShowSuccessPopup] = useState(false)

  // Load active services and barbers.
  useEffect(() => {
    const loadBookingOptions = async () => {
      setIsLoading(true)
      setErrorMessage('')

      const [servicesResult, barbersResult] = await Promise.all([
        supabase
          .from('services')
          .select('id, name, description, price, duration_minutes')
          .eq('is_active', true)
          .order('name'),

        supabase
          .from('barbers')
          .select('id, display_name, bio, avatar_url')
          .eq('is_active', true)
          .order('display_name'),
      ])

      if (servicesResult.error) {
        console.error('Services loading error:', servicesResult.error.message)
        setErrorMessage('We could not load the available services.')
      } else if (barbersResult.error) {
        console.error('Barbers loading error:', barbersResult.error.message)
        setErrorMessage('We could not load the available barbers.')
      } else {
        setServices(servicesResult.data ?? [])
        setBarbers(barbersResult.data ?? [])
      }

      setIsLoading(false)
    }

    void loadBookingOptions()
  }, [])

  // Load available appointment times.
  useEffect(() => {
    let cancelled = false

    const loadAvailableSlots = async () => {
      setAvailableSlots([])
      setSelectedTime('')
      setAvailabilityError('')
      setBookingMessage('')

      if (!selectedService || !selectedBarber || !appointmentDate) {
        setIsLoadingSlots(false)
        return
      }

      setIsLoadingSlots(true)

      const { data, error } = await supabase.rpc(
        'get_available_booking_slots',
        {
          p_barber_id: selectedBarber,
          p_service_id: selectedService,
          p_date: appointmentDate,
        }
      )

      if (cancelled) return

      if (error) {
        console.error('Availability loading error:', error.message)
        setAvailabilityError(
          'We could not load appointment times. Please try again.'
        )
      } else {
        const slots = (data ?? []) as AvailableSlot[]

        const times = slots.map((slot) =>
          new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Africa/Johannesburg',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }).format(new Date(slot.appointment_start))
        )

        setAvailableSlots(times)
      }

      setIsLoadingSlots(false)
    }

    void loadAvailableSlots()

    return () => {
      cancelled = true
    }
  }, [selectedService, selectedBarber, appointmentDate])

  // Format prices in South African Rand.
  const formatPrice = (price: number) =>
    new Intl.NumberFormat('en-ZA', {
      style: 'currency',
      currency: 'ZAR',
      maximumFractionDigits: 0,
    }).format(price)

  // Get today's date in South African time.
  const minimumDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Johannesburg',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())

  const chosenService = services.find(
    (service) => service.id === selectedService
  )

  const chosenBarber = barbers.find(
    (barber) => barber.id === selectedBarber
  )

  // Submit the booking through the secure Supabase RPC.
  const handleCreateBooking = async () => {
    setBookingMessage('')

    if (
      !selectedService ||
      !selectedBarber ||
      !appointmentDate ||
      !selectedTime
    ) {
      setBookingMessage('Please complete all booking selections.')
      return
    }

    setIsSubmitting(true)

    try {
      const appointmentStart = new Date(
        `${appointmentDate}T${selectedTime}:00+02:00`
      ).toISOString()

      const { error } = await supabase.rpc(
      'create_customer_booking',
        {
          p_barber_id: selectedBarber,
          p_service_id: selectedService,
          p_appointment_start: appointmentStart,
          p_customer_notes: customerNotes.trim() || null,
        }
      )

      if (error) {
        console.error('Booking creation error:', error.message)
        setBookingMessage(error.message)
        return
      }

setShowSuccessPopup(true)

setBookingMessage('')

setSelectedTime('')
setAppointmentDate('')
setCustomerNotes('')

    } catch (error) {
      console.error('Unexpected booking error:', error)
      setBookingMessage('Something went wrong. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <section className="booking-section">
        <p className="booking-loading">Loading booking options...</p>
      </section>
    )
  }

  return (
    <section className="booking-section">
      <div className="booking-heading">
        <span>YOUR NEXT FRESH LOOK</span>
        <h2>Book an Appointment</h2>
        <p>Choose your service, barber and preferred appointment time.</p>
      </div>

      {errorMessage && (
        <p className="booking-error" role="alert">
          {errorMessage}
        </p>
      )}

      {!errorMessage && (
        <div className="booking-form">

          {/* SERVICE SELECTION */}
          <div className="booking-field">
            <label htmlFor="booking-service">
              SELECT YOUR SERVICE
            </label>

            <CustomDropdown
                value={selectedService}
                placeholder="Choose a service"
                onChange={setSelectedService}
                options={services.map((service) => ({
                    value: service.id,
                    label: `${service.name} — ${formatPrice(service.price)}`,
                }))}
                />
          </div>

          {chosenService && (
            <div className="booking-selection-info">
              <strong>{chosenService.name}</strong>
              <span>{formatPrice(chosenService.price)}</span>
              <span>{chosenService.duration_minutes} minutes</span>
            </div>
          )}

          {/* BARBER SELECTION */}
          <div className="booking-field">
            <label htmlFor="booking-barber">
              CHOOSE YOUR BARBER
            </label>

            <CustomDropdown
                value={selectedBarber}
                placeholder="Choose a barber"
                onChange={setSelectedBarber}
                options={barbers.map((barber) => ({
                    value: barber.id,
                    label: barber.display_name,
                }))}
                />
          </div>

          {chosenBarber && (
            <div className="booking-selected-barber">
              {chosenBarber.avatar_url && (
                <img
                  src={chosenBarber.avatar_url}
                  alt={chosenBarber.display_name}
                />
              )}

              <div>
                <strong>{chosenBarber.display_name}</strong>
                <p>{chosenBarber.bio || 'T-Tall Haircuts barber'}</p>
              </div>
            </div>
          )}

          {/* DATE SELECTION */}
          <div className="booking-field">
            <label htmlFor="booking-date">
              CHOOSE YOUR DATE
            </label>

            <input
              id="booking-date"
              type="date"
              min={minimumDate}
              value={appointmentDate}
              onChange={(event) => setAppointmentDate(event.target.value)}
            />
          </div>

          {/* AVAILABLE APPOINTMENT TIMES */}
          <div className="booking-field">
            <label htmlFor="booking-time">
              CHOOSE YOUR APPOINTMENT TIME
            </label>

            {!selectedService || !selectedBarber || !appointmentDate ? (
              <p className="booking-next-step">
                Select your service, barber and date first.
              </p>
            ) : isLoadingSlots ? (
              <p>Checking available times...</p>
            ) : availabilityError ? (
              <p className="booking-error" role="alert">
                {availabilityError}
              </p>
            ) : availableSlots.length === 0 ? (
              <p className="booking-next-step">
                No available times for this date. Please choose another date.
              </p>
            ) : (
            <CustomDropdown
                value={selectedTime}
                placeholder="Choose an available time"
                onChange={setSelectedTime}
                options={availableSlots.map((time) => ({
                    value: time,
                    label: time,
                }))}
                />
            )}
          </div>

          {/* CUSTOMER NOTES */}
          <div className="booking-field">
            <label htmlFor="booking-notes">
              NOTES FOR YOUR BARBER (OPTIONAL)
            </label>

            <textarea
              id="booking-notes"
              value={customerNotes}
              onChange={(event) => setCustomerNotes(event.target.value)}
              placeholder="Any special instructions?"
              rows={3}
              maxLength={500}
            />
          </div>

          {/* BOOKING FEEDBACK */}
          {bookingMessage && (
            <p className="booking-next-step" role="status">
              {bookingMessage}
            </p>
          )}

          {/* CONFIRM BOOKING */}
          <button
            type="button"
            className="booking-submit-button"
            onClick={handleCreateBooking}
            disabled={
              isSubmitting ||
              !selectedService ||
              !selectedBarber ||
              !appointmentDate ||
              !selectedTime ||
              isLoadingSlots
            }
          >
            {isSubmitting
              ? 'SUBMITTING BOOKING...'
              : 'CONFIRM BOOKING →'}
          </button>

          {/* BOOKING PROGRESS */}
          <div className="booking-progress">
            <span>
              {selectedService ? '✓ Service selected' : '1. Select service'}
            </span>

            <span>
              {selectedBarber ? '✓ Barber selected' : '2. Select barber'}
            </span>

            <span>
              {appointmentDate ? '✓ Date selected' : '3. Select date'}
            </span>

            <span>
              {selectedTime ? '✓ Time selected' : '4. Select time'}
            </span>
          </div>

        </div>


      )}

      {/* SUCCESS POPUP */}
      {showSuccessPopup && (
        <div className="booking-success-overlay" role="presentation">
          <div
            className="booking-success-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-success-title"
          >
            <div className="booking-success-icon">
              <svg viewBox="0 0 52 52" aria-hidden="true">
                <path
                  className="booking-success-check"
                  d="M14 27 L22 35 L39 17"
                />
              </svg>
            </div>

            <h2 id="booking-success-title">Booking Submitted!</h2>

            <p>
              Your appointment request has been successfully submitted.
            </p>

            <div className="booking-success-next">
              <strong>What's next?</strong>
              <p>
                Your barber will review your request. You'll receive a
                notification when it's confirmed.
              </p>
            </div>

            <button
              type="button"
              className="booking-success-button"
              onClick={() => setShowSuccessPopup(false)}
            >
              Continue
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

export default BookingSection
