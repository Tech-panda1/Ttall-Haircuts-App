
import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabaseClient'
const CustomerDashboard = lazy(() => import('./components/CustomerDashboard'))
const BarberDashboard = lazy(() => import('./components/BarberDashboard'))
const AdminDashboard = lazy(() => import('./components/AdminDashboard'))
import './App.css'

// Application pages
type Page =
  | 'login'
  | 'register'
  | 'forgot'
  | 'dashboard'
  | 'set-password'

type AccountType = 'customer' | 'barber'

function App() {
  const [page, setPage] = useState<Page>('login')
  const [accountType, setAccountType] = useState<AccountType>('customer')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Staff invitation password setup
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [isSavingPassword, setIsSavingPassword] = useState(false)

  // Logged-in user information
  const [userName, setUserName] = useState('')
  const [userRole, setUserRole] = useState<'customer' | 'barber' | 'admin' | ''>('')
  const [isManager, setIsManager] = useState(false)
  const [activeDashboard, setActiveDashboard] = useState<'manager' | 'barber'>('manager')

  const isCustomer = accountType === 'customer'

  // Check the user's authentication session
  useEffect(() => {
    const hashParams = new URLSearchParams(
      window.location.hash.replace(/^#/, '')
    )

    const searchParams = new URLSearchParams(window.location.search)

    const callbackType =
      hashParams.get('type') || searchParams.get('type')

    const isInviteCallback =
      callbackType === 'invite' || callbackType === 'recovery'

    // Load the user's profile
    const loadCustomerProfile = async (userId: string) => {
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, role, is_manager')
        .eq('id', userId)
        .single()

      if (error) {
        console.error('Profile loading error:', error.message)
        return
      }

      setUserName(data.full_name)
      setUserRole(data.role)
      setIsManager(data.is_manager)

      // Restore dashboard after page refresh
      setPage('dashboard')

      console.log('Profile loaded:', data.full_name, data.role)
    }

    // Check existing authentication session
    const checkSession = async () => {
      const { data, error } = await supabase.auth.getSession()

      if (error) {
        console.error('Session error:', error.message)
        return
      }

      if (data.session) {
        console.log('Supabase session exists:', !!data.session)
        console.log('Authenticated email:', data.session.user.email)

        if (isInviteCallback) {
          setPage('set-password')
          return
        }

        await loadCustomerProfile(data.session.user.id)
      }
    }

    void checkSession()

    // Listen for authentication changes
    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session) {
          if (isInviteCallback) {
            setPage('set-password')
            return
          }

          void loadCustomerProfile(session.user.id)
        } else {
          setUserName('')
          setUserRole('')
          setIsManager(false)
          setPage('login')
        }
      }
    )

    return () => {
      authListener.subscription.unsubscribe()
    }
  }, [])

  // Handle login, registration and password recovery
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const form = event.currentTarget

    // CUSTOMER REGISTRATION
    if (page === 'register') {
      const fullName = form.querySelector<HTMLInputElement>('#full-name')?.value.trim()
      const email = form.querySelector<HTMLInputElement>('#register-email')?.value.trim()
      const phone = form.querySelector<HTMLInputElement>('#phone')?.value.trim()
      const password = form.querySelector<HTMLInputElement>('#new-password')?.value
      const confirm = form.querySelector<HTMLInputElement>('#confirm-password')?.value

      if (!fullName || !email || !phone || !password) {
        alert('Please complete all registration fields.')
        return
      }

      if (password !== confirm) {
        alert('Your passwords do not match.')
        return
      }

      try {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              phone,
            },
          },
        })

        if (error) {
          alert(error.message)
          return
        }

        if (data.user) {
          alert(
            data.session
              ? 'Your T-Tall Haircuts account has been created successfully!'
              : 'Registration successful! Please check your email to confirm your account before logging in.'
          )

          form.reset()
          setPage('login')
        }
      } catch (error) {
        console.error('Registration error:', error)
        alert('Something went wrong. Please try again.')
      }

      return
    }

    // FORGOT PASSWORD
    if (page === 'forgot') {
      alert('Password recovery will be connected to Supabase.')
      return
    }

    // CUSTOMER / BARBER / ADMIN LOGIN
    const email = form.querySelector<HTMLInputElement>('#email')?.value.trim()
    const password = form.querySelector<HTMLInputElement>('#password')?.value

    if (!email || !password) {
      alert('Please enter your email and password.')
      return
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        alert(error.message)
        return
      }

      if (data.user) {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('full_name, role, is_manager')
          .eq('id', data.user.id)
          .single()

        if (profileError) {
          alert('Login successful, but we could not load your profile.')
          console.error(profileError.message)
          return
        }

        if (
          profile.role !== 'customer' &&
          profile.role !== 'barber' &&
          profile.role !== 'admin'
        ) {
          alert('This account does not have permission to access the dashboard.')
          await supabase.auth.signOut()
          return
        }

        setUserName(profile.full_name)
        setUserRole(profile.role)
        setIsManager(profile.is_manager)
        setPage('dashboard')
      }
    } catch (error) {
      console.error('Login error:', error)
      alert('Something went wrong. Please try again.')
    }
  }

  // Handle staff invitation password setup
  const handleSetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (newPassword.length < 8) {
      alert('Your password must contain at least 8 characters.')
      return
    }

    if (newPassword !== confirmNewPassword) {
      alert('Your passwords do not match.')
      return
    }

    setIsSavingPassword(true)

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    })

    setIsSavingPassword(false)

    if (error) {
      alert(`Password update failed: ${error.message}`)
      return
    }

    alert('Your password has been created successfully. Please log in.')

    await supabase.auth.signOut()

    setNewPassword('')
    setConfirmNewPassword('')
    setPage('login')
  }



