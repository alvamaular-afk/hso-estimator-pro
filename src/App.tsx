import { Routes, Route } from 'react-router'
import Dashboard from './pages/Dashboard'
import Projects from './pages/Projects'
import ProjectDetail from './pages/ProjectDetail'
import RabCalculator from './pages/RabCalculator'
import RabDetail from './pages/RabDetail'
import Schedule from './pages/Schedule'
import SettingsPage from './pages/SettingsPage'
import Login from './pages/Login'
import NotFound from './pages/NotFound'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/projects" element={<Projects />} />
      <Route path="/projects/:id" element={<ProjectDetail />} />
      <Route path="/projects/new" element={<Projects />} />
      <Route path="/rab" element={<RabCalculator />} />
      <Route path="/rab/:id" element={<RabDetail />} />
      <Route path="/schedule" element={<Schedule />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
