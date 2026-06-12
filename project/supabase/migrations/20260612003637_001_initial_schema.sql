-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Profiles table (extends auth.users with role)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('coach', 'player')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Matches table
CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL,
  course_name TEXT NOT NULL,
  opponent TEXT NOT NULL,
  created_by UUID REFERENCES profiles(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Match holes (par values for each hole in a match)
CREATE TABLE match_holes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID REFERENCES matches(id) ON DELETE CASCADE,
  hole_number INTEGER NOT NULL CHECK (hole_number >= 1 AND hole_number <= 18),
  par INTEGER NOT NULL CHECK (par >= 3 AND par <= 5),
  UNIQUE(match_id, hole_number)
);

-- Rounds (a player's round in a match)
CREATE TABLE rounds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID REFERENCES matches(id) ON DELETE CASCADE,
  player_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  is_18_holes BOOLEAN DEFAULT false,
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  is_completed BOOLEAN DEFAULT false,
  UNIQUE(match_id, player_id)
);

-- Hole scores
CREATE TABLE hole_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id UUID REFERENCES rounds(id) ON DELETE CASCADE,
  hole_number INTEGER NOT NULL CHECK (hole_number >= 1 AND hole_number <= 18),
  score INTEGER NOT NULL CHECK (score >= 1),
  UNIQUE(round_id, hole_number)
);

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_holes ENABLE ROW LEVEL SECURITY;
ALTER TABLE rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE hole_scores ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "select_profiles" ON profiles FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "update_own_profile" ON profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Matches policies (coaches can manage, players can view)
CREATE POLICY "select_matches" ON matches FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_matches" ON matches FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'coach')
  );
CREATE POLICY "update_matches" ON matches FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'coach')
  );
CREATE POLICY "delete_matches" ON matches FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'coach')
  );

-- Match holes policies (same as matches)
CREATE POLICY "select_match_holes" ON match_holes FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_match_holes" ON match_holes FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'coach')
  );
CREATE POLICY "update_match_holes" ON match_holes FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'coach')
  );
CREATE POLICY "delete_match_holes" ON match_holes FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'coach')
  );

-- Rounds policies (players can insert their own, coaches can see all)
CREATE POLICY "select_rounds" ON rounds FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_own_round" ON rounds FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = player_id);
CREATE POLICY "update_own_round" ON rounds FOR UPDATE
  TO authenticated USING (auth.uid() = player_id) WITH CHECK (auth.uid() = player_id);

-- Hole scores policies (players can insert/update their own scores)
CREATE POLICY "select_hole_scores" ON hole_scores FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_own_scores" ON hole_scores FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM rounds WHERE id = hole_scores.round_id AND player_id = auth.uid())
  );
CREATE POLICY "update_own_scores" ON hole_scores FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM rounds WHERE id = hole_scores.round_id AND player_id = auth.uid())
  );

-- Create indexes for performance
CREATE INDEX idx_matches_date ON matches(date);
CREATE INDEX idx_rounds_match ON rounds(match_id);
CREATE INDEX idx_rounds_player ON rounds(player_id);
CREATE INDEX idx_hole_scores_round ON hole_scores(round_id);
CREATE INDEX idx_match_holes_match ON match_holes(match_id);