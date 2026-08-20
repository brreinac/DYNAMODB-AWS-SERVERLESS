import React, { useEffect, useState } from 'react';
import { api, ApiError } from '@shared/api';
import { PurchaseRequest } from '@shared/types';

const date = (value?: string) => value ? new Date(value).toLocaleString() : '—';

export default function DashboardApp() {
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; api.listRequests().then((items) => { if (active) setRequests(items); }).catch((cause) => { if (active) setError(cause instanceof ApiError ? cause.message : 'Unable to load requests.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);

  return <section><h1>Request dashboard</h1><p className="muted">Monitor each independent approval and download evidence after completion.</p>{loading && <p role="status">Loading requests…</p>}{error && <p className="error" role="alert">{error}</p>}{!loading && !error && requests.length === 0 && <div className="card">No purchase requests have been created yet.</div>}<ul className="list">{requests.map((request) => <li key={request.id}><div className="actions" style={{ justifyContent: 'space-between' }}><strong>{request.title}</strong><span className={`status ${request.status}`}>{request.status}</span></div><p>{request.currency} {request.amount.toFixed(2)} · Submitted {date(request.createdAt)}</p><details><summary>Approval detail</summary><ul>{request.approvers.map((approver) => <li key={approver.id}>{approver.name} ({approver.email}) — <span className={`status ${approver.status}`}>{approver.status}</span> {approver.signedAt && ` ${date(approver.signedAt)}`}</li>)}</ul></details>{request.evidenceAvailable ? <p className="actions"><a href={api.evidenceUrl(request.id)}>Download evidence PDF</a></p> : <p className="muted">Evidence will be available when all three approvers sign.</p>}</li>)}</ul></section>;
}
