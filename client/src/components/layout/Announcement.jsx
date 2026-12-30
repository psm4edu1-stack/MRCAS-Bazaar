import { useState } from 'react';
import { Pause, Play } from 'lucide-react';

const messages = [
  'Manikam Ramaswami College of Arts and Science',
  'MRCAS Bazaar',
  'STUDENT-MADE. COMMUNITY-INSPIRED.',
  'Discover creativity. Support student talent.',
  'Explore unique handcrafted products and professional student styling services, where creativity meets entrepreneurship.'
];

export default function Announcement() {
  const [paused, setPaused] = useState(false);
  return (
    <div className="topline" role="region" aria-label="Announcements">
      <div className="news-window" role="group" aria-label="College news" tabIndex={0}>
        <div className="news-track" data-paused={paused}>
          {[0, 1].map(copy => (
            <div key={copy} aria-hidden={copy === 1}>
              {messages.map(message => <span key={message}>{message}</span>)}
            </div>
          ))}
        </div>
      </div>
      <button
        type="button"
        aria-label={paused ? 'Resume announcements' : 'Pause announcements'}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play size={15} /> : <Pause size={15} />}
      </button>
    </div>
  );
}
