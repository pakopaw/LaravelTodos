import { useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { API_URL } from '@/config.js'

export default function VerifyEmail() {
    const { token } = useParams()
    const navigate = useNavigate()
    const hasVerified = useRef(false)

    useEffect(() => {
        // Prevent double execution
        if (hasVerified.current) {
            return
        }

        // Mark as verified immediately to prevent double execution
        hasVerified.current = true

        const verifyEmail = async () => {
            if (!token || token.trim() === '') {
                navigate('/login', {
                    state: {
                        flashClass: 'danger',
                        flash: 'Wystąpił błąd: token weryfikacyjny nie istnieje. Być może konto jest już aktywne.'
                    },
                    replace: true
                })
                return
            }

            try {
                const response = await axios.get(`${API_URL}/verify-email/${token}`)
                
                if (response.status === 200) {
                    // Check if account was already active
                    if (response.data.message === 'already_active') {
                        navigate('/login', {
                            state: {
                                flashClass: 'warning',
                                flash: 'Twoje konto jest już <strong>aktywne</strong>. Możesz się zalogować.'
                            },
                            replace: true
                        })
                    } else {
                        navigate('/login', {
                            state: {
                                flashClass: 'success',
                                flash: 'Twoje konto jest już <strong>aktywne</strong>. Możesz się zalogować.'
                            },
                            replace: true
                        })
                    }
                } else {
                    // Unexpected response status
                    navigate('/login', {
                        state: {
                            flashClass: 'danger',
                            flash: 'Wystąpił błąd: nie udało się aktywować konta!'
                        },
                        replace: true
                    })
                }
            } catch (err) {
                let errorMessage = 'Wystąpił błąd: nie udało się aktywować konta!'
                
                if (err.response) {
                    if (err.response.status === 404) {
                        errorMessage = 'Wystąpił błąd: token weryfikacyjny nie istnieje. Być może konto jest już aktywne.'
                    } else if (err.response.data && err.response.data.message) {
                        errorMessage = `Wystąpił błąd: ${err.response.data.message}`
                    }
                } else if (err.request) {
                    // Request was made but no response received
                    errorMessage = 'Wystąpił błąd: nie udało się połączyć z serwerem!'
                }

                // Error - redirect to login with error message
                navigate('/login', {
                    state: {
                        flashClass: 'danger',
                        flash: errorMessage
                    },
                    replace: true
                })
            }
        }

        verifyEmail()

        // Cleanup function to prevent execution if component unmounts
        return () => {
            // Component is unmounting, but we don't need to do anything
            // as hasVerified.current will prevent re-execution
        }
    }, [token, navigate])

    return (
        <div className="container max-width-480 mt-5">
            <div className="text-center">
                <p>Weryfikowanie konta...</p>
            </div>
        </div>
    )
}

