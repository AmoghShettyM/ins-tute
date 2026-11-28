import React from 'react';
import { Navigate } from 'react-router-dom';

export default function ProtectedAdminRoute({ children }) {
    const currentUser = JSON.parse(localStorage.getItem('currentUser')) || {};

    if (currentUser.role !== 'admin') {
        return <Navigate to="/home" replace />;
    }

    return children;
}