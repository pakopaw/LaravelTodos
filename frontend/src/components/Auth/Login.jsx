import { useState, useEffect, useContext, useRef, useCallback } from 'react'
import { AuthContext } from '../../AuthContext'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { API_URL } from '@/config.js'

export default function Login() {
    const location = useLocation()
    const navigate = useNavigate()
    const { isAuthenticated, setIsAuthenticated, setUser } = useContext(AuthContext)
    const emailRef = useRef(null)
    const [flashMessage, setFlashMessage] = useState(null)
    const [flashClass, setFlashClass] = useState('success')
    const hasProcessedFlash = useRef(false)

    useEffect(() => {
        if (isAuthenticated) {
            navigate('/')
        }
    }, [isAuthenticated, navigate])

    useEffect(() => {
        if (emailRef.current) {
            emailRef.current.focus()
        }
    }, [])

    // Read flash message from location.state only once and clear it
    useEffect(() => {
        // Only process if we have flash state and haven't processed it yet
        if (location.state?.flash && !hasProcessedFlash.current) {
            hasProcessedFlash.current = true
            setFlashMessage(location.state.flash)
            setFlashClass(location.state.flashClass || 'success')
            // Clear the state by replacing the location without state
            // Use replace: true to avoid adding to history
            navigate(location.pathname, { replace: true, state: {} })
        }
    }, [location.state?.flash, location.state?.flashClass, navigate, location.pathname])

    const [form, setForm] = useState({
        email: '',
        password: ''
    })
    const [errors, setErrors] = useState({})
    const [serverError, setServerError] = useState('')

    const handleChange = (e) => {
        setForm({
            ...form,
            [e.target.name]: e.target.value
        })
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setErrors({})
        setServerError('')
        try {
            const res = await axios.post(`${API_URL}/login`, form)
            localStorage.setItem('token', res.data.token)
            localStorage.setItem('user', JSON.stringify(res.data.user))
            setUser(res.data.user)
            setIsAuthenticated(true)
            navigate('/')
        } catch (err) {
            if (err.response && err.response.status === 422) {
                setErrors(err.response.data.errors)
            } else if (err.response && err.response.status === 403) {
                setServerError(err.response.data.error)
            } else {
                setServerError('Wystąpił błąd podczas logowania')
            }
        }
    }

    return (
        <div className="container max-width-480 mt-5">
            <h2 className="mb-4">Logowanie</h2>
            {flashMessage && (
                <div 
                    className={`alert alert-${flashClass} py-2 mb-4`}
                    dangerouslySetInnerHTML={{ __html: flashMessage }}
                />
            )}
            {serverError && (
                <p className="alert alert-danger py-2 mb-4">
                    {serverError}
                </p>
            )}
            <form onSubmit={handleSubmit}>
                <div className="mb-3">
                    <label className="form-label">Adres e-mail</label>
                    <input
                        type="email"
                        className="form-control"
                        name="email"
                        value={form.email}
                        onChange={handleChange}
                        ref={emailRef}
                    />
                    {errors.email && (
                        <div className="text-danger small">{errors.email[0]}</div>
                    )}
                </div>
                <div className="mb-1">
                    <label className="form-label">Hasło</label>
                    <input
                        type="password"
                        className="form-control"
                        name="password"
                        value={form.password}
                        onChange={handleChange}
                    />
                    {errors.password && (
                        <div className="text-danger small">{errors.password[0]}</div>
                    )}
                </div>
                <p className="mb-3 text-end small">
                    <Link to="/forgot-password">Nie pamiętasz hasła?</Link>
                </p>
                <button type="submit" className="btn btn-primary w-100">Zaloguj</button>
            </form>
            <div className="mt-4 pt-1 text-center small">
                Nie masz konta? <Link to="/register">Zarejestruj się</Link>
            </div>
        </div>
    )
}
