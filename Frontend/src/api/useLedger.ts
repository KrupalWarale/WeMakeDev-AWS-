import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { all, data, getToken, setToken, socketUrl } from './client';
import type { AnimalDTO, FundingDTO, NotificationDTO, PlacementDTO, RewardDTO, ShelterDTO, UserDTO } from './types';

export interface LedgerSnapshot {
  animals: AnimalDTO[]; shelters: ShelterDTO[]; myShelters: ShelterDTO[]; placements: PlacementDTO[];
  funding: FundingDTO[]; notifications: NotificationDTO[]; rewards: RewardDTO[]; user: UserDTO | null;
}
const empty: LedgerSnapshot = { animals: [], shelters: [], myShelters: [], placements: [], funding: [], notifications: [], rewards: [], user: null };
export function useLedger() {
  const [snapshot, setSnapshot] = useState<LedgerSnapshot>(empty);
  const [token, setSession] = useState(getToken);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [live, setLive] = useState(false);
  const generation = useRef(0);
  const reload = useCallback(async () => {
    const current = ++generation.current;
    try {
      const [animals, shelters] = await Promise.all([all<AnimalDTO>('/animals'), all<ShelterDTO>('/shelters')]);
      let privateData: LedgerSnapshot = { ...empty, animals, shelters };
      if (token) {
        const [user, myShelters, placements, funding, notifications, rewards] = await Promise.all([
          data<UserDTO>('/auth/me'), data<ShelterDTO[]>('/shelters/mine'), all<PlacementDTO>('/placements'),
          all<FundingDTO>('/funding'), all<NotificationDTO>('/notifications'), data<RewardDTO[]>('/rewards'),
        ]);
        privateData = { animals, shelters, user, myShelters, placements, funding, notifications, rewards };
      }
      if (generation.current === current) { setSnapshot(privateData); setError(''); }
    } catch (error) { if (generation.current === current) setError(error instanceof Error ? error.message : 'Could not load Winter Ledger.'); }
    finally { if (generation.current === current) setLoading(false); }
  }, [token]);
  const signOut = useCallback(() => {
    ++generation.current; setToken(null); setSession(null); setSnapshot(previous => ({ ...empty, animals: previous.animals, shelters: previous.shelters }));
  }, []);
  const signIn = useCallback((value: string) => { ++generation.current; setToken(value); setSession(value); setLoading(true); }, []);
  useEffect(() => {
    void reload();
    const timer = setInterval(() => { if (!document.hidden) void reload(); }, 60000);
    const refresh = () => { if (!document.hidden) void reload(); };
    window.addEventListener('focus', refresh);
    return () => { ++generation.current; clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [reload]);
  useEffect(() => { window.addEventListener('winter-ledger:session-expired', signOut); return () => window.removeEventListener('winter-ledger:session-expired', signOut); }, [signOut]);
  useEffect(() => {
    if (!token) return;
    const socket = io(socketUrl, { auth: { token } });
    let timer: ReturnType<typeof setTimeout>;
    socket.on('connect', () => { setLive(true); void reload(); });
    socket.on('disconnect', () => setLive(false));
    socket.on('connect_error', () => setLive(false));
    socket.on('notification:new', () => { clearTimeout(timer); timer = setTimeout(() => void reload(), 300); });
    return () => { clearTimeout(timer); socket.disconnect(); setLive(false); };
  }, [token, reload]);
  return { snapshot, loading, error, live, reload, signIn, signOut, authenticated: Boolean(token) };
}
