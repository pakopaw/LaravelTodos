import { useEffect, useContext, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { API_URL } from '@/config.js'
import { AuthContext } from '../../AuthContext'

export default function ConfirmEmailChange() {
    const { token } = useParams()
    const navigate = useNavigate()
    const { user, setUser } = useContext(AuthContext)
    const hasConfirmed = useRef(false)

    useEffect(() => {
        // Prevent double execution
        if (hasConfirmed.current) {
            return
        }

        // Mark as confirmed immediately to prevent double execution
        hasConfirmed.current = true

        const confirmEmailChange = async () => {
            if (!token) {
                navigate('/profile', {
                    state: {
                        flashClass: 'danger',
                        flash: 'Nieprawidłowy token potwierdzający zmianę e-maila.'
                    },
                    replace: true
                })
                return
            }

            try {
                const response = await axios.get(`${API_URL}/confirm-email-change/${token}`)
                
                // Update user context with new email from backend response
                if (response.data.user) {
                    setUser(response.data.user)
                    localStorage.setItem('user', JSON.stringify(response.data.user))
                } else if (response.data.new_email && user) {
                    // Fallback: update email if user object not provided
                    const updatedUser = {
                        ...user,
                        email: response.data.new_email
                    }
                    setUser(updatedUser)
                    localStorage.setItem('user', JSON.stringify(updatedUser))
                }
                
                // Success - redirect to profile with success message
                navigate('/profile', {
                    state: {
                        flashClass: 'success',
                        flash: 'Twój e-mail został zmieniony'
                    },
                    replace: true
                })
            } catch (err) {
                let errorMessage = 'Wystąpił błąd podczas potwierdzania zmiany e-maila!'
                
                if (err.response) {
                    if (err.response.status === 404) {
                        errorMessage = 'Nieprawidłowy lub wygasły token potwierdzający zmianę e-maila.'
                    } else if (err.response.data && err.response.data.message) {
                        errorMessage = err.response.data.message
                    }
                }

                // Error - redirect to profile with error message
                navigate('/profile', {
                    state: {
                        flashClass: 'danger',
                        flash: errorMessage
                    },
                    replace: true
                })
            }
        }

        confirmEmailChange()
    }, [token, navigate, user, setUser])

    return (
        <div className="container max-width-480 mt-5">
            <div className="text-center">
                <p>Potwierdzanie zmiany adresu e-mail...</p>
            </div>
        </div>
    )
}

