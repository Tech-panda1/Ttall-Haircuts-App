
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import './Notifications.css'

type Notification = {
  id: string
  user_id: string
  booking_id: string | null
  title: string
  message: string
  is_read: boolean
  created_at: string
}

function Notifications() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true
    let channel: ReturnType<typeof supabase.channel> | null = null

    const loadNotifications = async () => {
      const { data: userData, error: userError } =
        await supabase.auth.getUser()

      if (userError || !userData.user) {
        if (isMounted) {
          setErrorMessage('Please log in to view your notifications.')
          setIsLoading(false)
        }
        return
      }

      const userId = userData.user.id

      const { data, error } = await supabase
        .from('notifications')
        .select('id, user_id, booking_id, title, message, is_read, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Notifications loading error:', error.message)

        if (isMounted) {
          setErrorMessage('We could not load your notifications.')
          setIsLoading(false)
        }
        return
      }

      if (!isMounted) return

      setNotifications(data ?? [])
      setIsLoading(false)

      channel = supabase
        .channel(`customer-notifications-${userId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${userId}`,
          },
          () => {
            void refreshNotifications(userId)
          }
        )
        .subscribe()
    }

    const refreshNotifications = async (userId: string) => {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, user_id, booking_id, title, message, is_read, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })

      if (!error && isMounted) {
        setNotifications(data ?? [])
      }
    }

    void loadNotifications()

    return () => {
      isMounted = false

      if (channel) {
        void supabase.removeChannel(channel)
      }
    }
  }, [])

  const markAsRead = async (notificationId: string) => {
    setUpdatingId(notificationId)
    setErrorMessage('')

    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)

    if (error) {
      console.error('Notification update error:', error.message)
      setErrorMessage('We could not update this notification.')
    } else {
      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification
        )
      )
    }

    setUpdatingId(null)
  }

  const markAllAsRead = async () => {
    const unreadIds = notifications
      .filter((notification) => !notification.is_read)
      .map((notification) => notification.id)

    if (unreadIds.length === 0) return

    setUpdatingId('all')
    setErrorMessage('')

    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .in('id', unreadIds)

    if (error) {
      console.error('Mark all notifications error:', error.message)
      setErrorMessage('We could not update your notifications.')
    } else {
      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
        }))
      )
    }

    setUpdatingId(null)
  }

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read
  ).length

  const formatNotificationDate = (date: string) =>
    new Intl.DateTimeFormat('en-ZA', {
      timeZone: 'Africa/Johannesburg',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(date))

  return (
    <section className="notifications-section">
      <div className="notifications-heading">
        <div>
          <span>STAY UP TO DATE</span>
          <h2>Notifications</h2>
          <p>Your latest booking updates and messages.</p>
        </div>

        <div className="notifications-unread-count">
          {unreadCount} unread
        </div>
      </div>

      {errorMessage && (
        <p className="notifications-error" role="alert">
          {errorMessage}
        </p>
      )}

      {!isLoading && !errorMessage && unreadCount > 0 && (
        <button
          type="button"
          className="notifications-mark-all"
          onClick={markAllAsRead}
          disabled={updatingId !== null}
        >
          {updatingId === 'all' ? 'UPDATING...' : 'MARK ALL AS READ'}
        </button>
      )}

      {isLoading ? (
        <p className="notifications-empty">Loading notifications...</p>
      ) : notifications.length === 0 && !errorMessage ? (
        <div className="notifications-empty">
          <span>♧</span>
          <h3>You're all caught up!</h3>
          <p>Your booking notifications will appear here.</p>
        </div>
      ) : (
        <div className="notifications-list">
          {notifications.map((notification) => (
            <article
              className={`notification-card ${
                notification.is_read ? 'read' : 'unread'
              }`}
              key={notification.id}
            >
              <div className="notification-icon">✂</div>

              <div className="notification-content">
                <div className="notification-title-row">
                  <h3>{notification.title}</h3>

                  {!notification.is_read && (
                    <span className="notification-new">NEW</span>
                  )}
                </div>

                <p>{notification.message}</p>

                <span className="notification-date">
                  {formatNotificationDate(notification.created_at)}
                </span>

                {!notification.is_read && (
                  <button
                    type="button"
                    className="notification-read-button"
                    onClick={() => void markAsRead(notification.id)}
                    disabled={updatingId !== null}
                  >
                    {updatingId === notification.id
                      ? 'UPDATING...'
                      : 'MARK AS READ'}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default Notifications
