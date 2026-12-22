import React, { useEffect, useMemo, useState } from 'react';
import api, { getApiErrorMessage } from '../services/api';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import markerIcon2xUrl from 'leaflet/dist/images/marker-icon-2x.png';
import markerIconUrl from 'leaflet/dist/images/marker-icon.png';
import markerShadowUrl from 'leaflet/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
  iconRetinaUrl: markerIcon2xUrl,
  iconUrl: markerIconUrl,
  shadowUrl: markerShadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

export default function AdminPharmacies({ onLogout }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [detail, setDetail] = useState(null); // { pharmacy, candidate }
  const [auditTrail, setAuditTrail] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [approveBusy, setApproveBusy] = useState(false);
  const [rejectBusy, setRejectBusy] = useState(false);
  const [externalIdInput, setExternalIdInput] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [verificationConfirmed, setVerificationConfirmed] = useState(false);
  const [verificationNote, setVerificationNote] = useState('');
  const [confirmReject, setConfirmReject] = useState(false);

  async function refreshPending() {
    const res = await api.get('/admin/pharmacies/pending');
    setRows(res.data?.data || []);
  }

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError('');
      try {
        await refreshPending();
      } catch (e) {
        setError(getApiErrorMessage(e, 'Failed to load pending pharmacies'));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function openDetail(id) {
    setDetailLoading(true);
    setDetail(null);
    setAuditTrail([]);
    setExternalIdInput('');
    setReviewNote('');
    setVerificationConfirmed(false);
    setVerificationNote('');
    setConfirmReject(false);
    setFeedback({ type: '', text: '' });
    try {
      const [detailRes, auditRes] = await Promise.all([
        api.get(`/admin/pharmacies/${id}`),
        api.get(`/admin/pharmacies/${id}/audit`).catch(() => ({ data: { data: [] } }))
      ]);
      const d = detailRes.data?.data;
      setDetail(d || null);
      setAuditTrail(auditRes.data?.data || d?.pharmacy?.auditTrail || []);
      if (d?.pharmacy?.externalId) setExternalIdInput(String(d.pharmacy.externalId));
    } catch (e) {
      setFeedback({ type: 'error', text: getApiErrorMessage(e, 'Failed to load details') });
    } finally {
      setDetailLoading(false);
    }
  }

  async function approve(id) {
    setFeedback({ type: '', text: '' });
    if (!verificationConfirmed) {
      setFeedback({ type: 'error', text: 'Confirm independent license and ownership verification before approving.' });
      return;
    }
    if (verificationNote.trim().length < 20) {
      setFeedback({ type: 'error', text: 'Please provide a verification note of at least 20 characters.' });
      return;
    }

    setApproveBusy(true);
    try {
      const body = {
        verificationConfirmed: true,
        verificationNote: verificationNote.trim(),
        ...(externalIdInput.trim() ? { externalId: externalIdInput.trim() } : {})
      };
      await api.patch(`/admin/pharmacies/${id}/approve`, body);
      setDetail(null);
      setAuditTrail([]);
      setFeedback({ type: 'success', text: 'Pharmacy approved successfully.' });
      await refreshPending();
    } catch (e) {
      setFeedback({ type: 'error', text: getApiErrorMessage(e, 'Approve failed') });
    } finally {
      setApproveBusy(false);
    }
  }

  async function reject(id) {
    setFeedback({ type: '', text: '' });
    setRejectBusy(true);
    try {
      await api.patch(`/admin/pharmacies/${id}/reject`, { reviewNote: reviewNote.trim() });
      setDetail(null);
      setAuditTrail([]);
      setConfirmReject(false);
      setFeedback({ type: 'success', text: 'Pharmacy rejected.' });
      await refreshPending();
    } catch (e) {
      setFeedback({ type: 'error', text: getApiErrorMessage(e, 'Reject failed') });
    } finally {
      setRejectBusy(false);
    }
  }

  const table = useMemo(() => (
    rows.length === 0 ? (
      <div style={{ color: '#6b7280', padding: '12px 0' }}>No pending pharmacies to review.</div>
    ) : (
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', fontSize: 14 }}>
          <thead>
            <tr>
              <th align="left">Name</th>
              <th align="left">Address</th>
              <th align="left">Verified</th>
              <th align="right">Score</th>
              <th align="left">ExternalId</th>
              <th align="left">Owner</th>
              <th align="left"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r._id}>
                <td>{r.name}</td>
                <td>{r.addressNormalized}</td>
                <td>{r.verified}</td>
                <td align="right">{r.autoMatchScore?.toFixed?.(3) || ''}</td>
                <td>{r.externalId || ''}</td>
                <td>{r.owner || ''}</td>
                <td><button onClick={() => openDetail(r._id)}>View</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  ), [rows]);

  const mapView = (pharmacy, candidate) => {
    const coords = pharmacy?.location?.coordinates;
    const pos = coords && coords.length === 2 ? [coords[1], coords[0]] : [12.9716, 77.5946];
    const candPos = candidate?.coordinates ? [candidate.coordinates.lat, candidate.coordinates.lon] : null;
    return (
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
        <div style={{ height: 300, border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
          <MapContainer center={pos} zoom={17} style={{ height: '100%', width: '100%' }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />
            <Marker position={pos} />
            {candPos && <Marker position={candPos} />}
          </MapContainer>
        </div>
      </div>
    );
  };

  return (
    <div className="dashboard-content" style={{ padding: 16 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 20
        }}
      >
        <h2 style={{ margin: 0 }}>Admin - Pending Pharmacies</h2>

        <button
          type="button"
          onClick={onLogout}
          style={{
            backgroundColor: '#dc2626',
            color: '#ffffff',
            border: 'none',
            borderRadius: 8,
            padding: '10px 20px',
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          Logout
        </button>
      </div>

      {feedback.text && (
        <div style={{
          padding: '8px 12px',
          borderRadius: 6,
          marginBottom: 12,
          background: feedback.type === 'success' ? '#dcfce7' : '#fee2e2',
          color: feedback.type === 'success' ? '#166534' : '#991b1b'
        }}>
          {feedback.text}
        </div>
      )}

      {loading && <div>Loading…</div>}
      {error && <div style={{ color: '#dc2626' }}>{error}</div>}
      {!loading && !error && (
        <div className="db-card" style={{ padding: 12 }}>
          {table}
        </div>
      )}

      {detail && (
        <div className="db-card" style={{ padding: 16, marginTop: 12 }}>
          <div style={{ display: 'grid', gap: 10 }}>
            <h3 style={{ margin: 0 }}>{detail.pharmacy?.name}</h3>
            <div style={{ color: '#6b7280' }}>{detail.pharmacy?.addressNormalized}</div>
            <div><b>Verified:</b> {detail.pharmacy?.verified} {detail.pharmacy?.externalId ? `(extId ${detail.pharmacy.externalId})` : ''}</div>
            <div><b>License:</b> {detail.pharmacy?.licenseNumber || 'N/A'}</div>

            {detail.candidateLookupUnavailable && (
              <div
                role="alert"
                style={{
                  padding: '12px 16px',
                  backgroundColor: '#fff7ed',
                  border: '1px solid #fdba74',
                  borderRadius: '8px',
                  color: '#9a3412',
                  fontSize: '14px',
                  lineHeight: '1.5'
                }}
              >
                <strong>External verification unavailable</strong>
                <div>
                  The external pharmacy matching service could not be reached.
                  This pharmacy has not been independently verified.
                  Verify its license and ownership before approving.
                </div>
              </div>
            )}

            {mapView(detail.pharmacy, detail.candidate)}

            <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, border: '1px solid #e2e8f0', display: 'grid', gap: 8 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 500 }}>
                <input
                  type="checkbox"
                  checked={verificationConfirmed}
                  onChange={(e) => setVerificationConfirmed(e.target.checked)}
                />
                I have independently verified this pharmacy's license and ownership.
              </label>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#6b7280', marginBottom: 4 }}>
                  Verification Note (minimum 20 characters required to approve)
                </label>
                <textarea
                  className="qa-input"
                  rows={2}
                  value={verificationNote}
                  onChange={(e) => setVerificationNote(e.target.value)}
                  placeholder="Describe license registry check and ownership verification details..."
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, alignItems: 'end' }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#6b7280' }}>External Id (optional)</label>
                <input className="qa-input" value={externalIdInput} onChange={e => setExternalIdInput(e.target.value)} placeholder="OSM element id" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#6b7280' }}>Reject reason</label>
                <input className="qa-input" value={reviewNote} onChange={e => setReviewNote(e.target.value)} placeholder="Reason / comment" />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="welcome-action" onClick={() => approve(detail.pharmacy._id)} disabled={approveBusy}>
                  {approveBusy ? 'Approving…' : 'Approve'}
                </button>
                {confirmReject ? (
                  <>
                    <button className="welcome-action outline" onClick={() => reject(detail.pharmacy._id)} disabled={rejectBusy}>
                      {rejectBusy ? 'Rejecting…' : 'Confirm Reject'}
                    </button>
                    <button className="welcome-action outline" onClick={() => setConfirmReject(false)} disabled={rejectBusy}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <button className="welcome-action outline" onClick={() => setConfirmReject(true)} disabled={rejectBusy}>
                    Reject
                  </button>
                )}
              </div>
            </div>

            <div style={{ fontSize: 12, color: '#6b7280' }}>Approving sets verified=manual. Rejecting sets verified=rejected and stores the reason.</div>

            <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 10 }}>
              <h4 style={{ margin: '0 0 6px 0' }}>Audit Trail</h4>
              {auditTrail.length === 0 ? (
                <div style={{ fontSize: 13, color: '#6b7280' }}>No audit entries recorded yet.</div>
              ) : (
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#334155' }}>
                  {auditTrail.map((entry, idx) => (
                    <li key={idx}>
                      <strong>{entry.action}</strong> — {entry.note || 'No note'} ({entry.createdAt ? new Date(entry.createdAt).toLocaleString() : '-'})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {detailLoading && <div>Loading details…</div>}
    </div>
  );
}
