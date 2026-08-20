import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, ApiError } from '@shared/api';
import { ApprovalSession } from '@shared/types';

function remaining(expiresAt: string): string {
  const seconds = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function ApprovalApp() {
  const { token = '' } = useParams<{ token: string }>();
  const [session, setSession] = useState<ApprovalSession>();
  const [otp, setOtp] = useState('');
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [working, setWorking] = useState(false);
  useEffect(() => { const interval = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(interval); }, []);
  useEffect(() => { if (!token) { setError('The approval link is missing.'); return; } api.approvalSession(token).then(setSession).catch((cause) => setError(cause instanceof ApiError ? cause.message : 'Unable to open this approval.')); }, [token]);
  const expired = useMemo(() => Boolean(session && new Date(session.otpExpiresAt).getTime() <= now), [session, now]);
  const validate = async (event: FormEvent) => { event.preventDefault(); setError(''); if (!/^\d{6}$/.test(otp)) { setError('Enter the six-digit code from your simulated email.'); return; } setWorking(true); try { await api.validateOtp(token, otp); setSession((current) => current ? { ...current, otpValidated: true } : current); } catch (cause) { setError(cause instanceof ApiError ? cause.message : 'OTP validation failed.'); } finally { setWorking(false); } };
  const decide = async (decision: 'approve' | 'reject') => { setError(''); setWorking(true); try { const response = await api.decide(token, decision); setResult(decision === 'approve' ? `Approval signed. Request status: ${response.status}.` : 'Request rejected. This workflow is now closed.'); } catch (cause) { setError(cause instanceof ApiError ? cause.message : 'Unable to save the decision.'); } finally { setWorking(false); } };
  if (error && !session) return <section><h1>Approval unavailable</h1><p className="error" role="alert">{error}</p></section>;
  if (!session) return <p role="status">Loading secure approval…</p>;
  if (result || session.approver.status !== 'PENDING' || session.request.status !== 'PENDING') return <section><h1>Approval status</h1><div className="card"><p className={session.request.status === 'REJECTED' ? 'error' : 'success'}>{result || `This approval is already ${session.approver.status.toLowerCase()}.`}</p><p>Request: {session.request.title}</p></div></section>;
  return <section><h1>Approve purchase request</h1><div className="card"><p><strong>{session.request.title}</strong></p><p>{session.request.description}</p><p>{session.request.currency} {session.request.amount.toFixed(2)}</p><p className="muted">Approver: {session.approver.name}</p></div>{!session.otpValidated ? <form className="card" onSubmit={validate}><h2>Verify one-time code</h2><p>Code expires in <strong>{remaining(session.otpExpiresAt)}</strong>. It can be used once.</p>{expired ? <p className="error" role="alert">This OTP has expired. Ask the requester to create a new approval flow.</p> : <><label>Six-digit code<input className="otp" inputMode="numeric" maxLength={6} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))} /></label><div className="actions"><button disabled={working}>Verify code</button></div></>}{error && <p className="error" role="alert">{error}</p>}</form> : <div className="card"><h2>Record decision</h2><p>Signing records a simulated digital signature with your name and timestamp. It is not a legally certified cryptographic signature.</p>{error && <p className="error" role="alert">{error}</p>}<div className="actions"><button disabled={working} onClick={() => decide('approve')}>Approve and sign</button><button disabled={working} className="danger" onClick={() => decide('reject')}>Reject request</button></div></div>}</section>;
}
