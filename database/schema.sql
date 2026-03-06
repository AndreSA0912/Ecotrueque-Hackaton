-- ============================================================
-- Ecotrueque - Esquema completo de base de datos Supabase
-- Ejecuta este SQL en el SQL Editor de tu proyecto Supabase
-- ============================================================

-- ─────────────────────────────────────────────
-- 1. TABLAS
-- ─────────────────────────────────────────────

-- Tabla de perfiles (extiende auth.users)
CREATE TABLE IF NOT EXISTS perfiles (
  id        UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  nombre    TEXT NOT NULL,
  telefono  TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de materiales disponibles
CREATE TABLE IF NOT EXISTS materiales_disponibles (
  id               UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  usuario_id       UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  titulo           TEXT NOT NULL,
  descripcion      TEXT,
  categoria        TEXT NOT NULL,
  imagen_url       TEXT,
  ubicacion_lat    DOUBLE PRECISION,
  ubicacion_lng    DOUBLE PRECISION,
  estado           TEXT DEFAULT 'Disponible'
                     CHECK (estado IN ('Disponible', 'Reclamado', 'Reservado')),
  fecha_publicacion TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de solicitudes de reclamo
CREATE TABLE IF NOT EXISTS solicitudes_reclamo (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  material_id   UUID REFERENCES materiales_disponibles(id) ON DELETE CASCADE NOT NULL,
  solicitante_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  estado        TEXT DEFAULT 'Pendiente'
                  CHECK (estado IN ('Pendiente', 'Aceptada', 'Rechazada')),
  fecha_solicitud TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(material_id, solicitante_id)
);

-- ─────────────────────────────────────────────
-- 2. ROW LEVEL SECURITY (RLS)
-- ─────────────────────────────────────────────

ALTER TABLE perfiles                ENABLE ROW LEVEL SECURITY;
ALTER TABLE materiales_disponibles  ENABLE ROW LEVEL SECURITY;
ALTER TABLE solicitudes_reclamo     ENABLE ROW LEVEL SECURITY;

-- ── Perfiles ──
CREATE POLICY "perfiles_select_todos"
  ON perfiles FOR SELECT
  USING (true);

CREATE POLICY "perfiles_insert_propio"
  ON perfiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "perfiles_update_propio"
  ON perfiles FOR UPDATE
  USING (auth.uid() = id);

-- ── Materiales ──
CREATE POLICY "materiales_select_todos"
  ON materiales_disponibles FOR SELECT
  USING (true);

CREATE POLICY "materiales_insert_autenticado"
  ON materiales_disponibles FOR INSERT
  WITH CHECK (auth.uid() = usuario_id);

CREATE POLICY "materiales_update_propio"
  ON materiales_disponibles FOR UPDATE
  USING (auth.uid() = usuario_id);

CREATE POLICY "materiales_delete_propio"
  ON materiales_disponibles FOR DELETE
  USING (auth.uid() = usuario_id);

-- ── Solicitudes ──
-- El solicitante O el dueño del material pueden ver la solicitud
CREATE POLICY "solicitudes_select_implicados"
  ON solicitudes_reclamo FOR SELECT
  USING (
    auth.uid() = solicitante_id
    OR EXISTS (
      SELECT 1 FROM materiales_disponibles m
      WHERE m.id = solicitudes_reclamo.material_id
        AND m.usuario_id = auth.uid()
    )
  );

-- Solo el solicitante puede crear (y debe poner su propio id)
CREATE POLICY "solicitudes_insert_solicitante"
  ON solicitudes_reclamo FOR INSERT
  WITH CHECK (auth.uid() = solicitante_id);

-- El dueño del material puede aceptar / rechazar; el solicitante puede cancelar
CREATE POLICY "solicitudes_update_implicados"
  ON solicitudes_reclamo FOR UPDATE
  USING (
    auth.uid() = solicitante_id
    OR EXISTS (
      SELECT 1 FROM materiales_disponibles m
      WHERE m.id = solicitudes_reclamo.material_id
        AND m.usuario_id = auth.uid()
    )
  );

-- ─────────────────────────────────────────────
-- 3. TRIGGER: crear perfil automáticamente al registrarse
-- ─────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.perfiles (id, nombre)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nombre', split_part(NEW.email, '@', 1))
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Elimina el trigger si ya existe para evitar duplicados
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ─────────────────────────────────────────────
-- 4. STORAGE - Bucket para imágenes de materiales
-- ─────────────────────────────────────────────
-- Ejecuta esto también en el SQL Editor:

INSERT INTO storage.buckets (id, name, public)
VALUES ('materiales', 'materiales', true)
ON CONFLICT (id) DO NOTHING;

-- Política: cualquier usuario autenticado puede subir imágenes
CREATE POLICY "storage_insert_autenticado"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'materiales' AND auth.role() = 'authenticated');

-- Política: lectura pública de imágenes
CREATE POLICY "storage_select_publico"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'materiales');
