import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, AuthContext } from './AuthContext'
import Login from './components/Auth/Login'
import Register from './components/Auth/Register'
import VerifyEmail from './components/Auth/VerifyEmail'
import ForgotPassword from './components/Auth/ForgotPassword'
import ResetPassword from './components/Auth/ResetPassword'
import ConfirmEmailChange from './components/Auth/ConfirmEmailChange'
import Profile from './components/Auth/Profile'
import Category from './components/Category/Category'
import Checklist from './components/Checklist/Checklist'
import Task from './components/Task/Task'
import ChecklistTemplate from "@/components/ChecklistTemplate/ChecklistTemplate.jsx";
import TemplateTask from './components/TemplateTask/TemplateTask'
import { useContext } from 'react'

function AppRoutes() {
    const { isAuthenticated } = useContext(AuthContext)
    return (
        <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/verify-email/:token" element={<VerifyEmail />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password/:token" element={<ResetPassword />} />
            <Route path="/confirm-email-change/:token" element={<ConfirmEmailChange />} />
            <Route
                path="/profile"
                element={
                    isAuthenticated ? <Profile /> : <Navigate to="/login" />
                }
            />
            <Route
                path="/"
                element={
                    isAuthenticated ? <Category /> : <Navigate to="/login" />
                }
            />
            <Route
                path="/checklists/:id"
                element={
                    isAuthenticated ? <Checklist /> : <Navigate to="/login" />
                }
            />
            <Route
                path="/tasks/:id"
                element={
                    isAuthenticated ? <Task /> : <Navigate to="/login" />
                }
            />
            <Route path="/checklist-templates" element={<ChecklistTemplate />} />
            <Route path="/template-tasks/:checklistTemplateId" element={<TemplateTask />} />
        </Routes>
    )
}

export default function App() {
    return (
        <AuthProvider>
            <Router>
                <AppRoutes />
            </Router>
        </AuthProvider>
    )
}
