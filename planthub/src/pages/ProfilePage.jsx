import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { User, Mail, Shield, LogOut, Droplets, Sun, Calendar, Plus, Check, Trash2, X } from 'lucide-react';

const PLANTS_STORAGE_KEY = 'planthub_care_plants';

const DEFAULT_PLANTS = [
  { id: 1, name: 'Fiddle Leaf Fig', nextWater: 'Today', nextFertilize: '10 Days', image: 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=200', watered: false },
  { id: 2, name: 'Snake Plant', nextWater: 'In 3 Days', nextFertilize: '1 Month', image: 'https://images.unsplash.com/photo-1512428559087-560fa5ceab42?w=200', watered: false },
  { id: 3, name: 'Monstera Deliciosa', nextWater: 'Tomorrow', nextFertilize: '2 Weeks', image: 'https://images.unsplash.com/photo-1501004318641-b39e6451bec6?w=200', watered: false },
];

function loadPlants() {
  try {
    const saved = localStorage.getItem(PLANTS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return DEFAULT_PLANTS;
}

const ProfilePage = () => {
  const { user, signOut } = useAuth();
  const [plants, setPlants] = useState(loadPlants);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newPlant, setNewPlant] = useState({
    name: '',
    nextWater: 'Every 3 days',
    nextFertilize: 'Every 2 weeks',
  });

  useEffect(() => {
    try {
      localStorage.setItem(PLANTS_STORAGE_KEY, JSON.stringify(plants));
    } catch {}
  }, [plants]);

  const handleWater = (id) => {
    setPlants((prev) =>
      prev.map((p) => (p.id === id ? { ...p, watered: true, nextWater: 'In 7 Days' } : p))
    );
  };

  const handleRemovePlant = (id) => {
    setPlants((prev) => prev.filter((p) => p.id !== id));
  };

  const handleAddPlant = (e) => {
    e.preventDefault();
    const cleanName = newPlant.name.trim();
    if (!cleanName) return;

    setPlants((prev) => [
      {
        id: Date.now(),
        name: cleanName,
        nextWater: newPlant.nextWater.trim() || 'Every 3 days',
        nextFertilize: newPlant.nextFertilize.trim() || 'Every 2 weeks',
        image: 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=200',
        watered: false,
      },
      ...prev,
    ]);
    setNewPlant({ name: '', nextWater: 'Every 3 days', nextFertilize: 'Every 2 weeks' });
    setShowAddForm(false);
  };

  return (
    <div className="container" style={{ padding: '2rem 0', maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
        {/* Profile Card */}
        <div className="card" style={{ padding: '2rem', height: 'fit-content' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <div style={{ width: '80px', height: '80px', background: 'var(--primary-100)', color: 'var(--primary-600)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
              <User size={40} />
            </div>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{user?.user_metadata?.full_name || user?.name || 'Plant Lover'}</h2>
            <span className="badge badge-success">{user?.role || 'customer'}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', background: 'var(--bg-secondary)', padding: '1rem', borderRadius: 'var(--radius-lg)' }}>
              <Mail className="text-primary-500" />
              <div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>Email</p>
                <p style={{ fontWeight: '500' }}>{user?.email || 'user@example.com'}</p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', background: 'var(--bg-secondary)', padding: '1rem', borderRadius: 'var(--radius-lg)' }}>
              <Shield className="text-primary-500" />
              <div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>Account Status</p>
                <p style={{ fontWeight: '500' }}>Verified Member</p>
              </div>
            </div>
          </div>

          <button onClick={signOut} className="btn btn-outline" style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '0.5rem' }}>
            <LogOut size={18} /> Sign Out
          </button>
        </div>

        {/* Plant Care Reminders */}
        <div className="card" style={{ padding: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Droplets className="text-info-500" /> My Plants Care
            </h2>
            <button
              type="button"
              className="btn btn-sm btn-primary btn-icon"
              onClick={() => setShowAddForm((prev) => !prev)}
              aria-label={showAddForm ? 'Close add plant form' : 'Add plant reminder'}
              title={showAddForm ? 'Close' : 'Add a plant reminder'}
            >
              {showAddForm ? <X size={18} /> : <Plus size={18} />}
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddPlant}
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-light)',
                borderRadius: 'var(--radius-lg)',
                padding: '1rem',
                marginBottom: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
              }}
            >
              <input
                type="text"
                className="input"
                placeholder="Plant name (e.g. Peace Lily)"
                value={newPlant.name}
                onChange={(e) => setNewPlant((prev) => ({ ...prev, name: e.target.value }))}
                required
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <input
                  type="text"
                  className="input"
                  placeholder="Water schedule"
                  value={newPlant.nextWater}
                  onChange={(e) => setNewPlant((prev) => ({ ...prev, nextWater: e.target.value }))}
                />
                <input
                  type="text"
                  className="input"
                  placeholder="Feed schedule"
                  value={newPlant.nextFertilize}
                  onChange={(e) => setNewPlant((prev) => ({ ...prev, nextFertilize: e.target.value }))}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-sm">
                Save Plant Reminder
              </button>
            </form>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {plants.length === 0 && (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '1rem 0' }}>
                No plant reminders yet. Click + to add your first plant!
              </p>
            )}
            {plants.map((plant) => (
              <div
                key={plant.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  padding: '1rem',
                  border: '1px solid var(--border-light)',
                  borderRadius: 'var(--radius-lg)',
                  background: plant.watered ? 'var(--success-50)' : 'transparent',
                  transition: 'all 0.3s',
                }}
              >
                <img src={plant.image} alt={plant.name} style={{ width: '56px', height: '56px', borderRadius: '8px', objectFit: 'cover' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h4 style={{ margin: '0 0 4px 0', fontSize: '1.05rem' }}>{plant.name}</h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: plant.watered ? 'var(--success-600)' : (plant.nextWater === 'Today' ? 'var(--danger-500)' : 'inherit') }}>
                      <Droplets size={14} /> Water: {plant.nextWater}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Calendar size={14} /> Feed: {plant.nextFertilize}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    className={`btn btn-sm ${plant.watered ? 'btn-success' : 'btn-outline'}`}
                    onClick={() => handleWater(plant.id)}
                    disabled={plant.watered}
                    style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    {plant.watered ? <><Check size={15} /> Done</> : <><Droplets size={15} /> Water</>}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => handleRemovePlant(plant.id)}
                    aria-label={`Remove ${plant.name}`}
                    style={{ color: 'var(--danger-500)', padding: '6px' }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: '1.5rem', padding: '1rem', background: 'var(--warning-50)', borderRadius: 'var(--radius-lg)', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
            <Sun className="text-warning-500" style={{ flexShrink: 0 }} />
            <div>
              <h4 style={{ margin: '0 0 4px 0', color: 'var(--warning-700)' }}>Seasonal Tip</h4>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--warning-800)' }}>Winter is coming! Reduce watering frequency for your indoor plants as they enter dormancy. Keep them away from cold drafts.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
