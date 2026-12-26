import { useState } from 'react';
import { Star, MessageSquare, CheckCircle2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

const FeedbackPage = () => {
  const { user } = useAuth();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [category, setCategory] = useState('Product Quality');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (rating === 0) return;
    setSending(true);

    const payload = {
      user_id: user?.id || null,
      rating,
      category,
      message: message.trim(),
    };

    let savedToDb = false;
    if (supabase) {
      try {
        const { error } = await supabase.from('feedback').insert(payload);
        if (!error) savedToDb = true;
      } catch {}
    }

    if (!savedToDb) {
      try {
        const prev = JSON.parse(localStorage.getItem('planthub_feedback') || '[]');
        const list = Array.isArray(prev) ? prev : [];
        list.unshift({ ...payload, id: `FB-${Date.now()}`, created_at: new Date().toISOString() });
        localStorage.setItem('planthub_feedback', JSON.stringify(list));
      } catch {}
    }

    setSending(false);
    setSubmitted(true);
  };

  return (
    <div className="feedback-page container pt-8 pb-16 max-w-md mx-auto">
      <div className="card card-glass" style={{ padding: 'var(--space-8)' }}>
        <h1 className="text-center">Leave Feedback</h1>

        {submitted ? (
          <div className="success-message text-center mt-8">
            <CheckCircle2 size={44} style={{ color: 'var(--success-600)', margin: '0 auto 12px' }} />
            <h2 className="text-success">Thank you!</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>
              Your {rating}-star feedback on <strong>{category}</strong> has been saved and helps us
              grow better every day.
            </p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setRating(0);
                setHover(0);
                setMessage('');
                setSubmitted(false);
              }}
            >
              Submit More Feedback
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8">
            <div className="form-group text-center">
              <label>How would you rate your experience?</label>
              <div className="star-rating mt-4">
                {[...Array(5)].map((_star, index) => {
                  const starVal = index + 1;
                  return (
                    <button
                      type="button"
                      key={starVal}
                      className={starVal <= (hover || rating) ? 'star on' : 'star off'}
                      onClick={() => setRating(starVal)}
                      onMouseEnter={() => setHover(starVal)}
                      onMouseLeave={() => setHover(rating)}
                      aria-label={`Rate ${starVal} out of 5`}
                    >
                      <Star
                        size={32}
                        fill={starVal <= (hover || rating) ? 'currentColor' : 'none'}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-group mt-6">
              <label>Category</label>
              <select
                className="input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option>Product Quality</option>
                <option>Delivery Experience</option>
                <option>Customer Service</option>
                <option>Website/App Experience</option>
              </select>
            </div>

            <div className="form-group mt-4">
              <label>Tell us more</label>
              <textarea
                className="input"
                rows="4"
                placeholder="What did you love? What could we improve?"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
              ></textarea>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-block mt-6"
              disabled={rating === 0 || sending}
            >
              <MessageSquare size={18} /> {sending ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default FeedbackPage;
