import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { API_URL } from '@/config.js'

export default function ForgotPassword() {
    const navigate = useNavigate()
    const [email, setEmail] = useState('')
    const [errors, setErrors] = useState({})
    const [successMessage, setSuccessMessage] = useState(null)
    const [loading, setLoading] = useState(false)

    const handleSubmit = async (e) => {
        e.preventDefault()
        setErrors({})
        setSuccessMessage(null)
        setLoading(true)

        try {
            const response = await axios.post(`${API_URL}/forgot-password`, { email })
            setSuccessMessage(response.data.message)
            setEmail('')
        } catch (err) {
            if (err.response && err.response.status === 422) {
                setErrors(err.response.data.errors)
            } else {
                setErrors({ email: ['Wystąpił błąd podczas wysyłania linku resetującego.'] })
            }
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="container max-width-480 mt-5">
            <h2 className="mb-4">Resetowanie hasła</h2>
            
            {successMessage && (
                <div className="alert alert-success py-2 mb-4">
                    {successMessage}
                </div>
            )}

            <p className="mb-4">
                Podaj adres e-mail powiązany z Twoim kontem. Wyślemy Ci link do resetowania hasła.
            </p>

            <form onSubmit={handleSubmit}>
                <div className="mb-3">
                    <label className="form-label">Adres e-mail</label>
                    <input
                        type="email"
                        className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                        name="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        disabled={loading}
                    />
                    {errors.email && (
                        <div className="text-danger small">{errors.email[0]}</div>
                    )}
                </div>
                
                <button 
                    type="submit" 
                    className="btn btn-primary w-100"
                    disabled={loading}
                >
                    {loading ? 'Wysyłanie...' : 'Wyślij link resetujący'}
                </button>
            </form>

            <div className="mt-4 pt-1 text-center small">
                <Link to="/login">Powrót do logowania</Link>
            </div>
        </div>
    )
}

