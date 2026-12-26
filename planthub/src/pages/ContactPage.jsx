import { useState, useEffect } from 'react';
import { Mail, Phone, MapPin, Send, Edit2, Save, X, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

const DEFAULT_CONTACT_INFO = {
  subtitle: "Have a question or need help? We're here for you.",
  email: "support@planthub.com",
  phone: "+1 (555) 123-4567",
  address: "123 Green Street, Botanical District\nCityville, ST 12345"
};

const ContactPage = () => {
  const { user, isAdmin } = useAuth();
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  const [contactInfo, setContactInfo] = useState(DEFAULT_CONTACT_INFO);
  const [editForm, setEditForm] = useState(DEFAULT_CONTACT_INFO);
  const [messageForm, setMessageForm] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem('planthub_contact_info');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          setContactInfo(parsed);
          setEditForm(parsed);
        }
      }
    } catch {
      localStorage.removeItem('planthub_contact_info');
    }
  }, []);

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSaveInfo = () => {
    setContactInfo(editForm);
    try { localStorage.setItem('planthub_contact_info', JSON.stringify(editForm)); } catch {}
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setEditForm(contactInfo);
    setIsEditing(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setSavedNotice('');

    const payload = {
      user_id: user?.id || null,
      name: messageForm.name.trim(),
      email: messageForm.email.trim(),
      subject: messageForm.subject.trim(),
      message: messageForm.message.trim(),
    };

    let savedToDb = false;
    if (supabase) {
      try {
        const { error } = await supabase.from('contact_messages').insert(payload);
        if (!error) savedToDb = true;
      } catch {}
    }

    if (!savedToDb) {
      try {
        const prev = JSON.parse(localStorage.getItem('planthub_contact_messages') || '[]');
        const list = Array.isArray(prev) ? prev : [];
        list.unshift({ ...payload, id: `MSG-${Date.now()}`, created_at: new Date().toISOString() });
        localStorage.setItem('planthub_contact_messages', JSON.stringify(list));
      } catch {}
    }

    setSavedNotice(savedToDb ? 'Sent directly to Greenera team!' : 'Saved locally (run Supabase SQL to sync online).');
    setMessageForm({ name: '', email: '', subject: '', message: '' });
    setSending(false);
    setSent(true);
  };

  return (
    <div className="contact-page container pt-8 pb-16">
      <h1 className="text-center mb-8">Contact Us</h1>

      <div className="contact-grid">
        <div className="contact-info card" style={{ position: 'relative' }}>
          {isAdmin && !isEditing && (
            <button
              onClick={() => setIsEditing(true)}
              className="btn btn-ghost"
              style={{ position: 'absolute', top: '10px', right: '10px', padding: '8px' }}
              title="Edit Contact Info (Admin Only)"
            >
              <Edit2 size={18} />
            </button>
          )}

          <h2>Get in Touch</h2>

          {isEditing ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
              <input name="subtitle" value={editForm.subtitle} onChange={handleEditChange} className="input" placeholder="Subtitle" />
              <div className="info-item">
                <Mail className="icon" />
                <input name="email" value={editForm.email} onChange={handleEditChange} className="input" placeholder="Email" />
              </div>
              <div className="info-item">
                <Phone className="icon" />
                <input name="phone" value={editForm.phone} onChange={handleEditChange} className="input" placeholder="Phone" />
              </div>
              <div className="info-item">
                <MapPin className="icon" />
                <textarea name="address" value={editForm.address} onChange={handleEditChange} className="input" rows="2" placeholder="Address" />
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button onClick={handleSaveInfo} className="btn btn-primary" style={{ flex: 1 }}><Save size={16} style={{ marginRight: '5px' }} /> Save</button>
                <button onClick={handleCancelEdit} className="btn btn-secondary"><X size={16} /></button>
              </div>
            </div>
          ) : (
            <>
              <p>{contactInfo.subtitle}</p>
              <div className="info-item">
                <Mail className="icon" />
                <div>
                  <strong>Email</strong>
                  <p>{contactInfo.email}</p>
                </div>
              </div>
              <div className="info-item">
                <Phone className="icon" />
                <div>
                  <strong>Phone</strong>
                  <p>{contactInfo.phone}</p>
                </div>
              </div>
              <div className="info-item">
                <MapPin className="icon" />
                <div>
                  <strong>Address</strong>
                  <p style={{ whiteSpace: 'pre-line' }}>{contactInfo.address}</p>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="contact-form-container card card-glass">
          {sent ? (
            <div className="success-message text-center">
              <CheckCircle2 size={44} style={{ color: 'var(--success-600)', margin: '0 auto 12px' }} />
              <h2>Message Sent!</h2>
              <p>{savedNotice || "We'll get back to you within 24 hours."}</p>
              <button onClick={() => setSent(false)} className="btn btn-secondary mt-4">Send Another Message</button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="contact-form">
              <div className="form-group">
                <label>Name</label>
                <input
                  required
                  className="input"
                  placeholder="Your Name"
                  value={messageForm.name}
                  onChange={(e) => setMessageForm((p) => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  required
                  className="input"
                  placeholder="your@email.com"
                  value={messageForm.email}
                  onChange={(e) => setMessageForm((p) => ({ ...p, email: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>Subject</label>
                <input
                  required
                  className="input"
                  placeholder="How can we help?"
                  value={messageForm.subject}
                  onChange={(e) => setMessageForm((p) => ({ ...p, subject: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>Message</label>
                <textarea
                  required
                  className="input"
                  rows="5"
                  placeholder="Your message..."
                  value={messageForm.message}
                  onChange={(e) => setMessageForm((p) => ({ ...p, message: e.target.value }))}
                ></textarea>
              </div>
              <button type="submit" className="btn btn-primary btn-block" disabled={sending}>
                <Send size={18} /> {sending ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ContactPage;
