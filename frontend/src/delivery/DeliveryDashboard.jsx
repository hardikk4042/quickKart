// src/delivery/DeliveryDashboard.jsx
import { useEffect, useState } from 'react';
import { Package, CheckCircle, TrendingUp, Clock, Radio } from 'lucide-react';
import useAuthStore from '@store/authStore';

export default function DeliveryDashboard() {
  const { user } = useAuthStore();
  const [online, setOnline] = useState(false);

  useEffect(() => {
    document.title = 'Delivery Dashboard — QuickKart';
  }, []);

  const stats = [
    { label: 'Active Trips', value: '0', icon: Package },
    { label: 'Delivered Today', value: '0', icon: CheckCircle },
    { label: 'Status', value: online ? 'Online' : 'Offline', icon: TrendingUp },
  ];

  return (
    <div className="min-h-screen bg-white pb-8 page-enter">
      {/* Header */}
      <div className="bg-[#0D0D0D] text-white px-4 py-7 rounded-b-[32px]">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between mb-5">
            <div>
              <p className="font-mono-num text-[#C7F249] text-[10px] uppercase tracking-widest font-bold">
                RIDER CONSOLE
              </p>
              <h1 className="font-display text-2xl font-bold">{user?.name || 'Delivery Partner'}</h1>
              <p className="text-white/55 text-xs">{user?.email}</p>
            </div>
            {/* Online toggle */}
            <div className="flex items-center gap-3">
              <span className={`font-mono-num text-xs font-bold uppercase ${online ? 'text-[#C7F249]' : 'text-white/45'}`}>
                {online ? 'Online' : 'Offline'}
              </span>
              <button
                onClick={() => setOnline(!online)}
                aria-label="Toggle delivery availability"
                className={`relative w-14 h-7 rounded-full transition-colors duration-200 ${online ? 'bg-[#C7F249]' : 'bg-white/20'}`}
              >
                <span
                  className={`absolute top-1 w-5 h-5 rounded-full shadow transition-transform duration-200 ${
                    online ? 'translate-x-7 left-1 bg-[#0D0D0D]' : 'left-1 bg-white'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {stats.map((s) => (
              <div key={s.label} className="bg-white/[0.08] border border-white/10 rounded-2xl p-3 text-center">
                <p className="font-mono-num font-bold text-white text-lg">{s.value}</p>
                <p className="text-white/55 text-[11px]">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-4">
        {online ? (
          <div className="bg-white rounded-3xl border border-black/[0.07] p-8 text-center shadow-card">
            <div className="w-12 h-12 rounded-2xl bg-green-50 text-green-600 flex items-center justify-center mx-auto mb-3">
              <Radio size={22} className="animate-pulse" />
            </div>
            <h2 className="font-bold text-dark-900 mb-1.5">You are Online</h2>
            <p className="text-dark-400 text-sm">
              Ready for dispatch. Assigned store pickups from Neon order queues will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-black/[0.07] p-8 text-center shadow-card">
            <div className="w-12 h-12 rounded-2xl bg-dark-100 text-dark-500 flex items-center justify-center mx-auto mb-3">
              <Clock size={22} />
            </div>
            <h2 className="font-bold text-dark-900 mb-1.5">You are Offline</h2>
            <p className="text-dark-400 text-sm">
              Switch availability online above to receive delivery assignments.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
