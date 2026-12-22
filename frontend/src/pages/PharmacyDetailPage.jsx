import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import api, { pharmacyAPI, getApiErrorMessage } from '../services/api';
import { useLocationContext } from '../contexts/LocationContext';

export default function PharmacyDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { lat, lon } = useLocationContext();
  const params = new URLSearchParams(location.search);
  const medicine = params.get('medicine') || '';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reserveQty, setReserveQty] = useState(1);
  const [reserveBusy, setReserveBusy] = useState(false);
  const [reserveFeedback, setReserveFeedback] = useState({ type: '', text: '' });

  const loadDetail = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const parsedLat = parseFloat(lat);
      const parsedLon = parseFloat(lon);
      const resp = await pharmacyAPI.getPharmacyDetail(id, {
        lat: Number.isFinite(parsedLat) ? parsedLat : undefined,
        lon: Number.isFinite(parsedLon) ? parsedLon : undefined,
        medicine
      });
      setData(resp?.data || null);
    } catch (e) {
      setError(getApiErrorMessage(e, 'Failed to load pharmacy details'));
    } finally {
      setLoading(false);
    }
  }, [id, lat, lon, medicine]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (loading) return <div style={{ padding: 16 }}>Loading…</div>;
  if (error) return <div style={{ padding: 16, color: '#dc2626' }}>{error}</div>;
  if (!data) return <div style={{ padding: 16 }}>No data</div>;

  const ph = data.pharmacy || {};
  const stock = data.stock || null;
  const sampleStocks = data.sampleStocks || [];

  const onReserve = async () => {
    setReserveFeedback({ type: '', text: '' });
    if (!api.utils.isAuthenticated()) {
      navigate('/', { state: { showAuthModal: true, authType: 'login' } });
      return;
    }
    const currentUser = api.utils.getCurrentUser();
    if (currentUser && currentUser.role && currentUser.role !== 'customer') {
      setReserveFeedback({
        type: 'error',
        text: `You are logged in as '${currentUser.role}'. Reservations can only be placed by customer accounts.`
      });
      return;
    }
    if (!stock || !ph?._id) return;
    const max = Number(stock.quantity) || 0;
    const qty = Number(reserveQty);
    if (!Number.isSafeInteger(qty) || qty <= 0 || qty > max) {
      setReserveFeedback({ type: 'error', text: `Please enter a whole-number quantity (1 - ${max}).` });
      return;
    }
    try {
      setReserveBusy(true);
      const body = { pharmacyId: ph._id, quantity: qty };
      if (stock.medicine?._id || (typeof stock.medicine === 'string' && stock.medicine)) {
        body.medicineId = stock.medicine._id || stock.medicine;
      }
      if (stock.medicineName || medicine) {
        body.medicineName = stock.medicineName || medicine;
      }
      await api.post('/reservations', body);
      setReserveFeedback({
        type: 'success',
        text: 'Reservation created with status Pending. Track it in My Reservations.'
      });
      await loadDetail();
    } catch (e) {
      setReserveFeedback({
        type: 'error',
        text: getApiErrorMessage(e, 'Failed to create reservation')
      });
    } finally {
      setReserveBusy(false);
    }
  };

  return (
    <div style={{ padding: 16, maxWidth: 880, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <h2 style={{ margin: 0 }}>{ph.name}</h2>
        <button className="welcome-action outline" onClick={() => navigate('/reservations')}>
          My Reservations
        </button>
      </div>
      <div style={{ color: '#6b7280', marginBottom: 10 }}>
        {ph.verified ? 'Verified Pharmacy' : 'Unverified'}
        {Number.isFinite(ph.distance_m) ? ` • ${Math.round(ph.distance_m)} m away` : ''}
      </div>
      <div className="db-card" style={{ padding: 12, marginBottom: 12 }}>
        <div><b>Address:</b> {ph.address?.street ? `${ph.address.street}, ` : ''}{ph.address?.city || ''} {ph.address?.postcode || ''}</div>
        <div><b>Phone:</b> {ph.contact_info?.phone || '-'}</div>
        <div><b>Email:</b> {ph.contact_info?.email || '-'}</div>
        <div><b>Website:</b> {ph.contact_info?.website || '-'}</div>
        <div><b>Hours:</b> {ph.opening_hours ? Object.entries(ph.opening_hours).map(([d, h]) => `${d}: ${h}`).join(' | ') : '-'}</div>
      </div>
      <div className="db-card" style={{ padding: 12 }}>
        <h3>Medicine Availability</h3>
        {reserveFeedback.text && (
          <div style={{
            padding: '8px 12px',
            borderRadius: 6,
            marginBottom: 10,
            background: reserveFeedback.type === 'success' ? '#dcfce7' : '#fee2e2',
            color: reserveFeedback.type === 'success' ? '#166534' : '#991b1b'
          }}>
            {reserveFeedback.text}
          </div>
        )}
        {stock ? (
          <div>
            <div><b>Medicine:</b> {stock.medicineName || 'Linked medicine'}</div>
            <div><b>Quantity:</b> {stock.quantity ?? '-'}</div>
            <div><b>Price:</b> ₹{Number(stock.unitPrice ?? 0).toFixed(2)}</div>
            <div><b>Last Updated:</b> {stock.lastUpdated ? new Date(stock.lastUpdated).toLocaleString() : '-'}</div>
            <div style={{ fontSize: '12px', color: '#6b7280', marginTop: 8, marginBottom: 8 }}>
              Reserve now and pick up from this pharmacy location.
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}>
              <input
                type="number"
                min={1}
                max={Number(stock.quantity) || 1}
                step={1}
                value={reserveQty}
                onChange={(e) => setReserveQty(Number(e.target.value))}
                className="qa-input"
                style={{ width: 90 }}
              />
              <button className="welcome-action" onClick={onReserve} disabled={reserveBusy || (Number(stock.quantity) || 0) === 0}>
                {reserveBusy ? 'Reserving…' : 'Reserve for Pickup'}
              </button>
            </div>
          </div>
        ) : (
          <div style={{ color: '#6b7280' }}>No specific medicine selected.</div>
        )}

        {!stock && sampleStocks.length > 0 && (
          <div style={{ marginTop: 8 }}>
            <ul>
              {sampleStocks.map(s => (
                <li key={s._id}>{s.medicineName || 'Linked medicine'} — Qty: {s.quantity}{s.unit ? ` ${s.unit}` : ''}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {ph.verified && (
        <div className="db-card" style={{ padding: 12, marginTop: 12 }}>
          <h3 style={{ marginTop: 0 }}>Prescription Requirement</h3>
          <p style={{ color: '#6b7280', fontSize: 13, margin: 0 }}>
            Online prescription uploads are not enabled in this release. If your medicine requires a prescription, please bring the physical prescription when picking up your reservation.
          </p>
        </div>
      )}
    </div>
  );
}
