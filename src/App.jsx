import { Toaster } from 'react-hot-toast'
import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedLayout from './components/ProtectedLayout'
import ProtectedRoute from './components/ProtectedRoute'
import AllMeetingNotes from './pages/AllMeetingNotes'
import Chatbot from './pages/Chatbot'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import MeetingRoom from './pages/MeetingRoom'
import Recordings from './pages/Recordings'
import Sessions from './pages/Sessions'

const App = () => {
  return (
    <>
      <Toaster position="top-right" />
      <Routes>
        <Route path="/login" element={<Login mode="login" />} />
        <Route path="/register" element={<Login mode="register" />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<ProtectedLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/sessions" element={<Sessions />} />
            <Route path="/recordings" element={<Recordings />} />
            <Route path="/notes" element={<AllMeetingNotes />} />
            <Route path="/chatbot" element={<Chatbot />} />
          </Route>
          <Route path="/meeting/:meetingId" element={<MeetingRoom />} />
        </Route>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </>
  )
}

export default App