import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Login from './components/login';
import Signup from './components/signup';
import Home from './components/home';
import TeacherVerify from './components/TeacherVerify';
import Admin from './components/admin';
import ProtectedAdminRoute from './components/protectedAdmin';
import SessionRequest from './components/sessionRequest';
import Tutor from './components/Tutor';
import TutorDashboard from './components/tutorDashboard';
import Workspace from './components/Workspace';
import TermsAndPrivacy from './components/TermsAndPrivacy';
import AboutUs from './components/AboutUs';

function App() {
  return (
    <Router>
      <div className="app-container">
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/about" element={<AboutUs />} />
          <Route path="/terms" element={<TermsAndPrivacy />} />
          <Route path="/terms-and-conditions" element={<TermsAndPrivacy />} />
          <Route path="/privacy" element={<TermsAndPrivacy />} />
          <Route path="/privacy-policy" element={<TermsAndPrivacy />} />
          <Route path="/home" element={<Home />} />
          <Route path="/verify-teacher" element={<TeacherVerify />} />
          <Route path="/admin" element={<ProtectedAdminRoute><Admin /></ProtectedAdminRoute>} />
          <Route path="/session-request" element={<SessionRequest />} />
          <Route path="/tutor" element={<Tutor />} />
          <Route path="/tutor-dashboard" element={<TutorDashboard />} />
          <Route path="/workspace" element={<Workspace />} />
          <Route path="/workspace/:id" element={<Workspace />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;