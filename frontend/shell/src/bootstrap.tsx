import React, { Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import '@shared/styles.css';

const CreateRequestApp = React.lazy(() => import('purchaseRequest/CreateRequestApp'));
const DashboardApp = React.lazy(() => import('requestDashboard/DashboardApp'));
const ApprovalApp = React.lazy(() => import('approval/ApprovalApp'));

function App() {
  return <BrowserRouter><header className="card" style={{ margin: 0, borderRadius: 0 }}><strong>Purchase approvals</strong><nav className="actions"><Link to="/requests/new">New request</Link><Link to="/requests">Dashboard</Link></nav></header><main className="page"><Suspense fallback={<p role="status">Loading application…</p>}><Routes><Route path="/requests/new" element={<CreateRequestApp />} /><Route path="/requests" element={<DashboardApp />} /><Route path="/approval/:token" element={<ApprovalApp />} /><Route path="*" element={<Navigate to="/requests/new" replace />} /></Routes></Suspense></main></BrowserRouter>;
}

createRoot(document.getElementById('root')!).render(<App />);
