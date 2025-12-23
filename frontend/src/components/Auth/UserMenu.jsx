import { useState, useRef, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from "../../AuthContext.jsx";

export default function UserMenu() {
    const navigate = useNavigate();
    const { setIsAuthenticated } = useContext(AuthContext);
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef(null);
    const [isHovered, setIsHovered] = useState(false);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setIsAuthenticated(false);
        setIsOpen(false);
        navigate('/login');
    };

    const navigateTo = (path) => {
        navigate(path);
        setIsOpen(false);
    };

    return (
        <div className="position-relative text-end" ref={menuRef}>
            <button
                className="btn btn-outline-secondary p-2 border-secondary-subtle hamburger-btn"
                onClick={() => setIsOpen(!isOpen)}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
                aria-expanded={isOpen}
                aria-label="Menu użytkownika"
            >
                <span className="hamburger-lines">
                    <span className={`hamburger-line ${isHovered ? 'hovered' : ''}`}></span>
                    <span className={`hamburger-line ${isHovered ? 'hovered' : ''}`}></span>
                    <span className={`hamburger-line ${isHovered ? 'hovered' : ''}`}></span>
                </span>
            </button>

            {isOpen && (
                <div className="position-absolute end-0 mt-2 bg-white border rounded shadow-lg z-3"
                     style={{ minWidth: '200px' }}>

                    <ul className="list-unstyled mb-0">
                        <li>
                            <button
                                className="dropdown-item py-2 d-flex align-items-center"
                                onClick={() => navigateTo('/')}
                            >
                                <i className="fas fa-list-check me-2" style={{ width: '20px' }}></i>
                                Kategorie zadań
                            </button>
                        </li>
                        <li>
                            <button
                                className="dropdown-item py-2 d-flex align-items-center"
                                onClick={() => navigateTo('/checklist-templates')}
                            >
                                <i className="fas fa-clone me-2" style={{ width: '20px' }}></i>
                                Szablony checklist
                            </button>
                        </li>

                        <li className="border-top mt-2">
                            <button
                                className="dropdown-item py-2 d-flex align-items-center"
                                onClick={() => navigateTo('/profile')}
                            >
                                <i className="far fa-user me-2" style={{ width: '20px' }}></i>
                                Mój profil
                            </button>
                        </li>
                        <li>
                            <button
                                className="dropdown-item py-2 d-flex align-items-center"
                                onClick={handleLogout}
                            >
                                <i className="fas fa-sign-out-alt me-2" style={{ width: '20px' }}></i>
                                Wyloguj
                            </button>
                        </li>
                    </ul>
                </div>
            )}

            {/* Styl CSS */}
            <style>{`
                .hamburger-btn {
                    transition: all 0.2s ease;
                }
                .hamburger-btn:hover {
                    background-color: #6c757d;
                    border-color: #6c757d;
                }
                .hamburger-lines {
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    height: 21px;
                    width: 24px;
                }
                .hamburger-line {
                    display: block;
                    height: 3px;
                    width: 100%;
                    background-color: #6c757d;
                    border-radius: 1px;
                    transition: all 0.3s ease;
                }
                .hamburger-btn:hover .hamburger-line,
                .hamburger-line.hovered {
                    background-color: white !important;
                }
                .z-3 {
                    z-index: 1030;
                }
                .dropdown-item {
                    color: #212529;
                    text-decoration: none;
                    background: none;
                    border: none;
                    width: 100%;
                    text-align: left;
                    padding: 0.5rem 1rem;
                    cursor: pointer;
                }
                .dropdown-item:hover {
                    background-color: #f8f9fa;
                    color: #212529;
                }
            `}</style>
        </div>
    );
}