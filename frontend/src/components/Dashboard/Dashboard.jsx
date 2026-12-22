import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, MapPin, ShoppingBag, User, LogOut, Heart, Pill,
  Settings, HelpCircle, Menu, LayoutDashboard, Bell, MessageSquare
} from 'lucide-react';
import './Dashboard.css';
import { useLocationContext } from '../../contexts/LocationContext';
import { authAPI, pharmacyAPI, getApiErrorMessage } from '../../services/api';

function WelcomeCard({ user, onGoToSearch, setActiveTab }) {
  return (
    <div className="db-card welcome">
      <h2>Hello {(user?.fullName || 'User').split(' ')[0]}!</h2>
      <p>Welcome back to your health dashboard.</p>
      <div className="welcome-actions">
        <button className="welcome-action outline" onClick={onGoToSearch}>
          <Search size={18} /> Find Medicine
        </button>
        <button className="welcome-action" onClick={() => setActiveTab('pharmacies')}>
          <MapPin size={18} /> Nearby Pharmacies
        </button>
      </div>
    </div>
  );
}

function QuickActions({ setActiveTab, onGoToSearch, onGoToReservations }) {
  const actions = [
    { name: 'Search Medicines', desc: 'Find available medicines in nearby pharmacies instantly.', icon: Pill, bg: '#e7fbfa', color: '#22c593', tab: 'medicines' },
    { name: 'Find Pharmacies', desc: 'Locate trusted pharmacies in your area with directions.', icon: MapPin, bg: '#324366', color: '#fff', tab: 'pharmacies' },
    { name: 'View Orders', desc: 'Track your reservation history and current status.', icon: ShoppingBag, bg: '#f3f1fd', color: '#8c47fa', tab: 'orders' }
  ];
  return (
    <section className="quick-actions">
      <h3>Quick Actions</h3>
      <div className="actions-row">
        {actions.map(a => (
          <div
            className="action-card"
            style={{ background: a.bg, color: a.color }}
            key={a.name}
            onClick={() => {
              if (a.tab === 'medicines') onGoToSearch();
              else if (a.tab === 'orders') onGoToReservations();
              else setActiveTab(a.tab);
            }}
          >
            <span className="action-icon" style={{ background: a.bg, color: a.color }}><a.icon size={22} /></span>
            <div className="action-name">{a.name}</div>
            <div className="action-desc">{a.desc}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Sidebar({ activeTab, setActiveTab, user, onLogout, onGoToSearch, onGoToReservations, mobileOpen, onCloseMobile }) {
  const selectTab = (tab) => {
    setActiveTab(tab);
    onCloseMobile();
  };
  return (
    <aside className={`db-sidebar${mobileOpen ? ' open' : ''}`}>
      <div className="sidebar-logo">Medi<span>Fast</span></div>
      <div className="sidebar-user">
        <div className="sidebar-avatar">{(user?.fullName || 'U').charAt(0).toUpperCase()}</div>
        <div>
          <div className="sidebar-username">{user?.fullName || 'User'}</div>
          <div className="sidebar-role">{user?.role?.toLowerCase() || 'customer'}</div>
        </div>
      </div>
      <nav className="sidebar-nav">
        <button className={activeTab === 'overview' ? 'active' : ''} onClick={() => selectTab('overview')}><LayoutDashboard size={18} /> Overview</button>
        <button className={activeTab === 'medicines' ? 'active' : ''} onClick={() => { onCloseMobile(); onGoToSearch(); }}><Pill size={18} /> Medicine Search</button>
        <button className={activeTab === 'pharmacies' ? 'active' : ''} onClick={() => selectTab('pharmacies')}><MapPin size={18} /> Pharmacy Locator</button>
        <button className={activeTab === 'orders' ? 'active' : ''} onClick={() => { onCloseMobile(); onGoToReservations(); }}><ShoppingBag size={18} /> My Reservations</button>
        <button className={activeTab === 'prescriptions' ? 'active' : ''} onClick={() => selectTab('prescriptions')}><Heart size={18} /> Prescriptions</button>
        <button className={activeTab === 'profile' ? 'active' : ''} onClick={() => selectTab('profile')}><User size={18} /> Profile</button>
        <button className={activeTab === 'settings' ? 'active' : ''} onClick={() => selectTab('settings')}><Settings size={18} /> Settings</button>
      </nav>

      <div className="sidebar-bottom">
        <button className={activeTab === 'support' ? 'active' : ''} onClick={() => selectTab('support')}><HelpCircle size={18} /> Help & Support</button>
        <button onClick={onLogout} className="sidebar-logout"><LogOut size={20} /> Logout</button>
      </div>
    </aside>
  );
}

const Dashboard = ({ user, onUserUpdate, onLogout }) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');

  const { lat, lon, accuracy, geoSupported, getHighAccuracy, fetchAreaSuggestions, selectArea } = useLocationContext();
  const [areaQuery, setAreaQuery] = useState('');
  const [areaSuggestions, setAreaSuggestions] = useState([]);
  const [areaLoading, setAreaLoading] = useState(false);

  // Nearby pharmacies state
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState('');
  const [nearbyPharmacies, setNearbyPharmacies] = useState([]);

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    city: user?.address?.city || '',
    state: user?.address?.state || '',
    street: user?.address?.street || ''
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState({ type: '', text: '' });

  // Preferences form state
  const [prefsForm, setPrefsForm] = useState({
    language: user?.preferences?.language || 'en',
    notifications: user?.preferences?.notifications ?? true,
    location: user?.preferences?.location ?? false
  });
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [prefsFeedback, setPrefsFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!geoSupported || (lat !== '' && lon !== '')) return;
    getHighAccuracy({ enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }, [geoSupported, lat, lon, getHighAccuracy]);

  const handleUseMyLocation = async () => {
    await getHighAccuracy({ enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  };

  const loadNearbyPharmacies = async () => {
    const parsedLat = parseFloat(lat);
    const parsedLon = parseFloat(lon);
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLon)) {
      setNearbyError('Please set your location first using GPS or area search.');
      return;
    }
    setNearbyLoading(true);
    setNearbyError('');
    try {
      const resp = await pharmacyAPI.getNearbyPharmacies({ lat: parsedLat, lon: parsedLon }, 5);
      setNearbyPharmacies(resp?.data || []);
    } catch (e) {
      setNearbyError(getApiErrorMessage(e, 'Failed to fetch nearby pharmacies'));
    } finally {
      setNearbyLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'pharmacies' && Number.isFinite(parseFloat(lat)) && Number.isFinite(parseFloat(lon))) {
      loadNearbyPharmacies();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileFeedback({ type: '', text: '' });
    try {
      const resp = await authAPI.updateProfile({
        fullName: profileForm.fullName,
        phone: profileForm.phone,
        address: {
          street: profileForm.street,
          city: profileForm.city,
          state: profileForm.state
        }
      });
      if (resp?.user && typeof onUserUpdate === 'function') {
        onUserUpdate(resp.user);
      }
      setProfileFeedback({ type: 'success', text: 'Profile updated successfully.' });
    } catch (e2) {
      setProfileFeedback({ type: 'error', text: getApiErrorMessage(e2, 'Failed to update profile') });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setPrefsSaving(true);
    setPrefsFeedback({ type: '', text: '' });
    try {
      await authAPI.updatePreferences({ preferences: prefsForm });
      setPrefsFeedback({ type: 'success', text: 'Preferences saved.' });
    } catch (e2) {
      setPrefsFeedback({ type: 'error', text: getApiErrorMessage(e2, 'Failed to update preferences') });
    } finally {
      setPrefsSaving(false);
    }
  };

  const goToSearch = () => navigate('/search');
  const goToReservations = () => navigate('/reservations');

  const handleHeaderSearch = (e) => {
    e.preventDefault();
    const q = headerSearch.trim();
    navigate(q ? `/search?medicine=${encodeURIComponent(q)}` : '/search');
  };

  const tabTitles = {
    overview: 'Welcome',
    pharmacies: 'Pharmacy Locator',
    prescriptions: 'Prescriptions',
    profile: 'Profile',
    settings: 'Settings',
    support: 'Help & Support'
  };

  return (
    <div className="dashboard-wrap">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogout={onLogout}
        onGoToSearch={goToSearch}
        onGoToReservations={goToReservations}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />
      <main className="dashboard-main">
        <header className="dashboard-header">
          <div className="db-toolbar-left">
            <button className="db-menuicon" aria-label="menu" onClick={() => setMobileMenuOpen(v => !v)}><Menu size={22} /></button>
            <span className="db-title">{tabTitles[activeTab] || 'Welcome'}</span>
          </div>
          <div className="db-toolbar-right">
            <form className="dashboard-search" onSubmit={handleHeaderSearch}>
              <input
                placeholder="Search medicines..."
                type="text"
                value={headerSearch}
                onChange={(e) => setHeaderSearch(e.target.value)}
              />
              <button type="submit" aria-label="Search medicines" style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex' }}>
                <Search size={16} className="db-searchicon" />
              </button>
            </form>
            <button className="db-bell" aria-label="notifications" title="View Reservations" onClick={goToReservations}><Bell size={18} /></button>
            <button className="db-msg" aria-label="support" title="Help & Support" onClick={() => setActiveTab('support')}><MessageSquare size={18} /></button>
            <details className="db-account-menu">
              <summary className="db-avatar" aria-label="Open account menu">
                {(user?.fullName || 'U').charAt(0).toUpperCase()}
              </summary>
              <div className="db-account-dropdown" role="menu">
                <button type="button" role="menuitem" onClick={() => setActiveTab('profile')}>
                  <User size={16} /> Profile
                </button>
                <button type="button" role="menuitem" onClick={onLogout}>
                  <LogOut size={16} /> Logout
                </button>
              </div>
            </details>
          </div>
        </header>

        <div className="dashboard-content">
          {activeTab === 'overview' && (
            <>
              <div className="grid-row row-1">
                <div className="grid-cell welcome-cell">
                  <WelcomeCard user={user} onGoToSearch={goToSearch} setActiveTab={setActiveTab} />
                </div>
              </div>

              <section className="quick-actions" style={{ marginTop: 16 }}>
                <h3>Location</h3>
                <div className="db-card" style={{ padding: 16 }}>
                  <button className="welcome-action outline" onClick={handleUseMyLocation} disabled={!geoSupported}>
                    <MapPin size={16} /> {geoSupported ? 'Use My Location' : 'Geolocation not supported'}
                  </button>
                  {typeof accuracy === 'number' && (
                    <div style={{ marginTop: 8, fontSize: 12, color: '#6b7280' }}>
                      Accuracy: ±{Math.round(accuracy)} m {accuracy > 2000 ? '(low accuracy)' : ''}
                    </div>
                  )}
                  <div style={{ marginTop: 10 }}>
                    <div style={{ fontSize: 13, color: '#1f3a47', marginBottom: 6 }}>Or enter your area (e.g., Koramangala)</div>
                    <input
                      className="qa-input"
                      placeholder="Type locality, area, city..."
                      value={areaQuery}
                      onChange={async (e) => {
                        const v = e.target.value;
                        setAreaQuery(v);
                        if (v.trim().length >= 3) {
                          setAreaLoading(true);
                          const items = await fetchAreaSuggestions(v);
                          setAreaSuggestions(items);
                          setAreaLoading(false);
                        } else {
                          setAreaSuggestions([]);
                        }
                      }}
                    />
                    {areaLoading && <div style={{ fontSize: 12, color: '#6b7280', marginTop: 6 }}>Searching…</div>}
                    {areaSuggestions.length > 0 && (
                      <div className="db-card" style={{ padding: 8, marginTop: 6 }}>
                        {areaSuggestions.map((s, i) => (
                          <div key={i} style={{ padding: '6px 8px', cursor: 'pointer' }} onClick={() => { selectArea(s); setAreaQuery(s.label); setAreaSuggestions([]); }}>
                            {s.label}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div style={{ marginTop: 10, fontSize: 12, color: '#6b7280' }}>
                    Current: {lat && lon ? `${lat}, ${lon}` : 'Not set'}
                  </div>
                </div>
              </section>

              <QuickActions setActiveTab={setActiveTab} onGoToSearch={goToSearch} onGoToReservations={goToReservations} />
            </>
          )}

          {activeTab === 'pharmacies' && (
            <div className="db-card" style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>Nearby Pharmacies (OpenStreetMap)</h3>
                <button className="welcome-action" onClick={loadNearbyPharmacies} disabled={nearbyLoading}>
                  {nearbyLoading ? 'Loading…' : 'Refresh Nearby'}
                </button>
              </div>
              {nearbyError && <div style={{ color: '#b91c1c', marginBottom: 10 }}>{nearbyError}</div>}
              {!nearbyLoading && !nearbyError && nearbyPharmacies.length === 0 && (
                <div style={{ color: '#6b7280' }}>No pharmacies found nearby. Try updating your location on the Overview tab or use Medicine Search.</div>
              )}
              {nearbyPharmacies.length > 0 && (
                <div style={{ display: 'grid', gap: 10 }}>
                  {nearbyPharmacies.map((p, idx) => (
                    <div key={p.osm_id || idx} className="db-card" style={{ padding: 12 }}>
                      <div style={{ fontWeight: 600 }}>{p.pharmacy_name || 'Unnamed Pharmacy'}</div>
                      <div style={{ fontSize: 13, color: '#6b7280' }}>
                        {p.address?.street || p.address?.city || 'Address not listed'}
                      </div>
                      {p.opening_hours && <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>Hours: {p.opening_hours}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'prescriptions' && (
            <div className="db-card" style={{ padding: 20 }}>
              <h3 style={{ marginTop: 0 }}>Prescriptions</h3>
              <p style={{ color: '#475569', lineHeight: 1.6 }}>
                Digital prescription storage and verification are not enabled in this release. Please bring your valid physical prescription when picking up reserved medicines at the pharmacy.
              </p>
              <button className="welcome-action" onClick={goToSearch}>Search Medicines</button>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="db-card" style={{ padding: 20, maxWidth: 520 }}>
              <h3 style={{ marginTop: 0 }}>Profile Details</h3>
              {profileFeedback.text && (
                <div style={{
                  padding: '8px 12px',
                  borderRadius: 6,
                  marginBottom: 12,
                  background: profileFeedback.type === 'success' ? '#dcfce7' : '#fee2e2',
                  color: profileFeedback.type === 'success' ? '#166534' : '#991b1b'
                }}>
                  {profileFeedback.text}
                </div>
              )}
              <form onSubmit={handleSaveProfile} style={{ display: 'grid', gap: 10 }}>
                <label>
                  Full Name
                  <input className="qa-input" value={profileForm.fullName} onChange={(e) => setProfileForm(f => ({ ...f, fullName: e.target.value }))} required />
                </label>
                <label>
                  Phone (10 digits)
                  <input className="qa-input" value={profileForm.phone} onChange={(e) => setProfileForm(f => ({ ...f, phone: e.target.value }))} pattern="[0-9]{10}" required />
                </label>
                <label>
                  Street
                  <input className="qa-input" value={profileForm.street} onChange={(e) => setProfileForm(f => ({ ...f, street: e.target.value }))} />
                </label>
                <label>
                  City
                  <input className="qa-input" value={profileForm.city} onChange={(e) => setProfileForm(f => ({ ...f, city: e.target.value }))} />
                </label>
                <label>
                  State
                  <input className="qa-input" value={profileForm.state} onChange={(e) => setProfileForm(f => ({ ...f, state: e.target.value }))} />
                </label>
                <button className="welcome-action" type="submit" disabled={profileSaving}>
                  {profileSaving ? 'Saving…' : 'Save Profile'}
                </button>
              </form>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="db-card" style={{ padding: 20, maxWidth: 520 }}>
              <h3 style={{ marginTop: 0 }}>Account Preferences</h3>
              {prefsFeedback.text && (
                <div style={{
                  padding: '8px 12px',
                  borderRadius: 6,
                  marginBottom: 12,
                  background: prefsFeedback.type === 'success' ? '#dcfce7' : '#fee2e2',
                  color: prefsFeedback.type === 'success' ? '#166534' : '#991b1b'
                }}>
                  {prefsFeedback.text}
                </div>
              )}
              <form onSubmit={handleSavePreferences} style={{ display: 'grid', gap: 12 }}>
                <label>
                  Language
                  <select className="qa-input" value={prefsForm.language} onChange={(e) => setPrefsForm(p => ({ ...p, language: e.target.value }))}>
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                    <option value="kn">Kannada</option>
                  </select>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" checked={prefsForm.notifications} onChange={(e) => setPrefsForm(p => ({ ...p, notifications: e.target.checked }))} />
                  Enable reservation notifications
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" checked={prefsForm.location} onChange={(e) => setPrefsForm(p => ({ ...p, location: e.target.checked }))} />
                  Remember location preference
                </label>
                <button className="welcome-action" type="submit" disabled={prefsSaving}>
                  {prefsSaving ? 'Saving…' : 'Save Preferences'}
                </button>
              </form>
            </div>
          )}

          {activeTab === 'support' && (
            <div className="db-card" style={{ padding: 20, maxWidth: 640 }}>
              <h3 style={{ marginTop: 0 }}>Help & Support</h3>
              <p style={{ color: '#475569', lineHeight: 1.6 }}>
                Use <strong>Medicine Search</strong> to check live inventory at verified pharmacies and reserve stock for pickup. Reservations remain pending until confirmed by the pharmacy and expire automatically if not picked up in time.
              </p>
              <p style={{ color: '#475569', marginBottom: 0 }}>
                For assistance, contact support at <strong>support@medifast.com</strong>.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
