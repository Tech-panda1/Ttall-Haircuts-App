
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import './CustomerProfile.css'

type CustomerProfileData = {
  full_name: string
  phone: string | null
  avatar_url: string | null
}

function CustomerProfile() {
  const [profile, setProfile] = useState<CustomerProfileData>({
    full_name: '',
    phone: '',
    avatar_url: '',
  })

  const [email, setEmail] = useState('')
  const [isLoading, setIsLoading] = useState(true)
const [avatarUrl, setAvatarUrl] = useState('')
const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)
const [avatarMessage, setAvatarMessage] = useState('')
const [avatarError, setAvatarError] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

const [currentPassword, setCurrentPassword] = useState('')
const [newPassword, setNewPassword] = useState('')
const [confirmPassword, setConfirmPassword] = useState('')
const [showPasswordSection, setShowPasswordSection] = useState(false)
const [isChangingPassword, setIsChangingPassword] = useState(false)
const [passwordMessage, setPasswordMessage] = useState('')
const [passwordError, setPasswordError] = useState('')


  // Load the currently logged-in customer's profile.
  useEffect(() => {
    const loadProfile = async () => {
      setIsLoading(true)
      setErrorMessage('')

      const { data: userData, error: userError } =
        await supabase.auth.getUser()

      if (userError || !userData.user) {
        setErrorMessage('We could not identify your account. Please log in again.')
        setIsLoading(false)
        return
      }

      setEmail(userData.user.email || '')

      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, phone, avatar_url')
        .eq('id', userData.user.id)
        .single()

      if (error) {
        console.error('Profile loading error:', error.message)
        setErrorMessage('We could not load your profile.')
      } else {
        setProfile({
            full_name: data.full_name || '',
            phone: data.phone || '',
            avatar_url: data.avatar_url || null,
            })

            // Load the customer's saved profile photo.
            if (data.avatar_url) {
            const { data: imageData } = await supabase.storage
                .from('customer-avatars')
                .createSignedUrl(data.avatar_url, 3600)

            if (imageData?.signedUrl) {
                setAvatarUrl(imageData.signedUrl)
            }
            }
      }

      setIsLoading(false)
    }

    void loadProfile()
  }, [])

  // Save the customer's updated profile.
  const handleSaveProfile = async () => {
    setMessage('')
    setErrorMessage('')

    if (!profile.full_name.trim()) {
      setErrorMessage('Please enter your full name.')
      return
    }

    setIsSaving(true)

    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      setErrorMessage('Your session has expired. Please log in again.')
      setIsSaving(false)
      return
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: profile.full_name.trim(),
        phone: profile.phone?.trim() || null,
      })
      .eq('id', userData.user.id)

    if (error) {
      console.error('Profile update error:', error.message)
      setErrorMessage('We could not save your changes. Please try again.')
    } else {
      setMessage('Your profile has been updated successfully!')
      setIsEditing(false)
    }

    setIsSaving(false)
  }



  // Change the customer's login password.
  const handleChangePassword = async () => {
    setPasswordMessage('')
    setPasswordError('')

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Please complete all password fields.')
      return
    }

    if (newPassword.length < 8) {
      setPasswordError('Your new password must contain at least 8 characters.')
      return
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Your new passwords do not match.')
      return
    }

    if (currentPassword === newPassword) {
      setPasswordError('Your new password must be different from your current password.')
      return
    }

    setIsChangingPassword(true)

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser()

      if (userError || !userData.user?.email) {
        setPasswordError('Unable to identify your account. Please log in again.')
        return
      }

      // Verify the current password.
      const { error: verifyError } =
        await supabase.auth.signInWithPassword({
          email: userData.user.email,
          password: currentPassword,
        })

      if (verifyError) {
        setPasswordError('Your current password is incorrect.')
        return
      }

      // Update the password in Supabase Auth.
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      })

      if (updateError) {
        setPasswordError(updateError.message)
        return
      }

      setPasswordMessage('Your password has been changed successfully!')

      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setShowPasswordSection(false)
    } catch (error) {
      console.error('Password change error:', error)
      setPasswordError('Something went wrong. Please try again.')
    } finally {
      setIsChangingPassword(false)
    }
  }



  // Upload or replace the customer's profile photo.
  const handleAvatarUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]

    if (!file) return

    setAvatarMessage('')
    setAvatarError('')

    if (!file.type.startsWith('image/')) {
      setAvatarError('Please select a valid image file.')
      event.target.value = ''
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setAvatarError('Your photo must be smaller than 5 MB.')
      event.target.value = ''
      return
    }

    setIsUploadingAvatar(true)

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser()

      if (userError || !userData.user) {
        setAvatarError('Please log in again before uploading a photo.')
        return
      }

      const userId = userData.user.id
      const filePath = `${userId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '-')}`

      const { error: uploadError } = await supabase.storage
        .from('customer-avatars')
        .upload(filePath, file, {
          upsert: false,
          contentType: file.type,
        })

      if (uploadError) {
        throw uploadError
      }

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: filePath })
        .eq('id', userId)

      if (updateError) {
        await supabase.storage
          .from('customer-avatars')
          .remove([filePath])

        throw updateError
      }

      const { data: imageData, error: imageError } =
        await supabase.storage
          .from('customer-avatars')
          .createSignedUrl(filePath, 3600)

      if (imageError || !imageData?.signedUrl) {
        throw imageError || new Error('Could not display your uploaded photo.')
      }

      setAvatarUrl(imageData.signedUrl)

      setProfile((previous) => ({
        ...previous,
        avatar_url: filePath,
      }))

      setAvatarMessage('Your profile photo has been updated successfully!')
    } catch (error) {
      console.error('Profile photo upload error:', error)
      setAvatarError('We could not upload your photo. Please try again.')
    } finally {
      setIsUploadingAvatar(false)
      event.target.value = ''
    }
  }



  if (isLoading) {
    return (
      <section className="customer-profile">
        <p>Loading your profile...</p>
      </section>
    )
  }

  return (
    <section className="customer-profile">
      <div className="profile-heading">
        <span>YOUR ACCOUNT</span>
        <h2>My Profile</h2>
        <p>Manage your personal information.</p>
      </div>

      {errorMessage && (
        <p className="profile-error" role="alert">
          {errorMessage}
        </p>
      )}

      {message && (
        <p className="profile-success" role="status">
          {message}
        </p>
      )}

      <div className="profile-card">
       <div className="profile-avatar-section">
        <div className="profile-avatar">
            {avatarUrl ? (
            <img src={avatarUrl} alt="Your profile" />
            ) : (
            profile.full_name.charAt(0).toUpperCase() || 'C'
            )}
        </div>

        <label
            htmlFor="profile-avatar-upload"
            className="profile-avatar-upload-button"
        >
            {isUploadingAvatar ? 'UPLOADING...' : 'CHANGE PROFILE PHOTO'}
        </label>

        <input
            id="profile-avatar-upload"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleAvatarUpload}
            disabled={isUploadingAvatar}
            hidden
        />

        {avatarError && (
            <p className="profile-error" role="alert">{avatarError}</p>
        )}

        {avatarMessage && (
            <p className="profile-success" role="status">{avatarMessage}</p>
        )}

        <p className="profile-avatar-hint">
            JPG, PNG or WEBP. Maximum 5 MB.
        </p>
        </div>

        <div className="profile-field">
          <label htmlFor="profile-name">FULL NAME</label>
          <input
            id="profile-name"
            type="text"
            value={profile.full_name}
            disabled={!isEditing}
            onChange={(event) =>
              setProfile({ ...profile, full_name: event.target.value })
            }
          />
        </div>

        <div className="profile-field">
          <label htmlFor="profile-email">EMAIL ADDRESS</label>
          <input
            id="profile-email"
            type="email"
            value={email}
            disabled
          />
        </div>

        <div className="profile-field">
          <label htmlFor="profile-phone">PHONE NUMBER</label>
          <input
            id="profile-phone"
            type="tel"
            value={profile.phone || ''}
            disabled={!isEditing}
            placeholder="Enter your phone number"
            onChange={(event) =>
              setProfile({ ...profile, phone: event.target.value })
            }
          />
        </div>

        <div className="profile-actions">
          {isEditing ? (
            <>
              <button
                type="button"
                className="profile-save-button"
                disabled={isSaving}
                onClick={handleSaveProfile}
              >
                {isSaving ? 'SAVING...' : 'SAVE CHANGES'}
              </button>

              <button
                type="button"
                className="profile-cancel-button"
                disabled={isSaving}
                onClick={() => {
                  setIsEditing(false)
                  setMessage('')
                  setErrorMessage('')
                }}
              >
                CANCEL
              </button>
            </>
          ) : (
            <button
              type="button"
              className="profile-edit-button"
              onClick={() => {
                setIsEditing(true)
                setMessage('')
                setErrorMessage('')
              }}
            >
              EDIT PROFILE
            </button>
          )}
        </div>




      </div>

      {/* CHANGE PASSWORD SECTION */}
      <div className="profile-password-card">
        <div className="profile-password-heading">
          <div>
            <span>ACCOUNT SECURITY</span>
            <h3>Change Password</h3>
            <p>Keep your account secure with a new password.</p>
          </div>

          <button
            type="button"
            className="profile-edit-button"
            onClick={() => {
              setShowPasswordSection(!showPasswordSection)
              setPasswordMessage('')
              setPasswordError('')
            }}
          >
            {showPasswordSection ? 'CANCEL' : 'CHANGE PASSWORD'}
          </button>
        </div>

        {showPasswordSection && (
          <div className="profile-password-form">
            <div className="profile-field">
              <label htmlFor="current-password">CURRENT PASSWORD</label>
              <input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(event) =>
                  setCurrentPassword(event.target.value)
                }
                placeholder="Enter current password"
              />
            </div>

            <div className="profile-field">
              <label htmlFor="new-password">NEW PASSWORD</label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(event) =>
                  setNewPassword(event.target.value)
                }
                placeholder="Enter new password"
              />
            </div>

            <div className="profile-field">
              <label htmlFor="confirm-new-password">
                CONFIRM NEW PASSWORD
              </label>
              <input
                id="confirm-new-password"
                type="password"
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(event.target.value)
                }
                placeholder="Confirm new password"
              />
            </div>

            {passwordError && (
              <p className="profile-error" role="alert">
                {passwordError}
              </p>
            )}

            {passwordMessage && (
              <p className="profile-success" role="status">
                {passwordMessage}
              </p>
            )}

            <button
              type="button"
              className="profile-save-button"
              disabled={isChangingPassword}
              onClick={handleChangePassword}
            >
              {isChangingPassword
                ? 'UPDATING PASSWORD...'
                : 'UPDATE PASSWORD'}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}


export default CustomerProfile