// CUSTOMER / BARBER / ADMIN DASHBOARDS
if (page === 'dashboard') {
  return (
    <Suspense fallback={<p>Loading dashboard...</p>}>
      {userRole === 'admin' ||
      (isManager && activeDashboard === 'manager') ? (
        <AdminDashboard
          userName={userName}
          onSwitchToBarber={() => setActiveDashboard('barber')}
        />
      ) : userRole === 'barber' ? (
        <BarberDashboard
          onSwitchToManager={
            isManager ? () => setActiveDashboard('manager') : undefined
          }
        />
      ) : (
        <CustomerDashboard userName={userName} />
      )}
    </Suspense>
  )
}



  // LOGIN AND REGISTRATION INTERFACE
  return (
    <main className="login-page">

      {/* BRANDING AND PHOTOGRAPH SECTION */}
      <section className="login-visual">
        <div className="brand">
          <img
            src="/images/ttall.png"
            alt="T-Tall Haircuts"
            className="brand-logo"
          />
        </div>

        <div className="hero-content">
          <span className="hero-tag">PREMIUM BARBER EXPERIENCE</span>
          <h2>
            ONLY AIMING<br />
            THE BEST<br />
            <span>FOR YOUR HEADS.</span>
          </h2>
          <p>Look sharp. Feel confident. Be yourself.</p>
        </div>

        <div className="visual-footer">
          <span>PRECISION • STYLE • EXCELLENCE</span>
          <span>EST. T-TALL HAIRCUTS</span>
        </div>
      </section>

      {/* FORM SECTION */}
      <section className="login-panel">
        <div className="login-content">

          {/* LOGIN PAGE */}
          {page === 'login' && (
            <>
              <div className="welcome-text">
                <span className="eyebrow">WELCOME BACK</span>
                <h2>{isCustomer ? 'Welcome' : 'Welcome Barber'}</h2>
                <p>
                  {isCustomer
                    ? 'Login to continue your booking experience.'
                    : 'Login to manage your appointments and clients.'}
                </p>
              </div>

              <div className="account-switch">
                <button
                  type="button"
                  className={isCustomer ? 'active' : ''}
                  onClick={() => setAccountType('customer')}
                >
                  Customer
                </button>

                <button
                  type="button"
                  className={!isCustomer ? 'active' : ''}
                  onClick={() => setAccountType('barber')}
                >
                  Barber / Admin
                </button>
              </div>

              <form onSubmit={handleSubmit}>
                <label htmlFor="email">EMAIL ADDRESS</label>
                <input
                  id="email"
                  type="email"
                  placeholder="Enter your email address"
                  autoComplete="email"
                  required
                />

                <div className="password-heading">
                  <label htmlFor="password">PASSWORD</label>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setPage('forgot')}
                  >
                    Forgot password?
                  </button>
                </div>

                <div className="password-input">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                  />

                  <button
                    type="button"
                    className="show-password"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? 'HIDE' : 'SHOW'}
                  </button>
                </div>

                <button type="submit" className="login-button">
                  LOGIN <span>→</span>
                </button>
              </form>

              {isCustomer && (
                <p className="signup-text">
                  Don't have an account?{' '}
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setPage('register')}
                  >
                    Sign up
                  </button>
                </p>
              )}

              <div className="login-help">
                <div className="help-icon">✂</div>

                <div>
                  <strong>
                    {isCustomer
                      ? 'Are you a barber or admin?'
                      : 'Need customer access?'}
                  </strong>

                  <p>
                    {isCustomer
                      ? 'Access your professional dashboard.'
                      : 'Return to the customer login.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setAccountType(isCustomer ? 'barber' : 'customer')}
                >
                  →
                </button>
              </div>
            </>
          )}

          {/* CUSTOMER REGISTRATION PAGE */}
          {page === 'register' && (
            <>
              <div className="welcome-text">
                <span className="eyebrow">JOIN THE T-TALL EXPERIENCE</span>
                <h2>Create Account</h2>
                <p>Create your customer account and start booking haircuts.</p>
              </div>

              <form onSubmit={handleSubmit}>
                <label htmlFor="full-name">FULL NAME</label>
                <input
                  id="full-name"
                  type="text"
                  placeholder="Enter your full name"
                  autoComplete="name"
                  required
                />

                <label htmlFor="register-email">EMAIL ADDRESS</label>
                <input
                  id="register-email"
                  type="email"
                  placeholder="Enter your email address"
                  autoComplete="email"
                  required
                />

                <label htmlFor="phone">PHONE NUMBER</label>
                <input
                  id="phone"
                  type="tel"
                  placeholder="e.g. 071 234 5678"
                  autoComplete="tel"
                  required
                />

                <label htmlFor="new-password">CREATE PASSWORD</label>
                <div className="password-input">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Create a password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />

                  <button
                    type="button"
                    className="show-password"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? 'HIDE' : 'SHOW'}
                  </button>
                </div>

                <label htmlFor="confirm-password">CONFIRM PASSWORD</label>
                <div className="password-input">
                  <input
                    id="confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Confirm your password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />

                  <button
                    type="button"
                    className="show-password"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? 'HIDE' : 'SHOW'}
                  </button>
                </div>

                <label className="terms-label">
                  <input type="checkbox" required />
                  <span>I agree to the Terms and Conditions.</span>
                </label>

                <button type="submit" className="login-button">
                  CREATE ACCOUNT <span>→</span>
                </button>
              </form>

              <p className="signup-text">
                Already have an account?{' '}
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setPage('login')}
                >
                  Login
                </button>
              </p>
            </>
          )}

          {/* FORGOT PASSWORD PAGE */}
          {page === 'forgot' && (
            <>
              <div className="welcome-text">
                <span className="eyebrow">ACCOUNT RECOVERY</span>
                <h2>Forgot Password?</h2>
                <p>Enter your email address to receive a password reset link.</p>
              </div>

              <form onSubmit={handleSubmit}>
                <label htmlFor="recovery-email">EMAIL ADDRESS</label>
                <input
                  id="recovery-email"
                  type="email"
                  placeholder="Enter your registered email"
                  required
                />

                <button type="submit" className="login-button">
                  SEND RESET LINK →
                </button>
              </form>

              <p className="signup-text">
                Remember your password?{' '}
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setPage('login')}
                >
                  Back to login
                </button>
              </p>
            </>
          )}

          {/* STAFF INVITATION PASSWORD SETUP PAGE */}
          {page === 'set-password' && (
            <>
              <div className="welcome-text">
                <span className="eyebrow">STAFF ACCOUNT ACTIVATION</span>
                <h2>Set Your Password</h2>
                <p>
                  Welcome to T-Tall Haircuts. Create a secure password
                  to activate your staff account.
                </p>
              </div>

              <form onSubmit={handleSetPassword}>
                <label htmlFor="invite-password">NEW PASSWORD</label>

                <div className="password-input">
                  <input
                    id="invite-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Create your password"
                    autoComplete="new-password"
                    minLength={8}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    required
                  />

                  <button
                    type="button"
                    className="show-password"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? 'HIDE' : 'SHOW'}
                  </button>
                </div>

                <label htmlFor="confirm-invite-password">
                  CONFIRM NEW PASSWORD
                </label>

                <div className="password-input">
                  <input
                    id="confirm-invite-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Confirm your password"
                    autoComplete="new-password"
                    minLength={8}
                    value={confirmNewPassword}
                    onChange={(event) => setConfirmNewPassword(event.target.value)}
                    required
                  />

                  <button
                    type="button"
                    className="show-password"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? 'HIDE' : 'SHOW'}
                  </button>
                </div>

                <button
                  type="submit"
                  className="login-button"
                  disabled={isSavingPassword}
                >
                  {isSavingPassword
                    ? 'SAVING PASSWORD...'
                    : 'ACTIVATE ACCOUNT →'}
                </button>
              </form>

              <p className="signup-text">
                Your staff account is protected by your personal password.
              </p>
            </>
          )}

          <p className="copyright">
            © 2027 T-Tall Haircuts. All rights reserved.
          </p>
        </div>
      </section>
    </main>
  )
}

export default App
