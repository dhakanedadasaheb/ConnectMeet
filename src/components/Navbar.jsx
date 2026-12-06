
import { UserButton, useUser } from '@clerk/react'
import {
  BotIcon,
  FileTextIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  VideoIcon
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

const Navbar = () => {
  const { isSignedIn, user } = useUser()
  const location = useLocation()

  const userName =
    user?.fullName ||
    user?.firstName ||
    user?.primaryEmailAddress?.emailAddress?.split('@')[0] ||
    'User'

  const navClass = (path) =>
    `px-3.5 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 ${
      location.pathname === path
        ? 'ring ring-blue-50 text-slate-800'
        : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
    }`

  return (
    <div className="w-full max-w-305 mx-auto bg-white/90 backdrop-blur xl:rounded-b-xl sticky top-0 px-6 z-40 py-4 flex items-center justify-between border border-slate-200">

      <div className="flex items-center gap-6">

        <Link to="/dashboard" className="flex items-center gap-1.5">
          <img src="/logo.svg" alt="GoogleMeet logo" className="size-6.5" />
          <span className="text-2xl font-medium tracking-tight text-slate-900">
            GoogleMeet.
          </span>
        </Link>

        {isSignedIn && (
          <nav className="hidden md:flex items-center gap-1.5 ml-2">

            <Link to="/dashboard" className={navClass('/dashboard')}>
              <LayoutDashboardIcon className="w-3.5 h-3.5" />
              Dashboard
            </Link>

            <Link to="/sessions" className={navClass('/sessions')}>
              <HistoryIcon className="w-3.5 h-3.5" />
              Meetings
            </Link>

            <Link to="/recordings" className={navClass('/recordings')}>
              <VideoIcon className="w-3.5 h-3.5" />
              Recordings
            </Link>

            <Link to="/notes" className={navClass('/notes')}>
              <FileTextIcon className="w-3.5 h-3.5" />
              Meeting Notes
            </Link>

            <Link to="/chatbot" className={navClass('/chatbot')}>
              <BotIcon className="w-3.5 h-3.5" />
              Chatbot
            </Link>

          </nav>
        )}
      </div>

      {isSignedIn && (
        <div className="flex items-center gap-4">
          <span className="font-medium hidden sm:inline tracking-wide text-sm text-slate-700">
            Welcome, {userName}
          </span>
          <UserButton afterSignOutUrl="/login" />
        </div>
      )}

    </div>
  )
}

export default Navbar
