-- Create the tickets bucket for error images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'tickets',
  'tickets',
  true,  -- Public bucket
  5242880,  -- 5MB limit
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Set up storage policies for authenticated users
-- Allow authenticated users to upload
CREATE POLICY "Allow authenticated ticket uploads" 
ON storage.objects FOR INSERT 
TO authenticated 
WITH CHECK (bucket_id = 'tickets');

-- Allow public read access
CREATE POLICY "Allow public ticket read" 
ON storage.objects FOR SELECT 
TO public 
USING (bucket_id = 'tickets');

-- Allow authenticated users to update their files
CREATE POLICY "Allow authenticated ticket updates" 
ON storage.objects FOR UPDATE 
TO authenticated 
USING (bucket_id = 'tickets')
WITH CHECK (bucket_id = 'tickets');

-- Allow authenticated users to delete their files
CREATE POLICY "Allow authenticated ticket deletes" 
ON storage.objects FOR DELETE 
TO authenticated 
USING (bucket_id = 'tickets');




