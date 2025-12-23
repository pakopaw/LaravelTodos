import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import axios from 'axios'
import { API_URL } from '@/config.js'

export default function ResetPassword() {
    const { token } = useParams()
    const navigate = useNavigate()
    const [form, setForm] = useState({
        password: '',
        password_confirmation: ''
    })
    const [errors, setErrors] = useState({})
    const [tokenValid, setTokenValid] = useState(null)
    const [loading, setLoading] = useState(false)
    const [validating, setValidating] = useState(true)

    useEffect(() => {
        const validateToken = async () => {
            if (!token) {
                setTokenValid(false)
                setValidating(false)
                return
            }

            try {
                const response = await axios.get(`${API_URL}/reset-password/${token}`)
                setTokenValid(response.data.valid)
            } catch (err) {
                setTokenValid(false)
            } finally {
                setValidating(false)
            }
        }

        validateToken()
    }, [token])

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
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setErrors({})
        setLoading(true)

        try {
            const response = await axios.post(`${API_URL}/reset-password`, {
                token,
                ...form
            })
            
            // Show success message and redirect
            navigate('/login', {
                state: {
                    flashClass: 'success',
                    flash: 'Hasło zostało pomyślnie zresetowane! Możesz się teraz zalogować.'
                }
            })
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
                setErrors({ password: [err.response.data.message] })
            } else {
                setErrors({ password: ['Wystąpił błąd podczas resetowania hasła.'] })
            }
        } finally {
            setLoading(false)
        }
    }

    if (validating) {
        return (
            <div className="container max-width-480 mt-5">
                <div className="text-center">
                    <p>Weryfikowanie tokenu...</p>
                </div>
            </div>
        )
    }

    if (!tokenValid) {
        return (
            <div className="container max-width-480 mt-5">
                <h2 className="mb-4">Resetowanie hasła</h2>
                <div className="alert alert-danger py-2 mb-4">
                    <p className="mb-2">Link resetowania hasła jest nieprawidłowy lub wygasł.</p>
                    <p className="mb-0">Linki resetowania hasła są ważne przez 1 godzinę.</p>
                </div>
                <div className="text-center">
                    <Link to="/forgot-password" className="btn btn-primary">
                        Poproś o nowy link
                    </Link>
                </div>
                <div className="mt-4 pt-1 text-center small">
                    <Link to="/login">Powrót do logowania</Link>
                </div>
            </div>
        )
    }

    return (
        <div className="container max-width-480 mt-5">
            <h2 className="mb-4">Ustaw nowe hasło</h2>
            
            <form onSubmit={handleSubmit}>
                <div className="mb-3 pb-2">
                    <label className="form-label">Nowe hasło</label>
                    <input
                        type="password"
                        className={`form-control ${errors.password && !errors.password_confirmation ? 'is-invalid' : ''}`}
                        name="password"
                        value={form.password}
                        onChange={handleChange}
                        required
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
                        required
                        disabled={loading}
                    />
                    {errors.password_confirmation && (
                        <div className="text-danger small">{errors.password_confirmation[0]}</div>
                    )}
                </div>

                <button 
                    type="submit" 
                    className="btn btn-primary w-100"
                    disabled={loading}
                >
                    {loading ? 'Zapisywanie...' : 'Zapisz nowe hasło'}
                </button>
            </form>

            <div className="mt-4 pt-1 text-center small">
                <Link to="/login">Powrót do logowania</Link>
            </div>
        </div>
    )
}

