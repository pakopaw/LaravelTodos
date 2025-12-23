import { useReducer, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { API_URL } from '@/config.js'

function formReducer(state, action) {
    switch (action.type) {
        case 'CHANGE':
            return {
                ...state,
                [action.name]: action.value
            }
        case 'RESET':
            return action.initialState
        default:
            return state
    }
}

export default function Register() {
    const initialState = {
        name: '',
        email: '',
        password: '',
        password_confirmation: ''
    }

    const [form, dispatch] = useReducer(formReducer, initialState)
    const [errors, setErrors] = useState({})
    const [successMessage, setSuccessMessage] = useState(null)

    const handleChange = (e) => {
        dispatch({
            type: 'CHANGE',
            name: e.target.name,
            value: e.target.value
        })
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setErrors({})
        setSuccessMessage(null)
        try {
            await axios.post(`${API_URL}/register`, form)
            dispatch({ type: 'RESET', initialState })
            setSuccessMessage('Twoje konto zostało utworzone, ale jest <strong>nieaktywne</strong>. Sprawdź podany e-mail i&nbsp;kliknij w&nbsp;link aktywacyjny.')
        } catch (err) {
            if (err.response && err.response.status === 422) {
                setErrors(err.response.data.errors)
            }
        }
    }

    return (
        <div className="container max-width-480 mt-5">
            <h2 className="mb-4">Rejestracja</h2>
            {successMessage && (
                <div className="alert alert-info py-2 mb-4" dangerouslySetInnerHTML={{ __html: successMessage }} />
            )}
            <form onSubmit={handleSubmit}>
                <div className="mb-3">
                    <label className="form-label">Nazwa użytkownika</label>
                    <input
                        type="text"
                        className="form-control"
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                    />
                    {errors.name && <div className="text-danger small">{errors.name[0]}</div>}
                </div>
                <div className="mb-3">
                    <label className="form-label">E-mail</label>
                    <input
                        type="email"
                        className="form-control"
                        name="email"
                        value={form.email}
                        onChange={handleChange}
                    />
                    {errors.email && <div className="text-danger small">{errors.email[0]}</div>}
                </div>
                <div className="mb-3">
                    <label className="form-label">Hasło</label>
                    <input
                        type="password"
                        className="form-control"
                        name="password"
                        value={form.password}
                        onChange={handleChange}
                    />
                    {errors.password && <div className="text-danger small">{errors.password[0]}</div>}
                </div>
                <div className="mb-4">
                    <label className="form-label">Powtórz hasło</label>
                    <input
                        type="password"
                        className="form-control"
                        name="password_confirmation"
                        value={form.password_confirmation}
                        onChange={handleChange}
                    />
                    {errors.password_confirmation && <div className="text-danger small">{errors.password_confirmation[0]}</div>}
                </div>
                <button type="submit" className="btn btn-primary w-100">Zarejestruj</button>
            </form>
            <div className="mt-4 pt-1 text-center small">
                Masz już konto? <Link to="/login">Zaloguj się</Link>
            </div>
        </div>
    )
}
