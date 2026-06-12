import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export type Profile = {
  id: string;
  name: string;
  role: 'coach' | 'player';
  created_at: string;
};

export type Match = {
  id: string;
  date: string;
  course_name: string;
  opponent: string;
  created_by: string;
  is_active: boolean;
  created_at: string;
};

export type MatchHole = {
  id: string;
  match_id: string;
  hole_number: number;
  par: number;
};

export type Round = {
  id: string;
  match_id: string;
  player_id: string;
  is_18_holes: boolean;
  submitted_at: string;
  is_completed: boolean;
  player?: Profile;
};

export type HoleScore = {
  id: string;
  round_id: string;
  hole_number: number;
  score: number;
};

export type RoundWithScores = Round & {
  scores: HoleScore[];
  total_score: number;
};

export type PlayerStats = {
  player_id: string;
  player_name: string;
  rounds_played: number;
  scoring_average: number;
  par3_average: number;
  par4_average: number;
  par5_average: number;
  lowest_round: number | null;
  par3_holes: number;
  par4_holes: number;
  par5_holes: number;
};
