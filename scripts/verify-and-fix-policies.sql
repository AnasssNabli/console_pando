-- First, let's see what policies currently exist
SELECT 
    policyname,
    cmd,
    roles,
    qual::text as using_expression,
    with_check::text as with_check_expression
FROM pg_policies 
WHERE tablename = 'objects' 
AND schemaname = 'storage'
ORDER BY policyname;

-- Now delete ALL existing policies for storage.objects to start fresh
DO $$ 
DECLARE 
    pol record;
BEGIN
    FOR pol IN 
        SELECT policyname 
        FROM pg_policies 
        WHERE tablename = 'objects' 
        AND schemaname = 'storage'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', pol.policyname);
    END LOOP;
END $$;

-- Create new, simple policies that work with anon users
CREATE POLICY "Allow anon insert to staff-files"
ON storage.objects
FOR INSERT
TO anon, authenticated
WITH CHECK (bucket_id = 'staff-files');

CREATE POLICY "Allow anon select from staff-files"
ON storage.objects
FOR SELECT
TO anon, authenticated, public
USING (bucket_id = 'staff-files');

CREATE POLICY "Allow anon update in staff-files"
ON storage.objects
FOR UPDATE
TO anon, authenticated
USING (bucket_id = 'staff-files')
WITH CHECK (bucket_id = 'staff-files');

CREATE POLICY "Allow anon delete from staff-files"
ON storage.objects
FOR DELETE
TO anon, authenticated
USING (bucket_id = 'staff-files');

-- Verify the new policies were created
SELECT 
    policyname,
    cmd,
    roles
FROM pg_policies 
WHERE tablename = 'objects' 
AND schemaname = 'storage'
ORDER BY policyname;

