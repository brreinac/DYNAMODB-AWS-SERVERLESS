import React, { FormEvent, useState } from 'react';
import { api, ApiError } from '@shared/api';

type ApproverForm = { name: string; email: string };
const blankApprovers = (): ApproverForm[] => Array.from({ length: 3 }, () => ({ name: '', email: '' }));

export default function CreateRequestApp() {
  const [requesterName, setRequesterName] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [approvers, setApprovers] = useState<ApproverForm[]>(blankApprovers);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const updateApprover = (index: number, field: keyof ApproverForm, value: string) => setApprovers((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item));
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setSuccess('');
    if (!requesterName || !requesterEmail || !title || !description || !amount || approvers.some((item) => !item.name || !item.email)) {
      setError('Complete the requester, request, amount, and all three approvers.'); return;
    }
    setSaving(true);
    try {
      const created = await api.createRequest({ requester: { name: requesterName, email: requesterEmail }, title, description, amount: Number(amount), currency: 'USD', approvers });
      setSuccess(`Request ${created.id} was created. Three simulated approval messages are available in /mock-mail.`);
    } catch (cause) { setError(cause instanceof ApiError ? cause.message : 'Could not create the request.'); } finally { setSaving(false); }
  };

  return <section><h1>New purchase request</h1><p className="muted">Enter three independent approvers. Each receives a simulated approval link and a one-time code.</p><form className="card form-grid" onSubmit={submit} noValidate>
    {error && <p className="error" role="alert">{error}</p>}{success && <p className="success" role="status">{success}</p>}
    <label>Requester name<input value={requesterName} onChange={(event) => setRequesterName(event.target.value)} /></label>
    <label>Requester email<input type="email" value={requesterEmail} onChange={(event) => setRequesterEmail(event.target.value)} /></label>
    <label className="full">Title<input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
    <label className="full">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} /></label>
    <label>Amount (USD)<input aria-label="Amount" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
    <div className="full"><h2>Approvers</h2>{approvers.map((approver, index) => <div className="form-grid" key={index}><label>Approver {index + 1} name<input value={approver.name} onChange={(event) => updateApprover(index, 'name', event.target.value)} /></label><label>Approver {index + 1} email<input type="email" value={approver.email} onChange={(event) => updateApprover(index, 'email', event.target.value)} /></label></div>)}</div>
    <div className="actions full"><button disabled={saving}>{saving ? 'Creating…' : 'Create request'}</button></div>
  </form></section>;
}
