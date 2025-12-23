import { useState, useEffect, useContext, useRef } from 'react'
import { useNavigate, useLocation, Link } from "react-router-dom";
import axios from 'axios'
import { API_URL } from '@/config.js'
import UserMenu from "../Auth/UserMenu.jsx";
import { AuthContext } from '../../AuthContext'

export default function Profile() {
    const navigate = useNavigate()
    const location = useLocation()
    const { user, setUser } = useContext(AuthContext)
    const [form, setForm] = useState({
        name: '',
        email: '',
        old_password: '',
        password: '',
        password_confirmation: ''
    })
    const [errors, setErrors] = useState({})
    const [successMessage, setSuccessMessage] = useState(null)
    const [loading, setLoading] = useState(false)
    const [changePassword, setChangePassword] = useState(false)
    const hasProcessedFlash = useRef(false)

    useEffect(() => {
        if (user) {
            setForm({
                name: user.name || '',
                email: user.email || '',
                old_password: '',
                password: '',
                password_confirmation: ''
            })
        }
    }, [user])

    // Read flash message from location.state only once and clear it
    useEffect(() => {
        // Only process if we have flash state and haven't processed it yet
        if (location.state?.flash && !hasProcessedFlash.current) {
            hasProcessedFlash.current = true
            setSuccessMessage(location.state.flash)
            // Clear the state by replacing the location without state
            navigate(location.pathname, { replace: true, state: {} })
        }
    }, [location.state?.flash, navigate, location.pathname])

    const handleChange = (e) => {
        setForm({
            ...form,
            [e.target.name]: e.target.value
        })
        // Clear errors when user types
        if (errors[e.target.name]) {
            setErrors({
                ...errors,
                [e.target.name]: null
            })
        }
        // Clear success message when user types
        if (successMessage) {
            setSuccessMessage(null)
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setErrors({})
        setSuccessMessage(null)
        setLoading(true)

        try {
            const token = localStorage.getItem('token')
            const payload = {
                name: form.name,
            }

            // Check if email changed
            const emailChanged = form.email !== user.email
            if (emailChanged) {
                payload.email = form.email
            }

            // Check if password should be changed
            if (changePassword) {
                if (!form.old_password) {
                    setErrors({ old_password: ['Aktualne hasło jest wymagane.'] })
                    setLoading(false)
                    return
                }
                if (form.password) {
                    payload.old_password = form.old_password
                    payload.password = form.password
                    payload.password_confirmation = form.password_confirmation
                }
            }

            const response = await axios.patch(
                `${API_URL}/user/${user.id}`,
                payload,
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            )

            // Update user in context
            if (response.data.user) {
                setUser(response.data.user)
                // Update localStorage
                localStorage.setItem('user', JSON.stringify(response.data.user))
                
                // If email was changed, keep showing old email in form until confirmation
                // Otherwise update form with new user data
                if (!response.data.email_changed) {
                    setForm(prev => ({
                        ...prev,
                        name: response.data.user.name || prev.name,
                        email: response.data.user.email || prev.email
                    }))
                } else {
                    // Email change pending - keep old email in form
                    setForm(prev => ({
                        ...prev,
                        name: response.data.user.name || prev.name
                    }))
                }
            }

            // Show appropriate success message based on backend response
            if (response.data.email_changed) {
                setSuccessMessage('Wysłaliśmy wiadomość na stary adres e-mail. Otwórz ją i kliknij w link potwierdzający zmianę Twojego e-maila. Pozostałe dane zostały zmienione.')
            } else {
                setSuccessMessage('Twoje dane zostały zmienione.')
            }

            // Reset password fields if password was changed
            if (changePassword && form.password) {
                setForm({
                    ...form,
                    old_password: '',
                    password: '',
                    password_confirmation: ''
                })
                setChangePassword(false)
            }
        } catch (err) {
            if (err.response && err.response.status === 422) {
                const validationErrors = err.response.data.errors
                // If both password and password_confirmation have errors, show only password_confirmation
                if (validationErrors.password && validationErrors.password_confirmation) {
                    const filteredErrors = { ...validationErrors }
                    delete filteredErrors.password
                    setErrors(filteredErrors)
                } else {
                    setErrors(validationErrors)
                }
            } else if (err.response && err.response.data) {
                setErrors({ old_password: [err.response.data.message || 'Wystąpił błąd podczas aktualizacji profilu.'] })
            } else {
                setErrors({ name: ['Wystąpił błąd podczas aktualizacji profilu.'] })
            }
        } finally {
            setLoading(false)
        }
    }

    if (!user) {
        return (
            <div className="container max-width-480 mt-5">
                <p>Ładowanie...</p>
            </div>
        )
    }

    return (
        <div className="container max-width-480 mt-5">
            <div className="d-flex align-items-center justify-content-between mb-2">
                <nav aria-label="breadcrumb" className="me-3">
                    <ol className="breadcrumb mb-0 text-xs">
                        <li className="breadcrumb-item">
                            <Link to="/">Start</Link>
                        </li>
                        <li className="breadcrumb-item active" aria-current="page">
                            Mój profil
                        </li>
                    </ol>
                </nav>
                <UserMenu />
            </div>

            <h2 className="mb-4">Mój profil</h2>
            
            {successMessage && (
                <div className="alert alert-success py-2 mb-4">
                    {successMessage}
                </div>
            )}

            <form onSubmit={handleSubmit}>
                <div className="mb-3">
                    <label className="form-label">Nazwa użytkownika</label>
                    <input
                        type="text"
                        className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        required
                        disabled={loading}
                    />
                    {errors.name && (
                        <div className="text-danger small">{errors.name[0]}</div>
                    )}
                </div>

                <div className="mb-3">
                    <label className="form-label">E-mail</label>
                    <input
                        type="email"
                        className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                        name="email"
                        value={form.email}
                        onChange={handleChange}
                        required
                        disabled={loading}
                    />
                    {errors.email && (
                        <div className="text-danger small">{errors.email[0]}</div>
                    )}
                    <p className="mt-2 mb-4 text-secondary opacity-75 small">Zmiana adresu e-mail wymaga potwierdzenia w wiadomości dostarczonej na stary adres e-mail.</p>
                </div>

                <div className="mb-3">
                    <div className="form-check">
                        <input
                            className="form-check-input"
                            type="checkbox"
                            id="changePassword"
                            checked={changePassword}
                            onChange={(e) => setChangePassword(e.target.checked)}
                            disabled={loading}
                        />
                        <label className="form-check-label" htmlFor="changePassword">
                            Zmień hasło
                        </label>
                    </div>
                </div>

                {changePassword && (
                    <>
                        <div className="mb-3">
                            <label className="form-label">Aktualne hasło</label>
                            <input
                                type="password"
                                className={`form-control ${errors.old_password ? 'is-invalid' : ''}`}
                                name="old_password"
                                value={form.old_password}
                                onChange={handleChange}
                                disabled={loading}
                            />
                            {errors.old_password && (
                                <div className="text-danger small">{errors.old_password[0]}</div>
                            )}
                        </div>

                        <div className="mb-3">
                            <label className="form-label">Nowe hasło</label>
                            <input
                                type="password"
                                className={`form-control ${errors.password && !errors.password_confirmation ? 'is-invalid' : ''}`}
                                name="password"
                                value={form.password}
                                onChange={handleChange}
                                minLength={8}
                                placeholder="Min. 8 znaków"
                                disabled={loading}
                            />
                            {errors.password && !errors.password_confirmation && (
                                <div className="text-danger small">{errors.password[0]}</div>
                            )}
                        </div>

                        <div className="mb-4">
                            <label className="form-label">Potwierdź nowe hasło</label>
                            <input
                                type="password"
                                className={`form-control ${errors.password_confirmation ? 'is-invalid' : ''}`}
                                name="password_confirmation"
                                value={form.password_confirmation}
                                onChange={handleChange}
                                disabled={loading}
                            />
                            {errors.password_confirmation && (
                                <div className="text-danger small">{errors.password_confirmation[0]}</div>
                            )}
                        </div>
                    </>
                )}

                {!changePassword && <div className="mb-4"></div>}

                <button 
                    type="submit" 
                    className="btn btn-primary w-100"
                    disabled={loading}
                >
                    {loading ? 'Zapisywanie...' : 'Zapisz zmiany'}
                </button>
            </form>
        </div>
    )
}

